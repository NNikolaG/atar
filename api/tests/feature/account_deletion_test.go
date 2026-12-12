package feature_test

import (
	"net/http"
	"testing"

	"go.laravel.com/db"
	"go.laravel.com/mailtest"

	"app/tests"
)

// Brisanje naloga (ugovor: deleteMe): samo uz lozinku, sa svim podacima i na svim uređajima.
func TestDeletingTheAccountRemovesEverythingEverywhere(t *testing.T) {
	client := tests.New(t)
	emails := mailtest.New(client)
	asPhone := owner(client, "brisanje@example.com")
	tablet := login(client.NewBrowser(), "brisanje@example.com", strongPassword).AssertOK().JSON[authSession]()
	asTablet := client.NewBrowser().WithToken(tablet.Tokens.AccessToken)
	forest := createParcel(t, asPhone, "Bukva", rectangle(19.84, 45.15, 0.005, 0.003))
	insertAlert(t, client, forest.ID, "2026-11-01")
	other := owner(client, "komsija@example.com")
	createParcel(t, other, "Cer", rectangle(19.90, 45.15, 0.005, 0.003))

	p := assertProblem(t, asPhone.DeleteJSON("/v1/me", map[string]any{"password": "pogrešna"}), http.StatusUnprocessableEntity, "validation-failed")
	if len(p.Errors["password"]) == 0 {
		t.Errorf("pogrešna lozinka mora da bude greška na password: %v", p.Errors)
	}
	asPhone.GetJSON("/v1/me").AssertOK()

	asPhone.DeleteJSON("/v1/me", map[string]any{"password": strongPassword}).AssertNoContent()

	assertProblem(t, asPhone.GetJSON("/v1/me"), http.StatusUnauthorized, "unauthenticated")
	assertProblem(t, asTablet.GetJSON("/v1/me"), http.StatusUnauthorized, "unauthenticated")
	type left struct{ Users, Parcels, Alerts, Sessions, Subscriptions int }
	got, err := db.SelectOne[left](client.Context(), `select
		(select count(*) from users) as users,
		(select count(*) from parcels) as parcels,
		(select count(*) from alerts) as alerts,
		(select count(*) from user_sessions) as sessions,
		(select count(*) from subscriptions) as subscriptions`)
	if err != nil {
		t.Fatal(err)
	}
	if got != (left{Users: 1, Parcels: 1, Alerts: 0, Sessions: 1, Subscriptions: 1}) {
		t.Errorf("ostaju samo podaci komšije, a ostalo je %+v", got)
	}
	queued := emails.QueuedEmails()
	if last := queued[len(queued)-1]; last.Subject != "Noro nalog je obrisan" {
		t.Errorf("vlasnik mora da dobije potvrdu brisanja, poslednji mejl je %q", last.Subject)
	}

	register(client.NewBrowser(), "brisanje@example.com", "web")
}
