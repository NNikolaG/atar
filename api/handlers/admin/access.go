package admin

import (
	"context"
	"encoding/json"
	"net/http"
	"slices"
	"uuid"

	"go.laravel.com/db"
	"go.laravel.com/model"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/identity"
	"app/models"
	"app/platform/problem"
)

type Access struct {
	Role        string   `json:"role"`
	Permissions []string `json:"permissions"`
	Suspended   *bool    `json:"suspended"`
}

type UpdateAccess struct {
	Role        string   `json:"role"`
	Permissions []string `json:"permissions"`
	Suspended   *bool    `json:"suspended"`
	Expected    Access   `json:"expected"`
}

func (f *UpdateAccess) Rules() validation.Rules {
	return validation.For(f, rule.Field(&f.Role, rule.Required.Message("Izaberi ulogu.")))
}

func fieldError(field, message string) error {
	return &web.InputError{Fields: validation.Errors{{Field: field, Messages: []string{message}}}}
}

func (a Access) check() error {
	if a.Role != "user" && a.Role != "superadmin" {
		return fieldError("role", "Nepoznata uloga.")
	}
	if a.Suspended == nil {
		return fieldError("suspended", "Nedostaje stanje naloga.")
	}
	if a.Permissions == nil || len(a.Permissions) > 5 {
		return fieldError("permissions", "Pošalji listu dozvola.")
	}
	if a.Role == "superadmin" && len(a.Permissions) > 0 {
		return fieldError("permissions", "Superadministrator već ima sva prava.")
	}
	for i, p := range a.Permissions {
		switch p {
		case models.ReadOverview, models.ReadUsers, models.ReadSubscriptions, models.ReadAudit:
		case models.RevokeSessions:
			if !slices.Contains(a.Permissions, models.ReadUsers) {
				return fieldError("permissions", "Odjava uređaja zahteva pregled korisnika.")
			}
		default:
			return fieldError("permissions", "Nepoznata dozvola.")
		}
		if slices.Contains(a.Permissions[:i], p) {
			return fieldError("permissions", "Dozvola se ponavlja.")
		}
	}
	return nil
}

func (a Access) matches(u models.User) bool {
	if a.Role != u.Role || *a.Suspended != u.Suspended {
		return false
	}
	current := u.Permissions()
	slices.Sort(current)
	slices.Sort(a.Permissions)
	return slices.Equal(current, a.Permissions)
}

var denied = problem.New(http.StatusForbidden, "forbidden", "Nemaš pravo da menjaš ovaj nalog.")

func Update(r *web.Request) *web.Response {
	f, err := r.Validate[UpdateAccess]()
	if err != nil {
		return web.Fail(err)
	}
	next := Access{Role: f.Role, Permissions: f.Permissions, Suspended: f.Suspended}
	if err := next.check(); err != nil {
		return web.Fail(err)
	}
	if err := f.Expected.check(); err != nil {
		return web.Fail(err)
	}
	raw, err := change(r, &next, &f.Expected)
	if err != nil {
		return web.Fail(err)
	}
	return web.JSON(raw)
}

func Revoke(r *web.Request) *web.Response {
	if _, err := change(r, nil, nil); err != nil {
		return web.Fail(err)
	}
	return web.NoContent()
}

// Provera ovlašćenja, izmena, opoziv sesija i upis dnevnika moraju uspeti zajedno.
func change(r *web.Request, next, expected *Access) (json.RawMessage, error) {
	id, err := uuid.Parse(r.PathValue("userId"))
	if err != nil {
		return nil, missing
	}
	actorID := r.User[models.User]().ID
	var result json.RawMessage
	err = db.Transaction(r, func(ctx context.Context) error {
		if err := identity.LockAccess(ctx); err != nil {
			return err
		}
		actor, err := model.Find[models.User](ctx, actorID)
		if err != nil {
			return err
		}
		if !actor.Allows(models.RevokeSessions) || (next != nil && actor.Role != "superadmin") {
			return denied
		}
		target, err := model.Query[models.User]().WhereEq("public_id", id).LockForUpdate().First(ctx)
		if db.IsNotFound(err) {
			return missing
		}
		if err != nil {
			return err
		}
		if target.ID == actor.ID || (actor.Role != "superadmin" && (target.Role == "superadmin" || len(target.Permissions()) > 0)) {
			return denied
		}
		var before string
		if next != nil {
			if !expected.matches(target) {
				return problem.New(http.StatusConflict, "access-conflict", "Pristup je promenjen. Osveži podatke i pokušaj ponovo.")
			}
			if target.EmailVerifiedAt == nil && (next.Role == "superadmin" || len(next.Permissions) > 0) {
				return fieldError("permissions", "Za dodelu prava potrebna je potvrđena email adresa.")
			}
			if next.Role != "superadmin" || *next.Suspended {
				if err := identity.KeepSuperadmin(ctx, target.ID); err != nil {
					return err
				}
			}
			before, err = identity.AccessState(ctx, target.ID)
			if err != nil {
				return err
			}
			if _, err := db.Exec(ctx, `update users set role=?,suspended=?,read_overview=?,read_users=?,
     read_subscriptions=?,read_audit=?,revoke_sessions=?,updated_at=now() where id=?`,
				next.Role, *next.Suspended, slices.Contains(next.Permissions, models.ReadOverview),
				slices.Contains(next.Permissions, models.ReadUsers), slices.Contains(next.Permissions, models.ReadSubscriptions),
				slices.Contains(next.Permissions, models.ReadAudit), slices.Contains(next.Permissions, models.RevokeSessions), target.ID); err != nil {
				return err
			}

			raw, err := db.SelectOne[string](ctx, "select "+user+"::text from users u where u.id=?", target.ID)
			if err != nil {
				return err
			}
			result = json.RawMessage(raw)
		}
		if err := identity.RevokeOtherSessions(ctx, target.ID, nil); err != nil {
			return err
		}
		if next != nil {
			return identity.RecordAccessChange(ctx, &actor.ID, target.ID, "access_update", before)
		}
		_, err = db.Exec(ctx, "insert into admin_access_logs(actor_id,action,target_id) values (?,'sessions_revoke',?)", actor.ID, id)
		return err
	})
	return result, err
}
