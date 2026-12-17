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
		if err := identity.LockAccess(ctx); err != nil {
			return err
		}
		id, err := db.SelectOne[int64](ctx, "select id from users where email=? for update", identity.NormalizeEmail(s.email))
		if db.IsNotFound(err) {
			return errors.New("nalog ne postoji")
		}
		if err != nil {
			return err
		}
		action := "grant"
		if s.role == "user" {
			if err := identity.KeepSuperadmin(ctx, id); err != nil {
				return err
			}
			action = "revoke"
		}
		before, err := identity.AccessState(ctx, id)
		if err != nil {
			return err
		}
		ids, err := db.Select[int64](ctx, `
    update users set role=?, updated_at=now(), read_overview=false, read_users=false,
    read_subscriptions=false, read_audit=false, revoke_sessions=false
    where id=? and role<>? and (?='user' or (email_verified_at is not null and not suspended))
    returning id`, s.role, id, s.role, s.role)
		if err != nil {
			return err
		}
		if len(ids) != 1 {
			return errors.New("uloga je ista ili nalog nije aktivan sa potvrđenim emailom")
		}
		if err := identity.RevokeOtherSessions(ctx, id, nil); err != nil {
			return err
		}
		return identity.RecordAccessChange(ctx, nil, id, action, before)

	})
	if err == nil {
		c.Successf("Nova uloga je %s. Potrebna je ponovna prijava.", s.role)
	}
	return err
}
