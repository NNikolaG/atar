package feature_test

import (
	"os"
	"strings"
	"testing"

	"go.laravel.com/db"
	"go.laravel.com/httpclienttest"
	"go.laravel.com/queuetest"

	"app/jobs"
	"app/services"
	"app/sources/cdse"
	"app/tests"
)

// Nadzor: isključen ne radi ništa; uključen samo za izabrane naloge ne dira ostale; parcelu
// stavlja u red jednom po intervalu, posao
// preuzima istoriju od 1. januara pre dve godine za sva tri senzora i beleži potrošnju, sledeće
// preuzimanje traži samo nove dane, a kad je mesečna granica dostignuta, ne šalje se ništa.
func TestMonitoringFetchesFromCDSEWithinTheMonthlyQuota(t *testing.T) {
	client := tests.New(t)
	queued := queuetest.New(client, queuetest.Only(jobs.MonitorParcel{}))
	s2, err := os.ReadFile("../../sources/cdse/testdata/statistics-s2.json")
	if err != nil {
		t.Fatal(err)
	}
	s1, err := os.ReadFile("../../sources/cdse/testdata/statistics-s1-desc.json")
	if err != nil {
		t.Fatal(err)
	}
	api := httpclienttest.New(client).
		Respond("identity.dataspace.copernicus.eu/*", httpclienttest.JSON(map[string]any{"access_token": "probni", "expires_in": 3600})).
		Respond("sh.dataspace.copernicus.eu/statistics/v1", httpclienttest.AnswerFunc(func(req *httpclienttest.Request) httpclienttest.Answer {
			body := s1
			if strings.Contains(string(req.Body), "sentinel-2-l2a") {
				body = s2
			}
			return httpclienttest.Text(string(body)).WithHeader("Content-Type", "application/json").WithHeader("x-processingunits-spent", "0.5")
		})).
		PreventStrayRequests()
	as := owner(client, "satelit@example.com")
	parcel := createParcel(t, as, "Bukva", rectangle(19.84, 45.15, 0.005, 0.003))
	ctx := client.Context()
	monitoring := &services.From(ctx).Monitoring

	if err := jobs.DispatchMonitoring(ctx); err != nil {
		t.Fatal(err)
	}
	queued.AssertNothingPushed()

	monitoring.Enabled = true
	monitoring.Source = &cdse.Client{ID: "id", Secret: "tajna", MonthlyRequests: 100, MonthlyPU: 100}
	monitoring.OnlyEmails = []string{"neko.drugi@example.com"}
	if err := jobs.DispatchMonitoring(ctx); err != nil {
		t.Fatal(err)
	}
	queued.AssertNothingPushed()
	monitoring.OnlyEmails = []string{"neko.drugi@example.com", "satelit@example.com"}
	for range 2 {
		if err := jobs.DispatchMonitoring(ctx); err != nil {
			t.Fatal(err)
		}
	}
	pushed := queued.Pushed[jobs.MonitorParcel]()
	if len(pushed) != 1 {
		t.Fatalf("parcela ide u red jednom po intervalu, a stavljena je %d puta", len(pushed))
	}

	statistics := func() []*httpclienttest.Request {
		var out []*httpclienttest.Request
		for _, r := range api.Sent() {
			if strings.Contains(r.URL, "/statistics/v1") {
				out = append(out, r)
			}
		}
		return out
	}
	if err := pushed[0].Job.Handle(ctx); err != nil {
		t.Fatal(err)
	}
	first := statistics()
	if len(first) != 9 {
		t.Fatalf("nova parcela: tri godine za tri senzora, a poslato je %d zahteva", len(first))
	}
	body := string(first[0].Body)
	for _, want := range []string{`"crs":"http://www.opengis.net/def/crs/EPSG/0/32634"`, `"resx":10`, `"from":"2024-01-01T00:00:00Z"`, `"k":[2,5,10,25,50,75,90]`} {
		if !strings.Contains(body, want) {
			t.Errorf("zahtev nema %s:\n%.600s", want, body)
		}
	}
	if !strings.Contains(string(first[len(first)-1].Body), `"orbitDirection":"DESCENDING"`) {
		t.Errorf("radar se traži posebno po prolazu")
	}
	type counts struct{ S2, Radar, Requests int }
	got, err := db.SelectOne[counts](ctx, `select
		(select count(*) from observations where sensor = 's2') as s2,
		(select count(*) from observations where sensor <> 's2') as radar,
		(select requests from source_usage) as requests`)
	if err != nil {
		t.Fatal(err)
	}
	if got != (counts{S2: 32, Radar: 20, Requests: 9}) {
		t.Errorf("merenja i potrošnja: %+v", got)
	}

	if err := pushed[0].Job.Handle(ctx); err != nil {
		t.Fatal(err)
	}
	if n := len(statistics()) - len(first); n != 3 {
		t.Errorf("dopuna traži samo tekuću godinu za tri senzora, a poslato je %d zahteva", n)
	}

	as.PatchJSON("/v1/parcels/"+parcel.ID, map[string]any{"geometry": rectangle(19.84, 45.15, 0.004, 0.003)}).AssertOK()
	before := len(statistics())
	if err := pushed[0].Job.Handle(ctx); err != nil {
		t.Fatal(err)
	}
	if n := len(statistics()) - before; n != 9 {
		t.Errorf("nova granica traži merenja ispočetka, a poslato je %d zahteva", n)
	}

	monitoring.Source = &cdse.Client{ID: "id", Secret: "tajna", MonthlyRequests: 21, MonthlyPU: 100}
	sent := len(api.Sent())
	if err := pushed[0].Job.Handle(ctx); err != nil {
		t.Fatal(err)
	}
	if len(api.Sent()) != sent {
		t.Errorf("posle mesečne granice ne sme da ode nijedan zahtev")
	}
}
