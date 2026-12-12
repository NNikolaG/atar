package feature_test

import (
	"net/http"
	"testing"

	"go.laravel.com/db"

	"app/identity"
	"app/tests"
)

// Raspored briše samo ono što je završeno pre više od 30 dana; aktivne sesije i sveži linkovi ostaju.
func TestEndedSessionsAndLinksArePrunedAfterThirtyDays(t *testing.T) {
	client := tests.New(t)
	s := register(client, "ciscenje@example.com", "ios")
	login(client.NewBrowser(), "ciscenje@example.com", strongPassword).AssertOK()
	login(client.NewBrowser(), "ciscenje@example.com", strongPassword).AssertOK()
	client.PostJSON("/v1/auth/password/forgot", map[string]any{"email": "ciscenje@example.com"}).AssertStatus(http.StatusAccepted)
	ctx := client.Context()
	for _, q := range []string{
		`update user_sessions set revoked_at = now() - interval '31 days', revoked_reason = 'logout'
			where id = (select id from user_sessions order by id offset 1 limit 1)`,
		`update user_sessions set revoked_at = now() - interval '1 day', revoked_reason = 'logout'
			where id = (select id from user_sessions order by id offset 2 limit 1)`,
		`update user_tokens set expires_at = now() - interval '31 days' where purpose = 'email_verification'`,
	} {
		if _, err := db.Exec(ctx, q); err != nil {
			t.Fatal(err)
		}
	}

	if err := identity.PruneEnded(ctx); err != nil {
		t.Fatal(err)
	}

	type left struct{ Sessions, Tokens, ResetTokens int }
	got, err := db.SelectOne[left](ctx, `select (select count(*) from user_sessions) as sessions,
		(select count(*) from user_tokens) as tokens,
		(select count(*) from user_tokens where purpose = 'password_reset') as reset_tokens`)
	if err != nil {
		t.Fatal(err)
	}
	if got != (left{Sessions: 2, Tokens: 1, ResetTokens: 1}) {
		t.Errorf("ostaju aktivna i nedavno završena sesija i svež link, a ostalo je %+v", got)
	}
	client.NewBrowser().WithToken(s.Tokens.AccessToken).GetJSON("/v1/me").AssertOK()
}
