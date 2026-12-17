package commands

import (
	"context"
	"errors"
	"flag"

	"go.laravel.com/console"
	"go.laravel.com/db"

	"app/identity"
)

type SetRole struct{ email, role string }

func (*SetRole) Name() string        { return "admin:role" }
func (*SetRole) Description() string { return "Promeni ulogu naloga i opozovi sve njegove sesije" }
func (s *SetRole) Flags(f *flag.FlagSet) {
	f.StringVar(&s.email, "email", "", "Email naloga")
	f.StringVar(&s.role, "role", "", "user ili superadmin")
}
func (s *SetRole) Run(ctx context.Context, c *console.Console) error {
	if s.email == "" || (s.role != "superadmin" && s.role != "user") {
		return errors.New("navedi --email i --role=user ili --role=superadmin")
	}
	err := db.Transaction(ctx, func(ctx context.Context) error {
		ids, err := db.Select[int64](ctx, `
    update users set role=?, updated_at=now()
    where email=? and role<>? and (?='user' or email_verified_at is not null)
    returning id`, s.role, identity.NormalizeEmail(s.email), s.role, s.role)
		if err != nil {
			return err
		}
		if len(ids) != 1 {
			return errors.New("nalog ne postoji, uloga je ista ili email za superadministratora nije potvrđen")
		}
		if err := identity.RevokeOtherSessions(ctx, ids[0], nil); err != nil {
			return err
		}
		_, err = db.Exec(ctx, `insert into admin_access_logs(action,target_id)
   select case when role='superadmin' then 'grant' else 'revoke' end, public_id from users where id=?`, ids[0])
		return err
	})
	if err == nil {
		c.Successf("Nova uloga je %s. Potrebna je ponovna prijava.", s.role)
	}
	return err
}
