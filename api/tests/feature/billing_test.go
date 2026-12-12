package feature_test

import (
	"net/http"
	"strings"
	"testing"
	"time"

	"go.laravel.com/db"
	"go.laravel.com/laraveltest"
	"go.laravel.com/mailtest"

	"app/billing"
	"app/tests"
)

type planBody struct {
	Plan struct {
		Code string `json:"code"`
		Name string `json:"name"`
	} `json:"plan"`
	Limits struct {
		Parcels *int     `json:"parcels"`
		AreaHa  *float64 `json:"area_ha"`
	} `json:"limits"`
	Usage struct {
		Parcels int     `json:"parcels"`
		AreaHa  float64 `json:"area_ha"`
	} `json:"usage"`
	EndsAt *time.Time `json:"ends_at"`
}

func myPlan(as *laraveltest.Client) planBody {
	return as.Get("/v1/me/plan").AssertOK().JSON[planBody]()
}

// Besplatan paket pokriva jednu parcelu do 10 ha. Veći paket diže ograničenja, a kad
// pretplata istekne, parcele ostaju: mogu da se preimenuju, smanje i obrišu, ali ne i da rastu.
func TestPlanLimitsComeFromThePlanAndOutliveTheSubscription(t *testing.T) {
	client := tests.New(t)
	as := freeOwner(client, "paket@example.com")

	free := myPlan(as)
	if free.Plan.Code != "free" || free.Plan.Name != "Besplatno" || free.Limits.Parcels == nil || *free.Limits.Parcels != 1 ||
		free.Limits.AreaHa == nil || *free.Limits.AreaHa != 10 || free.Usage.Parcels != 0 || free.EndsAt != nil {
		t.Fatalf("nov nalog mora imati besplatan paket: %+v", free)
	}

	small := createParcel(t, as, "Mala", rectangle(19.84, 45.15, 0.002, 0.002))
	second := as.PostJSON("/v1/parcels", map[string]any{"name": "Druga", "land_type": "forest", "geometry": rectangle(19.90, 45.15, 0.002, 0.002)})
	if p := assertProblem(t, second, http.StatusForbidden, "plan-limit-exceeded"); p.Detail != "Paket Besplatno pokriva najviše 1 parcelu." {
		t.Errorf("detalj je %q", p.Detail)
	}
	bigger := as.PatchJSON("/v1/parcels/"+small.ID, map[string]any{"geometry": rectangle(19.84, 45.15, 0.005, 0.003)})
	if p := assertProblem(t, bigger, http.StatusForbidden, "plan-limit-exceeded"); p.Detail == "" {
		t.Error("veća granica od paketa mora reći koliko paket pokriva")
	}

	until := time.Now().AddDate(1, 0, 0).Format(time.DateOnly)
	client.Command("billing:grant --email=paket@example.com --plan=cuvar --until=" + until).AssertSuccessful()
	cuvar := myPlan(as)
	if cuvar.Plan.Code != "cuvar" || cuvar.Limits.Parcels != nil || *cuvar.Limits.AreaHa != 50 || cuvar.EndsAt == nil ||
		cuvar.EndsAt.Format(time.DateOnly) != time.Now().AddDate(1, 0, 1).UTC().Format(time.DateOnly) {
		t.Fatalf("Čuvar je bez ograničenja broja parcela, do 50 ha, do kraja dana --until: %+v", cuvar)
	}
	createParcel(t, as, "Druga", rectangle(19.90, 45.15, 0.002, 0.002))
	tooBig := as.PostJSON("/v1/parcels", map[string]any{"name": "Velika", "land_type": "forest", "geometry": rectangle(19.95, 45.15, 0.01, 0.006)})
	assertProblem(t, tooBig, http.StatusForbidden, "plan-limit-exceeded")
	if got := myPlan(as).Usage; got.Parcels != 2 || got.AreaHa < 6 || got.AreaHa > 8 {
		t.Errorf("odbijena parcela ne sme da ostane: %+v", got)
	}

	// Preklopljene pretplate (veb i prodavnica aplikacija): važi bolji paket.
	client.Command("billing:grant --email=paket@example.com --plan=imanje --until=" + until).AssertSuccessful()
	if got := myPlan(as).Plan.Code; got != "imanje" {
		t.Errorf("od dve pretplate mora važiti bolji paket, a važi %s", got)
	}

	if _, err := db.Exec(client.Context(), "update subscriptions set starts_at = now() - interval '2 days', ends_at = now() - interval '1 day'"); err != nil {
		t.Fatal(err)
	}
	expired := myPlan(as)
	if expired.Plan.Code != "free" || expired.Usage.Parcels != 2 {
		t.Fatalf("posle isteka važi besplatan paket, a parcele ostaju: %+v", expired)
	}
	as.PatchJSON("/v1/parcels/"+small.ID, map[string]any{"name": "Preimenovana"}).AssertOK()
	as.PatchJSON("/v1/parcels/"+small.ID, map[string]any{"geometry": rectangle(19.84, 45.15, 0.001, 0.002)}).AssertOK()
	grow := as.PatchJSON("/v1/parcels/"+small.ID, map[string]any{"geometry": rectangle(19.84, 45.15, 0.002, 0.002)})
	assertProblem(t, grow, http.StatusForbidden, "plan-limit-exceeded")
	as.Delete("/v1/parcels/" + small.ID).AssertNoContent()
}

