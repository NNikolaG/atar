package geo

import (
	"encoding/json"
	"strings"
	"testing"
)

const square = `{"type":"Polygon","coordinates":[[[19.6,43.1],[19.61,43.1],[19.61,43.11],[19.6,43.11],[19.6,43.1]]]}`

func TestAPolygonBecomesAMultiPolygon(t *testing.T) {
	var m MultiPolygon
	if err := json.Unmarshal([]byte(square), &m); err != nil {
		t.Fatal(err)
	}

	out, err := json.Marshal(m)
	if err != nil {
		t.Fatal(err)
	}
	want := `{"type":"MultiPolygon","coordinates":[[[[19.6,43.1],[19.61,43.1],[19.61,43.11],[19.6,43.11],[19.6,43.1]]]]}`
	if string(out) != want {
		t.Errorf("dobijeno %s", out)
	}
}

func TestAMultiPolygonRoundTrips(t *testing.T) {
	in := `{"type":"MultiPolygon","coordinates":[[[[19.6,43.1],[19.61,43.1],[19.61,43.11],[19.6,43.1]]],[[[20,43],[20.01,43],[20.01,43.01],[20,43]]]]}`

	var m MultiPolygon
	if err := json.Unmarshal([]byte(in), &m); err != nil {
		t.Fatal(err)
	}
	if len(m) != 2 {
		t.Fatalf("očekivana dva poligona, dobijeno %d", len(m))
	}
	out, err := json.Marshal(m)
	if err != nil {
		t.Fatal(err)
	}
	if string(out) != in {
		t.Errorf("dobijeno %s", out)
	}
}

func TestTheValueIsEWKT(t *testing.T) {
	var m MultiPolygon
	if err := json.Unmarshal([]byte(square), &m); err != nil {
		t.Fatal(err)
	}

	v, err := m.Value()
	if err != nil {
		t.Fatal(err)
	}
	want := "SRID=4326;MULTIPOLYGON(((19.6 43.1,19.61 43.1,19.61 43.11,19.6 43.11,19.6 43.1)))"
	if v != want {
		t.Errorf("dobijeno %v", v)
	}
}

func TestBadGeometryIsRejected(t *testing.T) {
	cases := map[string]string{
		"nije zatvoren": `{"type":"Polygon","coordinates":[[[19.6,43.1],[19.61,43.1],[19.61,43.11],[19.6,43.11]]]}`,
		"van opsega":    `{"type":"Polygon","coordinates":[[[190,43.1],[19.61,43.1],[19.61,43.11],[190,43.1]]]}`,
		"pogrešan tip":  `{"type":"Point","coordinates":[19.6,43.1]}`,
		"prazan":        `{"type":"MultiPolygon","coordinates":[]}`,
	}
	for name, in := range cases {
		var m MultiPolygon
		if err := json.Unmarshal([]byte(in), &m); err == nil {
			t.Errorf("%s: geometrija je prihvaćena", name)
		}
	}
}

func TestScanRejectsAnotherSRID(t *testing.T) {
	// SRID=3857;POLYGON((0 0,1 0,1 1,0 0)), little endian
	ewkb := "0103000020110F0000010000000400000000000000000000000000000000000000000000000000F03F0000000000000000000000000000F03F000000000000F03F00000000000000000000000000000000"

	var m MultiPolygon
	err := m.Scan(ewkb)
	if err == nil || !strings.Contains(err.Error(), "SRID") {
		t.Errorf("očekivana greška za SRID, dobijeno %v", err)
	}
}
