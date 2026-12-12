package feature_test

import (
	"testing"

	"go.laravel.com/httpclienttest"

	"app/tests"
)

// Mesto parcele iz granica opština (OpenStreetMap, komanda municipalities:import).

// osmWay je OSM put sa geometrijom, kako ga Overpass vraća uz „out geom”.
func osmWay(role string, points ...[2]float64) map[string]any {
	geometry := make([]map[string]float64, len(points))
	for i, p := range points {
		geometry[i] = map[string]float64{"lon": p[0], "lat": p[1]}
	}

	return map[string]any{"type": "way", "role": role, "geometry": geometry}
}

// Opština Probna je kvadrat 20,0–20,1° E, 44,0–44,1° N čija granica ide kroz dva puta, sa
// rupom 20,04–20,06° koja pripada samo gradu. Grad (Пробоград) obuhvata sve i ima samo
// ćirilično ime.
var overpassMunicipalities = map[string]any{"elements": []any{
	map[string]any{"type": "relation", "id": 101, "tags": map[string]string{
		"boundary": "administrative", "admin_level": "8", "name": "Општина Пробна", "name:sr-Latn": "Opština Probna",
	}, "members": []any{
		osmWay("outer", [2]float64{20.0, 44.0}, [2]float64{20.1, 44.0}, [2]float64{20.1, 44.1}),
		osmWay("outer", [2]float64{20.1, 44.1}, [2]float64{20.0, 44.1}, [2]float64{20.0, 44.0}),
		osmWay("inner", [2]float64{20.04, 44.04}, [2]float64{20.06, 44.04}, [2]float64{20.06, 44.06}, [2]float64{20.04, 44.06}, [2]float64{20.04, 44.04}),
		map[string]any{"type": "node", "role": "admin_centre"},
	}},
	map[string]any{"type": "relation", "id": 100, "tags": map[string]string{
		"boundary": "administrative", "admin_level": "7", "name": "Град Пробоград",
	}, "members": []any{
		osmWay("outer", [2]float64{19.9, 43.9}, [2]float64{20.3, 43.9}, [2]float64{20.3, 44.3}, [2]float64{19.9, 44.3}, [2]float64{19.9, 43.9}),
	}},
}}

// Parcela nacrtana pre uvoza dobija mesto kad se opštine uvezu, a nova odmah pri crtanju:
// opština ima prednost nad gradom, rupa u opštini pripada gradu, a van granica mesta nema.
func TestParcelPlaceComesFromMunicipalityBoundaries(t *testing.T) {
	client := tests.New(t)
	as := owner(client, "mesto@example.com")
	overpass := httpclienttest.New(client).Respond("overpass-api.de/*", httpclienttest.JSON(overpassMunicipalities))

	early := createParcel(t, as, "Pre uvoza", rectangle(20.01, 44.01, 0.002, 0.002))
	if early.Place != nil {
		t.Fatalf("pre uvoza opština mesto mora biti null, a jeste %q", *early.Place)
	}

	client.Command("municipalities:import").AssertSuccessful()
	overpass.AssertSentCount(1)

	if got := placeOf(as.GetJSON("/v1/parcels/" + early.ID).AssertOK().JSON[parcelBody]()); got != "Probna" {
		t.Errorf("parcela iz opštine Probna posle uvoza ima mesto %q", got)
	}
	for _, c := range []struct {
		name     string
		lon, lat float64
		want     string
	}{
		{"U rupi opštine", 20.049, 44.049, "Probograd"},
		{"Samo u gradu", 20.2, 44.2, "Probograd"},
		{"Van granica", 20.5, 44.5, ""},
	} {
		if got := placeOf(createParcel(t, as, c.name, rectangle(c.lon, c.lat, 0.002, 0.002))); got != c.want {
			t.Errorf("%s: mesto je %q, očekivano %q", c.name, got, c.want)
		}
	}

	// Ponovni uvoz istih granica ne menja ništa.
	client.Command("municipalities:import").AssertSuccessful()
	if got := placeOf(as.GetJSON("/v1/parcels/" + early.ID).AssertOK().JSON[parcelBody]()); got != "Probna" {
		t.Errorf("posle ponovnog uvoza mesto je %q", got)
	}
}

// placeOf je mesto parcele; null je prazan tekst.
func placeOf(p parcelBody) string {
	if p.Place == nil {
		return ""
	}

	return *p.Place
}

// Preopterećen javni Overpass („at capacity”) posle tri pokušaja ustupa mesto drugom serveru.
func TestMunicipalitiesImportFallsBackToAnotherOverpassServer(t *testing.T) {
	client := tests.New(t)
	overpass := httpclienttest.New(client).
		Respond("overpass-api.de/*", httpclienttest.Text("Overpass API server is currently at capacity").WithStatus(504)).
		Respond("overpass.kumi.systems/*", httpclienttest.JSON(overpassMunicipalities))

	client.Command("municipalities:import").AssertSuccessful()
	overpass.AssertSentCount(4)
}
