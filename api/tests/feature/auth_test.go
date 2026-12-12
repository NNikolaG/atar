package feature_test

import (
	"fmt"
	"net/http"
	"regexp"
	"testing"
	"time"

	"go.laravel.com/laraveltest"
	"go.laravel.com/mailtest"
	"go.laravel.com/webtest"

	"app/tests"
)

// Tokovi prijave iz contracts/openapi.yaml i odluke 0009.

const strongPassword = "šuma kod potoka"

type authSession struct {
	User struct {
		ID            string `json:"id"`
		Email         string `json:"email"`
		EmailVerified bool   `json:"email_verified"`
	} `json:"user"`
	Session struct {
		ID      string `json:"id"`
		Current bool   `json:"current"`
	} `json:"session"`
	Tokens *struct {
		AccessToken  string `json:"access_token"`
		RefreshToken string `json:"refresh_token"`
	} `json:"tokens"`
}

type problemBody struct {
	Type   string              `json:"type"`
	Status int                 `json:"status"`
	Detail string              `json:"detail"`
	Errors map[string][]string `json:"errors"`
}

func register(client *laraveltest.Client, email, clientType string) *authSession {
	res := client.WithHeader("X-Atar-Client", "web").PostJSON("/v1/auth/register", map[string]any{
		"name": "Petar Petrović", "email": email, "password": strongPassword,
		"client": map[string]any{"type": clientType, "device_name": "Test"},
	}).AssertStatus(http.StatusCreated)
	s := res.JSON[authSession]()

	return &s
}

func login(client *laraveltest.Client, email, password string) *webtest.Response {
	return client.PostJSON("/v1/auth/login", map[string]any{
		"email": email, "password": password, "client": map[string]any{"type": "ios", "device_name": "iPhone"},
	})
}

func assertProblem(t *testing.T, res *webtest.Response, status int, code string) problemBody {
	t.Helper()
	res.AssertStatus(status).AssertHeader("Content-Type", "application/problem+json")
	p := res.JSON[problemBody]()
	if p.Type != "/problems/"+code {
		t.Errorf("type je %q, očekivano /problems/%s", p.Type, code)
	}

	return p
}

var tokenInEmail = regexp.MustCompile(`token=(atar_[a-z]{2}_[A-Za-z0-9_-]+)`)

func lastEmailToken(t *testing.T, emails *mailtest.Fake) string {
	t.Helper()
	all := emails.QueuedEmails()
	if len(all) == 0 {
		t.Fatal("nijedan email nije stavljen u red")
	}
	m := tokenInEmail.FindStringSubmatch(all[len(all)-1].Text)
	if m == nil {
		t.Fatalf("u emailu nema linka sa tokenom:\n%s", all[len(all)-1].Text)
	}

	return m[1]
}

// Veb: tokeni samo u HttpOnly kolačićima, a svaki zahtev mora da ima X-Atar-Client: web.
func TestTheWebClientUsesCookiesAndTheCSRFHeader(t *testing.T) {
	client := tests.New(t)

	res := client.WithHeader("X-Atar-Client", "web").PostJSON("/v1/auth/register", map[string]any{
		"name": "Petar", "email": "Petar@Example.com", "password": strongPassword, "client": map[string]any{"type": "web"},
	}).AssertStatus(http.StatusCreated)

	if s := res.JSON[authSession](); s.Tokens != nil || s.User.Email != "petar@example.com" {
		t.Errorf("veb ne sme da dobije tokene u telu, a email se čuva malim slovima: %+v", s)
	}
	for _, name := range []string{"__Host-atar_access", "__Host-atar_refresh"} {
		c := res.Cookie(name)
		if c == nil {
			t.Fatalf("nema kolačića %s", name)
		}
		if !c.HttpOnly || !c.Secure || c.SameSite != http.SameSiteStrictMode || c.Path != "/" {
			t.Errorf("kolačić %s nema HttpOnly, Secure, SameSite=Strict i Path=/: %+v", name, c)
		}
	}

	access := res.Cookie("__Host-atar_access").Value
	browser := client.NewBrowser().WithCookie("__Host-atar_access", access)

	assertProblem(t, browser.GetJSON("/v1/me"), http.StatusForbidden, "csrf-header-missing")
	browser.WithHeader("X-Atar-Client", "web").GetJSON("/v1/me").AssertOK().AssertJSONPath("email", "petar@example.com")
}

