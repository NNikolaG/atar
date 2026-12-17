package feature_test

import (
	"testing"

	"go.laravel.com/db"
	"go.laravel.com/laraveltest"
	"go.laravel.com/mailtest"

	"app/tests"
)

func TestAdminDelegation(t *testing.T) {
	client := tests.New(t)
	admin := freeOwner(client, "owner@example.com")
	reader := freeOwner(client, "reader@example.com")
	customer := freeOwner(client, "customer@example.com")
	if _, err := db.Exec(client.Context(), `update users set email_verified_at=now(),
  role=case when email='owner@example.com' then 'superadmin' else 'user' end where email<>'customer@example.com'`); err != nil {
		t.Fatal(err)
	}
	path := func(email string) string {
		return "/v1/admin/users/" + userByEmail(t, client, email+"@example.com").PublicID.String()
	}
	signin := func(email string) *laraveltest.Client {
		session := login(client.NewBrowser(), email+"@example.com", strongPassword).AssertOK().JSON[authSession]()
		return client.NewBrowser().WithToken(session.Tokens.AccessToken)
	}
	access := func(suspended bool, perms ...string) map[string]any {
		return map[string]any{"role": "user", "permissions": append([]string{}, perms...), "suspended": suspended}
	}
	update := func(body, expected map[string]any) map[string]any {
		data := map[string]any{"expected": expected}
		for k, v := range body {
			data[k] = v
		}
		return data
	}
	plain := access(false)
	locked := access(true)
	read := access(false, "overview.read", "users.read", "sessions.revoke")
	edit := path("reader") + "/access"
	grant := update(read, plain)
	assertProblem(t, client.NewBrowser().PutJSON(edit, grant), 401, "unauthenticated")
	assertProblem(t, reader.PutJSON(edit, grant), 403, "forbidden")
	assertProblem(t, admin.PutJSON(path("owner")+"/access", grant), 403, "forbidden")
	assertProblem(t, admin.PutJSON(path("customer")+"/access", grant), 422, "validation-failed")
	assertProblem(t, admin.PutJSON(edit, update(access(false, "sessions.revoke"), plain)), 422, "validation-failed")
	assertProblem(t, admin.PutJSON(edit, update(access(false, "unknown"), plain)), 422, "validation-failed")
	admin.PutJSON(edit, grant).AssertOK()
	changed, err := db.SelectOne[bool](client.Context(), `select access_before->'permissions'='[]'::jsonb and access_after->'permissions' @> '["users.read","sessions.revoke"]'::jsonb from admin_access_logs where action='access_update'`)
	if err != nil || !changed {
		t.Fatal("nedostaje istorija promene", err)
	}
	assertProblem(t, admin.PutJSON(edit, grant), 409, "access-conflict")
	assertProblem(t, reader.Get("/v1/me"), 401, "unauthenticated")
	reader = signin("reader")
	reader.Get("/v1/admin/users").AssertOK()
	reader.Get("/v1/admin/overview").AssertOK()
	assertProblem(t, reader.Get("/v1/admin/audit-log"), 403, "forbidden")
	assertProblem(t, reader.Get("/v1/admin/subscriptions"), 403, "forbidden")
	assertProblem(t, reader.PutJSON(edit, grant), 403, "forbidden")
	assertProblem(t, reader.Delete(path("owner")+"/sessions"), 403, "forbidden")
	assertProblem(t, reader.Delete(path("reader")+"/sessions"), 403, "forbidden")
	reader.Delete(path("customer") + "/sessions").AssertNoContent()
	assertProblem(t, customer.Get("/v1/me"), 401, "unauthenticated")
	admin.PutJSON(edit, update(locked, read)).AssertOK()
	assertProblem(t, reader.Get("/v1/admin/users"), 401, "unauthenticated")
	assertProblem(t, login(client.NewBrowser(), "reader@example.com", strongPassword), 401, "invalid-credentials")
	admin.Get("/v1/admin/users?suspended=true").AssertOK()
	admin.PutJSON(edit, update(plain, locked)).AssertOK()
	reader = signin("reader")
	assertProblem(t, reader.Get("/v1/admin/users"), 403, "forbidden")
	elevated := access(false)
	elevated["role"] = "superadmin"
	admin.PutJSON(edit, update(elevated, plain)).AssertOK()
	signin("reader").Get("/v1/admin/audit-log").AssertOK()
	admin.PutJSON(edit, update(plain, elevated)).AssertOK()
}

func TestAdminSuspensionStopsRecovery(t *testing.T) {
	client := tests.New(t)
	emails := mailtest.New(client)
	admin := freeOwner(client, "admin@example.com")
	if _, err := db.Exec(client.Context(), "update users set role='superadmin',email_verified_at=now()"); err != nil {
		t.Fatal(err)
	}
	assertProblem(t, admin.DeleteJSON("/v1/me", map[string]any{"password": strongPassword}), 403, "forbidden")
	target := register(client.NewBrowser(), "new@example.com", "ios")
	verify := lastEmailToken(t, emails)
	client.PostJSON("/v1/auth/password/forgot", map[string]any{"email": "new@example.com"}).AssertStatus(202)
	reset := lastEmailToken(t, emails)
	admin.PutJSON("/v1/admin/users/"+target.User.ID+"/access", map[string]any{
		"role": "user", "permissions": []string{}, "suspended": true,
		"expected": map[string]any{"role": "user", "permissions": []string{}, "suspended": false},
	}).AssertOK()
	assertProblem(t, client.PostJSON("/v1/auth/refresh", map[string]any{"client": map[string]any{"type": "ios"}, "refresh_token": target.Tokens.RefreshToken}), 401, "invalid-refresh-token")
	assertProblem(t, client.PostJSON("/v1/auth/email/verify", map[string]any{"token": verify}), 422, "validation-failed")
	assertProblem(t, client.PostJSON("/v1/auth/password/reset", map[string]any{"token": reset, "password": "druga šuma kod potoka"}), 422, "validation-failed")
}
