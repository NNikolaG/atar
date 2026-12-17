package identity

import (
	"context"
	"net/http"

	"go.laravel.com/db"

	"app/platform/problem"
)

// LockAccess serijalizuje promene ovlašćenja iz konzole i API-ja i brisanja naloga.
// Uzimamo ga na početku transakcije kako dva administratora ne bi istovremeno ukinula jedan drugog.
func LockAccess(ctx context.Context) error {
	_, err := db.Exec(ctx, "select pg_advisory_xact_lock(hashtext('noro:admin-access'))")
	return err
}

// KeepSuperadmin se zove pod LockAccess pre uklanjanja ili suspenzije superadministratora.
func KeepSuperadmin(ctx context.Context, id int64) error {
	last, err := db.SelectOne[bool](ctx, `
  select exists(select 1 from users where id=? and role='superadmin' and not suspended)
   and not exists(select 1 from users where id<>? and role='superadmin' and not suspended)`, id, id)
	if err != nil {
		return err
	}
	if last {
		return problem.New(http.StatusForbidden, "forbidden", "Najmanje jedan superadministrator mora ostati aktivan.")
	}
	return nil
}

// RecordAccessChange beleži samo prava, bez lozinki, tokena i drugih polja naloga.
func RecordAccessChange(ctx context.Context, actorID *int64, targetID int64, action, before string) error {
	_, err := db.Exec(ctx, `insert into admin_access_logs(actor_id,target_id,action,access_before,access_after)
 select ?, public_id, ?, ?::jsonb, admin_access_state(u) from users u where id=?`, actorID, action, before, targetID)
	return err
}

func AccessState(ctx context.Context, id int64) (string, error) {
	return db.SelectOne[string](ctx, "select admin_access_state(u)::text from users u where id=?", id)
}