// Mobilni: rotacija tokena, trka dva osvežavanja i otkrivanje ukradenog tokena (RFC 9700 4.14).
func TestRefreshTokensRotateAndAReusedTokenRevokesTheSession(t *testing.T) {
	client := tests.New(t)
	first := register(client, "ana@example.com", "android")
	oldRefresh := first.Tokens.RefreshToken

	refresh := func(token string) *webtest.Response {
		return client.NewBrowser().PostJSON("/v1/auth/refresh", map[string]any{
			"client": map[string]any{"type": "android"}, "refresh_token": token,
		})
	}

	second := refresh(oldRefresh).AssertOK().JSON[authSession]()
	if second.Tokens.RefreshToken == oldRefresh || second.Session.ID != first.Session.ID {
		t.Fatal("osvežavanje mora da da nov token za istu sesiju")
	}
	assertProblem(t, client.NewBrowser().WithToken(first.Tokens.AccessToken).GetJSON("/v1/me"), http.StatusUnauthorized, "unauthenticated")
	client.NewBrowser().WithToken(second.Tokens.AccessToken).GetJSON("/v1/me").AssertOK()

	// Drugi tab u istom trenutku: 409, sesija ostaje.
	assertProblem(t, refresh(oldRefresh), http.StatusConflict, "refresh-conflict")
	client.NewBrowser().WithToken(second.Tokens.AccessToken).GetJSON("/v1/me").AssertOK()

	// Stari token posle roka: krađa, opoziva se cela sesija, i novi tokeni prestaju da važe.
	client.Travel(31 * time.Second)
	assertProblem(t, refresh(oldRefresh), http.StatusUnauthorized, "invalid-refresh-token")
	assertProblem(t, client.NewBrowser().WithToken(second.Tokens.AccessToken).GetJSON("/v1/me"), http.StatusUnauthorized, "unauthenticated")
	assertProblem(t, refresh(second.Tokens.RefreshToken), http.StatusUnauthorized, "invalid-refresh-token")
}

func TestASessionExpiresAfterSixtyIdleDays(t *testing.T) {
	client := tests.New(t)
	s := register(client, "neaktivan@example.com", "ios")

	client.Travel(61 * 24 * time.Hour)

	assertProblem(t, client.NewBrowser().PostJSON("/v1/auth/refresh", map[string]any{
		"client": map[string]any{"type": "ios"}, "refresh_token": s.Tokens.RefreshToken,
	}), http.StatusUnauthorized, "invalid-refresh-token")
}

// Pogrešna lozinka i nepostojeći nalog daju istu grešku; šesti pokušaj u minuti je 429.
func TestLoginDoesNotRevealAccountsAndIsThrottled(t *testing.T) {
	client := tests.New(t)
	register(client, "marko@example.com", "ios")

	assertProblem(t, login(client, "nema@example.com", strongPassword), http.StatusUnauthorized, "invalid-credentials")
	for range 5 {
		assertProblem(t, login(client, "marko@example.com", "pogrešna lozinka"), http.StatusUnauthorized, "invalid-credentials")
	}
	throttled := login(client, "marko@example.com", strongPassword)
	assertProblem(t, throttled, http.StatusTooManyRequests, "too-many-requests")
	throttled.AssertHeaderPresent("Retry-After")

	client.Travel(time.Minute + time.Second)
	login(client, "Marko@Example.com", strongPassword).AssertOK()
}

// Napad na jedan nalog sa mnogo adresa: posle 20 neuspeha na sat i nova adresa dobija 429.
func TestGuessingOnePasswordFromManyAddressesIsThrottled(t *testing.T) {
	client := tests.New(t)
	register(client, "zorica@example.com", "ios")

	for i := range 20 {
		assertProblem(t, login(client.NewBrowser().WithIP(fmt.Sprintf("203.0.113.%d", i+1)), "zorica@example.com", "pogrešna lozinka"),
			http.StatusUnauthorized, "invalid-credentials")
	}
	assertProblem(t, login(client.NewBrowser().WithIP("198.51.100.1"), "zorica@example.com", strongPassword),
		http.StatusTooManyRequests, "too-many-requests")

	client.Travel(time.Hour + time.Second)
	login(client.NewBrowser().WithIP("198.51.100.1"), "zorica@example.com", strongPassword).AssertOK()
}

