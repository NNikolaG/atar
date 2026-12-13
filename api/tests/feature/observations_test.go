package feature_test

import (
	"testing"
	"time"

	"go.laravel.com/db"
	"go.laravel.com/model"

	"app/models"
	"app/observations"
	"app/tests"
)

// Merenja se čuvaju kakva su stigla (i snimak bez validnih piksela), ponovljen upis ih ne
// udvostručuje nego prepisuje, a brisanje parcele briše i njena merenja.
func TestObservationsAreStoredOncePerSceneAndGoWithTheParcel(t *testing.T) {
	client := tests.New(t)
	as := owner(client, "merenja@example.com")
	parcel := createParcel(t, as, "Bukva", rectangle(19.84, 45.15, 0.005, 0.003))
	ctx := client.Context()
	p, err := model.Query[models.Parcel]().WhereEq("public_id", parcel.ID).First(ctx)
	if err != nil {
		t.Fatal(err)
	}
	v := func(x float64) *float64 { return &x }
	day := func(s string) time.Time { d, _ := time.Parse(time.DateOnly, s); return d }
	samples := []observations.Sample{
		{Sensor: "s2", Acquired: day("2026-08-05"), Index: "ndvi", Mean: v(0.41), P2: v(0.1), P50: v(0.4), P90: v(0.8),
			Pixels: 120, ValidFraction: 1.04, ResolutionM: 10, SclDark: v(0.3), SclShadow: v(0.2)},
		{Sensor: "s2", Acquired: day("2026-08-06"), Index: "ndvi", Pixels: 120, ValidFraction: 0, ResolutionM: 10},
		{Sensor: "s1-asc", Acquired: day("2025-12-30"), Index: "vh", P50: v(-17.5), Pixels: 30, ValidFraction: 1, ResolutionM: 20},
	}
	if err := observations.Save(ctx, p.ID, samples); err != nil {
		t.Fatal(err)
	}
	samples[0].P50 = v(0.39)
	if err := observations.Save(ctx, p.ID, samples[:1]); err != nil {
		t.Fatal(err)
	}

	got, err := observations.Of(ctx, p.ID)
	if err != nil {
		t.Fatal(err)
	}
	if len(got) != 3 {
		t.Fatalf("očekivana tri merenja, dobijeno %d", len(got))
	}
	radar, fire, cloudy := got[0], got[1], got[2]
	if radar.Sensor != "s1-asc" || !radar.Acquired.Equal(day("2025-12-30")) || *radar.P50 != -17.5 || radar.SclShadow != nil {
		t.Errorf("radar: %+v", radar)
	}
	if *fire.P50 != 0.39 || fire.ValidFraction != 1 || *fire.SclShadow != 0.2 || *fire.P2 != 0.1 || fire.ResolutionM != 10 {
		t.Errorf("ponovljen upis prepisuje, a udeo preko 1 se odseca: %+v", fire)
	}
	if cloudy.P50 != nil || cloudy.Mean != nil {
		t.Errorf("snimak bez validnih piksela nema statistiku: %+v", cloudy)
	}

	as.Delete("/v1/parcels/" + parcel.ID).AssertNoContent()
	if left, err := db.SelectOne[int](ctx, "select count(*) from observations"); err != nil || left != 0 {
		t.Errorf("merenja obrisane parcele ostaju: %d %v", left, err)
	}
}
