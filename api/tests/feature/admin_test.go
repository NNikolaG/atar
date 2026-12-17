package feature_test

import (
	"testing"
	"time"

	"go.laravel.com/db"

	"app/billing"
	"app/tests"
)

func TestAdminAccess(t *testing.T) {
	client := tests.New(t)
	ctx := client.Context()
	admin := freeOwner(client, "admin@example.com")
	owner := freeOwner(client, "customer@example.com")
	customer := userByEmail(t, client, "customer@example.com")
	storeProducts(t, client)
	start := time.Now().Add(-time.Minute)
	end := start.Add(24 * time.Hour)
	if err := billing.Record(ctx, &customer, billing.Event{Source: "app_store", ExternalID: "noro123", ProductID: "noro.cuvar.yearly", Status: "active", StartsAt: start, EndsAt: &end, OccurredAt: start}); err != nil {
		t.Fatal(err)
	}
	sub, err := db.SelectOne[string](ctx, "select public_id::text from subscriptions where user_id=?", customer.ID)
	if err != nil {
		t.Fatal(err)
	}
	if _, err := db.Exec(ctx, "update users set email_verified_at=now(),role='superadmin' where email='admin@example.com'"); err != nil {
		t.Fatal(err)
	}

	const base = "/v1/admin/"
	owner.PatchJSON("/v1/me", map[string]any{"name": "Kupac", "role": "superadmin"})
	for _, path := range []string{"overview", "users", "users/" + customer.PublicID.String(), "subscriptions", "subscriptions/" + sub, "audit-log"} {
		assertProblem(t, client.NewBrowser().Get(base+path), 401, "unauthenticated")
		assertProblem(t, owner.Get(base+path), 403, "forbidden")
		admin.Get(base+path).AssertOK().AssertHeader("Cache-Control", "private, no-store")
	}
	client.AssertDatabaseCount("admin_access_logs", 6)
	type entry struct {
		ID     string `json:"id"`
		Renews bool   `json:"renews"`
	}
	overview := admin.Get(base + "overview").AssertOK().JSON[struct {
		Upcoming []entry `json:"upcoming"`
		Renewals int     `json:"renewals_30d"`
	}]()
	if overview.Renewals != 1 || len(overview.Upcoming) != 1 || overview.Upcoming[0].ID != sub || !overview.Upcoming[0].Renews {
		t.Fatal(overview)
	}
	items := admin.Get(base + "subscriptions?sort=ends_at&source=app_store&status=active&user_id=" + customer.PublicID.String()).AssertOK().JSON[struct {
		Data []entry `json:"data"`
	}]()
	if len(items.Data) != 1 || items.Data[0].ID != sub {
		t.Fatal(items)
	}
	type usersPage struct {
		Data []struct {
			User struct {
				Email string `json:"email"`
			} `json:"user"`
		} `json:"data"`
		Meta struct {
			Next *string `json:"next_cursor"`
		} `json:"meta"`
	}
	first := admin.Get(base + "users?sort=oldest&limit=1").AssertOK().JSON[usersPage]()
	if first.Meta.Next == nil || len(first.Data) != 1 {
		t.Fatal(first)
	}
	second := admin.Get(base + "users?sort=oldest&limit=1&cursor=" + *first.Meta.Next).AssertOK().JSON[usersPage]()
	if len(second.Data) != 1 || second.Data[0].User.Email == first.Data[0].User.Email || second.Meta.Next != nil {
		t.Fatal(second)
	}
	if _, err := db.Exec(ctx, "update users set role='user' where email='admin@example.com'"); err != nil {
		t.Fatal(err)
	}
	assertProblem(t, admin.Get(base+"overview"), 403, "forbidden")
	if _, err := db.Exec(ctx, "update users set read_overview=true where email='admin@example.com'"); err != nil {
		t.Fatal(err)
	}
	summary := admin.Get(base + "overview").AssertOK().JSON[struct {
		Upcoming []entry `json:"upcoming"`
		Renewals int     `json:"renewals_30d"`
	}]()
	if summary.Renewals != 1 || len(summary.Upcoming) != 0 {
		t.Fatal("Statistika bez dozvole za pretplate ne sme sadržati korisnike", summary)
	}
}

func TestAdminRoleCommand(t *testing.T) {
	client := tests.New(t)
	as := freeOwner(client, "operator@example.com")
	const grant = "admin:role --email=operator@example.com --role=superadmin"
	client.Command(grant).AssertFailed()
	assertProblem(t, as.Get("/v1/admin/users"), 403, "forbidden")
	if _, err := db.Exec(client.Context(), "update users set email_verified_at=now() where email='operator@example.com'"); err != nil {
		t.Fatal(err)
	}
	client.Command(grant).AssertSuccessful()
	assertProblem(t, as.Get("/v1/admin/users"), 401, "unauthenticated")
	session := login(client.NewBrowser(), "operator@example.com", strongPassword).AssertOK().JSON[authSession]()
	fresh := client.NewBrowser().WithToken(session.Tokens.AccessToken)
	fresh.Get("/v1/admin/audit-log").AssertOK()
	client.Command("admin:role --email=operator@example.com --role=user").AssertFailed()
	other := freeOwner(client, "other@example.com")
	if _, err := db.Exec(client.Context(), "update users set email_verified_at=now(),role='superadmin' where email='other@example.com'"); err != nil {
		t.Fatal(err)
	}
	other.Get("/v1/admin/users").AssertOK()
	client.Command("admin:role --email=operator@example.com --role=user").AssertSuccessful()
	assertProblem(t, fresh.Get("/v1/admin/users"), 401, "unauthenticated")
}

func TestAdminSubscriptionOrder(t *testing.T) {
	client := tests.New(t)
	ctx := client.Context()
	admin := freeOwner(client, "viewer@example.com")
	if _, err := db.Exec(ctx, "update users set email_verified_at=now(),role='superadmin' where email='viewer@example.com'"); err != nil {
		t.Fatal(err)
	}
	// Stara pretplata je dobila public_id tek u migraciji i ima veći UUID.
	if _, err := db.Exec(ctx, `
 insert into subscriptions(user_id,plan_id,source,external_id,source_event_at,created_at,starts_at,ends_at)
 select u.id,p.id,'manual',null,null,now(),now(),null from users u, plans p where p.code='cuvar'
 union all
 select u.id,p.id,'google_play','test-token',now(),now()-interval '1 day',now()-interval '1 day',now()+interval '1 day' from users u, plans p where p.code='cuvar'`); err != nil {
		t.Fatal(err)
	}
	type list struct {
		Data []struct {
			Source     string  `json:"source"`
			ExternalID *string `json:"external_id"`
		} `json:"data"`
		Meta struct {
			Next *string `json:"next_cursor"`
		} `json:"meta"`
	}
	for sort, expected := range map[string]string{"newest": "manual", "oldest": "google_play", "ends_at": "google_play"} {
		url := "/v1/admin/subscriptions?q=VIEWER&limit=1&sort=" + sort
		first := admin.Get(url).AssertOK().JSON[list]()
		if len(first.Data) != 1 || first.Data[0].Source != expected || first.Data[0].ExternalID != nil || first.Meta.Next == nil {
			t.Fatalf("redosled %s: %+v", sort, first)
		}
		second := admin.Get(url + "&cursor=" + *first.Meta.Next).AssertOK().JSON[list]()
		if len(second.Data) != 1 || second.Data[0].Source == expected || second.Data[0].ExternalID != nil || second.Meta.Next != nil {
			t.Fatalf("druga stranica %s: %+v", sort, second)
		}
	}
}