// Isti nalog, ista adresa (kućni internet), veb i telefon: sesije su nezavisne, a veb
// dobija ime iz pregledača.
func TestOneAccountOnTheWebAndAPhoneFromTheSameAddress(t *testing.T) {
	client := tests.New(t)
	phone := register(client.NewBrowser().WithIP("192.0.2.10"), "dragan@example.com", "ios")
	const chromeOnMac = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"

	browser := client.NewBrowser().WithIP("192.0.2.10").WithHeader("X-Atar-Client", "web").WithHeader("User-Agent", chromeOnMac)
	browser.PostJSON("/v1/auth/login", map[string]any{
		"email": "dragan@example.com", "password": strongPassword, "client": map[string]any{"type": "web"},
	}).AssertOK()

	type page struct {
		Data []struct {
			ClientType string  `json:"client_type"`
			DeviceName *string `json:"device_name"`
		} `json:"data"`
	}
	asPhone := client.NewBrowser().WithIP("192.0.2.10").WithToken(phone.Tokens.AccessToken)
	names := map[string]string{}
	for _, s := range asPhone.GetJSON("/v1/me/sessions").AssertOK().JSON[page]().Data {
		if s.DeviceName != nil {
			names[s.ClientType] = *s.DeviceName
		}
	}
	if names["web"] != "Chrome na macOS-u" || names["ios"] != "Test" {
		t.Errorf("imena uređaja su %v, očekivano web: Chrome na macOS-u, ios: Test", names)
	}

	browser.PostJSON("/v1/auth/logout", nil).AssertNoContent()
	asPhone.GetJSON("/v1/me").AssertOK()
}

func TestWeakPasswordsAreRejectedInSerbian(t *testing.T) {
	client := tests.New(t)

	for password, want := range map[string]string{
		"kratka":            "Lozinka mora imati bar 8 znakova.",
		"password1":         "Lozinka je među najčešćim lozinkama. Izaberi drugu.",
		"mojNorolozinka":    "Lozinka ne sme da sadrži reč „noro”.",
		"jovan@example.com": "Lozinka ne sme da bude isto što i ime ili email.",
	} {
		res := client.WithHeader("X-Atar-Client", "web").PostJSON("/v1/auth/register", map[string]any{
			"name": "Jovan", "email": "jovan@example.com", "password": password, "client": map[string]any{"type": "web"},
		})
		p := assertProblem(t, res, http.StatusUnprocessableEntity, "validation-failed")
		if len(p.Errors["password"]) == 0 || p.Errors["password"][0] != want {
			t.Errorf("%q: greške su %v, očekivano %q", password, p.Errors, want)
		}
	}
}

// Reset lozinke: link iz emaila važi jednom, gasi sve sesije, a stara lozinka više ne radi.
func TestResettingAPasswordSignsOutEverywhere(t *testing.T) {
	client := tests.New(t)
	emails := mailtest.New(client)
	s := register(client, "jelena@example.com", "ios")

	client.PostJSON("/v1/auth/password/forgot", map[string]any{"email": "nema@example.com"}).AssertStatus(http.StatusAccepted)
	client.PostJSON("/v1/auth/password/forgot", map[string]any{"email": "jelena@example.com"}).AssertStatus(http.StatusAccepted)
	token := lastEmailToken(t, emails)

	client.PostJSON("/v1/auth/password/reset", map[string]any{"token": token, "password": "nova šuma kod potoka"}).AssertNoContent()

	p := assertProblem(t, client.PostJSON("/v1/auth/password/reset", map[string]any{"token": token, "password": "treća šuma kod potoka"}),
		http.StatusUnprocessableEntity, "validation-failed")
	if len(p.Errors["token"]) == 0 {
		t.Errorf("iskorišćen token mora da bude greška na polju token: %v", p.Errors)
	}
	assertProblem(t, client.NewBrowser().WithToken(s.Tokens.AccessToken).GetJSON("/v1/me"), http.StatusUnauthorized, "unauthenticated")
	assertProblem(t, login(client, "jelena@example.com", strongPassword), http.StatusUnauthorized, "invalid-credentials")
	login(client, "jelena@example.com", "nova šuma kod potoka").AssertOK()
}

