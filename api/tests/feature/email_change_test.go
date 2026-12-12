package feature_test

import (
	"net/http"
	"strings"
	"testing"

	"go.laravel.com/mail"
	"go.laravel.com/mailtest"

	"app/tests"
)

// Promena emaila (ugovor: changeEmail): adresa se menja tek kad se otvori link poslat na nju.
func TestChangingTheEmailWaitsForTheNewAddressToConfirm(t *testing.T) {
	client := tests.New(t)
	emails := mailtest.New(client)
	s := register(client, "stari@example.com", "ios")
	as := client.NewBrowser().WithToken(s.Tokens.AccessToken)
	register(client.NewBrowser(), "zauzet@example.com", "ios")

	change := func(email, password string) *problemBody {
		res := as.PutJSON("/v1/me/email", map[string]any{"email": email, "password": password})
		if res.Status == http.StatusAccepted {
			return nil
		}
		p := assertProblem(t, res, http.StatusUnprocessableEntity, "validation-failed")

		return &p
	}
	if p := change("novi@example.com", "pogrešna"); p == nil || len(p.Errors["password"]) == 0 {
		t.Errorf("pogrešna lozinka mora da bude greška na password: %+v", p)
	}
	for _, email := range []string{"Stari@example.com", "zauzet@example.com"} {
		if p := change(email, strongPassword); p == nil || len(p.Errors["email"]) == 0 {
			t.Errorf("%s: ista ili zauzeta adresa mora da bude greška na email: %+v", email, p)
		}
	}

	client.PostJSON("/v1/auth/password/forgot", map[string]any{"email": "stari@example.com"}).AssertStatus(http.StatusAccepted)
	resetToken := lastEmailToken(t, emails)
	if p := change("Novi@Example.com", strongPassword); p != nil {
		t.Fatalf("promena na slobodnu adresu mora da prođe: %+v", p)
	}
	as.GetJSON("/v1/me").AssertOK().AssertJSONPath("email", "stari@example.com")

	confirm, notice := lastTwo(emails)
	if confirm.To[0].Email != "novi@example.com" || notice.To[0].Email != "stari@example.com" ||
		!strings.Contains(notice.Text, "novi@example.com") {
		t.Fatalf("link ide na novu adresu, obaveštenje na staru: %v / %v", confirm.To, notice.To)
	}
	m := tokenInEmail.FindStringSubmatch(confirm.Text)
	if m == nil {
		t.Fatalf("u emailu nema linka:\n%s", confirm.Text)
	}

	client.PostJSON("/v1/auth/email/verify", map[string]any{"token": m[1]}).AssertNoContent()

	me := as.GetJSON("/v1/me").AssertOK().JSON[map[string]any]()
	if me["email"] != "novi@example.com" || me["email_verified"] != true {
		t.Errorf("nalog mora imati novu, potvrđenu adresu: %v", me)
	}
	if plan := myPlan(as); plan.Plan.Code != "cuvar" {
		t.Errorf("potvrđena adresa pokreće probni period, paket je %q", plan.Plan.Code)
	}
	login(client.NewBrowser(), "novi@example.com", strongPassword).AssertOK()
	assertProblem(t, login(client.NewBrowser(), "stari@example.com", strongPassword), http.StatusUnauthorized, "invalid-credentials")
	p := assertProblem(t, client.PostJSON("/v1/auth/password/reset", map[string]any{"token": resetToken, "password": "nova šuma kod potoka"}),
		http.StatusUnprocessableEntity, "validation-failed")
	if len(p.Errors["token"]) == 0 {
		t.Errorf("link za reset poslat na staru adresu ne sme da važi: %v", p.Errors)
	}
}

// Adresa koju je drugi nalog zauzeo dok je link čekao ne može da se potvrdi.
func TestAnEmailTakenWhileTheLinkWaitedIsNotConfirmed(t *testing.T) {
	client := tests.New(t)
	emails := mailtest.New(client)
	s := register(client, "prvi@example.com", "ios")
	as := client.NewBrowser().WithToken(s.Tokens.AccessToken)
	as.PutJSON("/v1/me/email", map[string]any{"email": "sporna@example.com", "password": strongPassword}).AssertStatus(http.StatusAccepted)
	confirm, _ := lastTwo(emails)
	register(client.NewBrowser(), "sporna@example.com", "ios")

	p := assertProblem(t, client.PostJSON("/v1/auth/email/verify", map[string]any{"token": tokenInEmail.FindStringSubmatch(confirm.Text)[1]}),
		http.StatusUnprocessableEntity, "validation-failed")
	if len(p.Errors["token"]) == 0 {
		t.Errorf("zauzeta adresa mora da bude greška na token: %v", p.Errors)
	}
	as.GetJSON("/v1/me").AssertOK().AssertJSONPath("email", "prvi@example.com")
}

func lastTwo(emails *mailtest.Fake) (mail.QueuedEmail, mail.QueuedEmail) {
	all := emails.QueuedEmails()

	return all[len(all)-2], all[len(all)-1]
}