// Potvrda emaila daje 30 dana paketa Čuvar; posle toga važi besplatan paket.
func TestConfirmingTheEmailStartsTheTrial(t *testing.T) {
	client := tests.New(t)
	emails := mailtest.New(client)
	s := register(client, "proba@example.com", "android")
	as := client.NewBrowser().WithToken(s.Tokens.AccessToken)
	if got := myPlan(as).Plan.Code; got != "free" {
		t.Fatalf("pre potvrde emaila paket je besplatan, a ne %s", got)
	}

	client.NewBrowser().PostJSON("/v1/auth/email/verify", map[string]any{"token": lastEmailToken(t, emails)}).AssertNoContent()

	trial := myPlan(as)
	if trial.Plan.Code != "cuvar" || trial.EndsAt == nil {
		t.Fatalf("posle potvrde važi Čuvar sa krajem probnog perioda: %+v", trial)
	}
	if days := time.Until(*trial.EndsAt).Hours() / 24; days < 29.9 || days > 30 {
		t.Fatalf("posle potvrde važi Čuvar 30 dana: %+v", trial)
	}
	if _, err := db.Exec(client.Context(), "update subscriptions set starts_at = now() - interval '31 days', ends_at = now() - interval '1 day'"); err != nil {
		t.Fatal(err)
	}
	if got := myPlan(as); got.Plan.Code != "free" || got.EndsAt != nil {
		t.Errorf("posle probnog perioda važi besplatan paket: %+v", got)
	}
}

func monitoring(t *testing.T, as *laraveltest.Client, id string) string {
	t.Helper()
	p := as.Get("/v1/parcels/" + id).AssertOK().JSON[parcelBody]()
	if p.MonitoringPausedBy == nil {
		return p.MonitoringStatus
	}

	return p.MonitoringStatus + " (" + *p.MonitoringPausedBy + ")"
}

// Kad probni period istekne, prati se ono što staje u besplatan paket (najstarija parcela), a
// ostale parcele se pauziraju i korisnik dobija mejl. Korisnik bira koju parcelu pratimo, a
// veći paket nastavlja parcele koje je pauzirao paket, ali ne i one koje je pauzirao korisnik.
func TestMonitoringShrinksToThePlanAndTheUserChoosesWhatStays(t *testing.T) {
	client := tests.New(t)
	emails := mailtest.New(client)
	s := register(client, "istek@example.com", "ios")
	as := client.NewBrowser().WithToken(s.Tokens.AccessToken)
	client.NewBrowser().PostJSON("/v1/auth/email/verify", map[string]any{"token": lastEmailToken(t, emails)}).AssertNoContent()

	oldest := createParcel(t, as, "Bukva", rectangle(19.84, 45.15, 0.002, 0.002))
	middle := createParcel(t, as, "Cer", rectangle(19.88, 45.15, 0.003, 0.003))
	newest := createParcel(t, as, "Abonos", rectangle(19.92, 45.15, 0.002, 0.002))

	if _, err := db.Exec(client.Context(), "update subscriptions set starts_at = now() - interval '31 days', ends_at = now() - interval '1 day'"); err != nil {
		t.Fatal(err)
	}
	if err := billing.FitAllMonitoring(client.Context()); err != nil {
		t.Fatal(err)
	}

	want := map[string]string{oldest.ID: "active", middle.ID: "paused (plan)", newest.ID: "paused (plan)"}
	for id, w := range want {
		if got := monitoring(t, as, id); got != w {
			t.Errorf("parcela %s: nadzor %q, očekivano %q", id, got, w)
		}
	}
	queued := emails.QueuedEmails()
	last := queued[len(queued)-1]
	if !strings.Contains(last.Text, "- Abonos\n- Cer\n") || !strings.Contains(last.Text, "najviše 1 parcelu do 10 ha ukupno") {
		t.Errorf("mejl mora nabrojati pauzirane parcele i reći šta paket pokriva:\n%s", last.Text)
	}

	// Korisnik umesto najstarije bira najnoviju; treća ne staje.
	as.PatchJSON("/v1/parcels/"+oldest.ID, map[string]any{"monitoring_status": "paused"}).AssertOK()
	as.PatchJSON("/v1/parcels/"+newest.ID, map[string]any{"monitoring_status": "active"}).AssertOK()
	assertProblem(t, as.PatchJSON("/v1/parcels/"+middle.ID, map[string]any{"monitoring_status": "active"}), http.StatusForbidden, "plan-limit-exceeded")

	sent := len(emails.QueuedEmails())
	if err := billing.FitAllMonitoring(client.Context()); err != nil {
		t.Fatal(err)
	}
	if got := monitoring(t, as, newest.ID); got != "active" || len(emails.QueuedEmails()) != sent {
		t.Errorf("raspored ne sme da poništi izbor korisnika ni da šalje nov mejl: %q", got)
	}

	client.Command("billing:grant --email=istek@example.com --plan=cuvar").AssertSuccessful()
	want = map[string]string{oldest.ID: "paused (user)", middle.ID: "active", newest.ID: "active"}
	for id, w := range want {
		if got := monitoring(t, as, id); got != w {
			t.Errorf("posle većeg paketa parcela %s: nadzor %q, očekivano %q", id, got, w)
		}
	}
}