func TestEmailIsVerifiedWithTheLinkFromRegistration(t *testing.T) {
	client := tests.New(t)
	emails := mailtest.New(client)
	s := register(client, "vesna@example.com", "ios")
	if s.User.EmailVerified {
		t.Fatal("novi nalog ne sme da bude potvrđen")
	}

	client.NewBrowser().PostJSON("/v1/auth/email/verify", map[string]any{"token": lastEmailToken(t, emails)}).AssertNoContent()

	client.NewBrowser().WithToken(s.Tokens.AccessToken).GetJSON("/v1/me").AssertOK().AssertJSONPath("email_verified", true)
}

// Promena lozinke odjavljuje druge uređaje i poništava ranije poslat link za reset, a
// trenutni uređaj ostaje prijavljen; korisnik vidi i gasi uređaje.
func TestChangingThePasswordSignsOutOtherDevices(t *testing.T) {
	client := tests.New(t)
	emails := mailtest.New(client)
	phone := register(client, "milan@example.com", "ios")
	tablet := login(client.NewBrowser(), "milan@example.com", strongPassword).AssertOK().JSON[authSession]()
	asPhone := client.NewBrowser().WithToken(phone.Tokens.AccessToken)

	type page struct {
		Data []struct {
			ID      string `json:"id"`
			Current bool   `json:"current"`
		} `json:"data"`
	}
	list := asPhone.GetJSON("/v1/me/sessions").AssertOK().JSON[page]()
	if len(list.Data) != 2 {
		t.Fatalf("očekivane dve sesije, dobijeno %d", len(list.Data))
	}

	p := assertProblem(t, asPhone.PutJSON("/v1/me/password", map[string]any{"current_password": "pogrešna", "password": "nova šuma kod potoka"}),
		http.StatusUnprocessableEntity, "validation-failed")
	if len(p.Errors["current_password"]) == 0 {
		t.Errorf("pogrešna trenutna lozinka mora da bude greška na current_password: %v", p.Errors)
	}

	client.PostJSON("/v1/auth/password/forgot", map[string]any{"email": "milan@example.com"}).AssertStatus(http.StatusAccepted)
	resetToken := lastEmailToken(t, emails)

	asPhone.PutJSON("/v1/me/password", map[string]any{"current_password": strongPassword, "password": "nova šuma kod potoka"}).AssertNoContent()

	asPhone.GetJSON("/v1/me").AssertOK()
	p = assertProblem(t, client.PostJSON("/v1/auth/password/reset", map[string]any{"token": resetToken, "password": "treća šuma kod potoka"}),
		http.StatusUnprocessableEntity, "validation-failed")
	if len(p.Errors["token"]) == 0 {
		t.Errorf("link za reset poslat pre promene lozinke ne sme da važi: %v", p.Errors)
	}
	assertProblem(t, client.NewBrowser().WithToken(tablet.Tokens.AccessToken).GetJSON("/v1/me"), http.StatusUnauthorized, "unauthenticated")

	asPhone.DeleteJSON("/v1/me/sessions/" + phone.Session.ID).AssertNoContent()
	assertProblem(t, asPhone.GetJSON("/v1/me"), http.StatusUnauthorized, "unauthenticated")
}

func TestHealthChecksTheDatabase(t *testing.T) {
	tests.New(t).GetJSON("/v1/health").AssertOK().AssertJSON(map[string]string{"status": "ok"})
}

// Link za novu lozinku ide kroz pravi red u bazi: posao čeka u tabeli jobs dok ga radnik ne uzme.
func TestThePasswordResetLinkIsSentByTheQueueWorker(t *testing.T) {
	client := tests.New(t, laraveltest.Queue("database"))
	emails := mailtest.New(client)
	register(client, "radnik@example.com", "ios")
	sentAtRegistration := len(emails.QueuedEmails())

	client.PostJSON("/v1/auth/password/forgot", map[string]any{"email": "radnik@example.com"}).AssertStatus(http.StatusAccepted)
	if len(emails.QueuedEmails()) != sentAtRegistration {
		t.Fatal("link ne sme da se pošalje pre nego što radnik uzme posao")
	}

	client.Command("queue:work --stop-when-empty --max-time=10").AssertSuccessful()
	client.AssertDatabaseCount("jobs", 0)
	token := lastEmailToken(t, emails)
	client.PostJSON("/v1/auth/password/reset", map[string]any{"token": token, "password": "nova šuma kod potoka"}).AssertNoContent()
}
