package feature_test

import (
	"strings"
	"testing"
	"time"

	"go.laravel.com/db"
	"go.laravel.com/mailtest"
	"go.laravel.com/model"

	"app/alerts"
	"app/models"
	"app/observations"
	"app/tests"
)

// series su merenja jednog senzora od 2023. do zadatog dana, svakih `every` dana: mirno stanje
// pa pad posle `drop` (nula: bez pada).
func series(sensor string, every int, until time.Time, drop time.Time, indices map[string][2]float64) []observations.Sample {
	var out []observations.Sample
	for d := time.Date(2023, 1, 1, 0, 0, 0, 0, time.UTC); !d.After(until); d = d.AddDate(0, 0, every) {
		for index, values := range indices {
			v := values[0]
			if !drop.IsZero() && !d.Before(drop) {
				v = values[1]
			}
			out = append(out, observations.Sample{Sensor: sensor, Acquired: d, Index: index, P50: &v, Pixels: 100, ValidFraction: 1, ResolutionM: 10})
		}
	}

	return out
}

func day(s string) time.Time {
	d, _ := time.Parse(time.DateOnly, s)
	return d
}

// Zimska seča: radar je vidi u januaru kao moguću promenu, a kad optika u maju vidi isto,
// isto upozorenje postaje pouzdano. Vlasnik dobija jedan mejl, ponovljena obrada ništa ne
// udvostručuje, a promena pre dodavanja parcele nije upozorenje.
func TestTheDetectorTurnsChangesIntoAlertsOnce(t *testing.T) {
	client := tests.New(t)
	emails := mailtest.New(client)
	as := owner(client, "nadzor@example.com")
	parcel := createParcel(t, as, "Bukva", rectangle(19.84, 45.15, 0.005, 0.003))
	ctx := client.Context()
	if _, err := db.Exec(ctx, "update users set email_verified_at = now(); update parcels set created_at = '2025-10-01'"); err != nil {
		t.Fatal(err)
	}
	p, err := model.Query[models.Parcel]().WhereEq("public_id", parcel.ID).First(ctx)
	if err != nil {
		t.Fatal(err)
	}
	cut := day("2026-01-05")
	radar := series("s1-asc", 6, day("2026-06-30"), cut, map[string][2]float64{"vh": {-15, -19}})
	winterOptics := series("s2", 5, day("2026-04-30"), cut, map[string][2]float64{"ndvi": {0.8, 0.3}, "nbr": {0.5, 0.1}})
	if err := observations.Save(ctx, p.ID, append(radar, winterOptics...)); err != nil {
		t.Fatal(err)
	}
	sent := len(emails.QueuedEmails())

	evaluate := func() int {
		t.Helper()
		n, err := alerts.Evaluate(ctx, "http://web.test", p.ID)
		if err != nil {
			t.Fatal(err)
		}
		return n
	}
	if n := evaluate(); n != 1 {
		t.Fatalf("zimi radar vidi jednu promenu, a nastalo je %d upozorenja", n)
	}
	list := as.GetJSON("/v1/alerts").AssertOK().JSON[alertList]()
	if len(list.Data) != 1 || list.Data[0].Confidence != "low" || strings.Join(list.Data[0].Evidence, ",") != "radar" || list.Data[0].Zone != "parcel" {
		t.Fatalf("sam radar zimi je moguća promena: %+v", list.Data)
	}
	queued := emails.QueuedEmails()
	if len(queued) != sent+1 || !strings.Contains(queued[len(queued)-1].Subject, "Bukva") {
		t.Fatalf("vlasnik dobija jedan mejl o promeni na parceli: %d", len(queued)-sent)
	}

	spring := series("s2", 5, day("2026-06-30"), cut, map[string][2]float64{"ndvi": {0.8, 0.3}, "nbr": {0.5, 0.1}})
	if err := observations.Save(ctx, p.ID, spring); err != nil {
		t.Fatal(err)
	}
	if n := evaluate(); n != 0 {
		t.Errorf("potvrda optikom nije nova promena, a nastalo je %d upozorenja", n)
	}
	list = as.GetJSON("/v1/alerts").AssertOK().JSON[alertList]()
	if len(list.Data) != 1 || list.Data[0].Confidence != "high" || strings.Join(list.Data[0].Evidence, ",") != "optical,radar" {
		t.Errorf("optika potvrđuje isto upozorenje: %+v", list.Data)
	}
	if len(emails.QueuedEmails()) != sent+1 {
		t.Errorf("potvrda ne šalje novi mejl")
	}

	if _, err := db.Exec(ctx, "delete from alerts; update parcels set created_at = '2026-07-01'"); err != nil {
		t.Fatal(err)
	}
	if n := evaluate(); n != 0 {
		t.Errorf("promena pre dodavanja parcele nije upozorenje, a nastalo je %d", n)
	}
}
