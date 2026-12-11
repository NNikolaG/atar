package feature_test

import (
	"encoding/json"
	"testing"

	"go.laravel.com/db"
	"go.laravel.com/laraveltest"
	"go.laravel.com/model"

	"app/platform/geo"
	"app/tests"
)

// geoProbe postoji samo u testu: privremena tabela sa kolonom kao u parcelama.
type geoProbe struct {
	ID   int64            `json:"-"`
	Area geo.MultiPolygon `json:"area"`
}

func (geoProbe) TableName() string { return "geo_probes" }

const parcel = `{"type":"Polygon","coordinates":[[[19.6,43.1],[19.61,43.1],[19.61,43.11],[19.6,43.11],[19.6,43.1]]]}`

func newGeoProbes(t *testing.T) *laraveltest.Client {
	client := tests.New(t)
	_, err := db.From(client.Context()).ExecContext(client.Context(),
		"create temp table geo_probes (id bigint generated always as identity primary key, area geometry(MultiPolygon, 4326) not null)")
	if err != nil {
		t.Fatal(err)
	}

	return client
}

func TestAModelStoresAndReadsGeometry(t *testing.T) {
	client := newGeoProbes(t)
	ctx := client.Context()

	var area geo.MultiPolygon
	if err := json.Unmarshal([]byte(parcel), &area); err != nil {
		t.Fatal(err)
	}

	created := &geoProbe{Area: area}
	if err := model.Create(ctx, created); err != nil {
		t.Fatal(err)
	}

	found, err := model.Find[geoProbe](ctx, created.ID)
	if err != nil {
		t.Fatal(err)
	}
	out, _ := json.Marshal(found.Area)
	want, _ := json.Marshal(area)
	if string(out) != string(want) {
		t.Errorf("iz baze je izašlo %s, a upisano je %s", out, want)
	}

	// Baza mora da vidi pravu geometriju: površina oko 90.6 ha.
	ha, err := db.SelectOne[float64](ctx, "select round((ST_Area(area::geography) / 10000)::numeric, 1)::float8 from geo_probes where id = ?", created.ID)
	if err != nil {
		t.Fatal(err)
	}
	if ha < 89.5 || ha > 91.5 {
		t.Errorf("površina je %.1f ha", ha)
	}
}

func TestAQueryReadsGeoJSONFromSQL(t *testing.T) {
	client := tests.New(t)

	var area geo.MultiPolygon
	if err := json.Unmarshal([]byte(parcel), &area); err != nil {
		t.Fatal(err)
	}

	type row struct {
		Area geo.MultiPolygon
	}
	got, err := db.SelectOne[row](client.Context(), "select ST_AsGeoJSON(ST_Multi(?::geometry)) as area", area)
	if err != nil {
		t.Fatal(err)
	}
	if len(got.Area) != 1 || len(got.Area[0][0]) != 5 {
		t.Errorf("pročitano %v", got.Area)
	}
}

func TestAGeometryColumnWithHolesAndManyPartsIsRead(t *testing.T) {
	client := tests.New(t)

	type row struct {
		Area geo.MultiPolygon
	}
	got, err := db.SelectOne[row](client.Context(), `select ST_GeomFromText(
		'MULTIPOLYGON(((0 0,10 0,10 10,0 10,0 0),(2 2,2 3,3 3,2 2)),((20 20,21 20,21 21,20 20)))', 4326) as area`)
	if err != nil {
		t.Fatal(err)
	}
	if len(got.Area) != 2 || len(got.Area[0]) != 2 || got.Area[1][0][1] != (geo.Point{21, 20}) {
		t.Errorf("pročitano %v", got.Area)
	}
}
