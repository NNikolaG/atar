package feature_test

import (
	"archive/zip"
	"bytes"
	"encoding/json"
	"fmt"
	"net/http"
	"strings"
	"testing"

	"go.laravel.com/laraveltest"
	"go.laravel.com/webtest"

	"app/tests"
)

// Uvoz parcela iz datoteke (ugovor: previewParcelImport).

type importPreview struct {
	Data []struct {
		Name     *string         `json:"name"`
		Geometry json.RawMessage `json:"geometry"`
		AreaHa   float64         `json:"area_ha"`
		Problem  *string         `json:"problem"`
	} `json:"data"`
	SkippedCount int `json:"skipped_count"`
}

// kmlPolygon je pravougaonik kao KML Polygon; prsten namerno nije zatvoren i nosi visinu,
// kao što ume da izveze GPS uređaj.
func kmlPolygon(lon, lat, width, height float64, holes ...string) string {
	return fmt.Sprintf(`<Polygon><outerBoundaryIs><LinearRing><coordinates>
		%[1]v,%[2]v,0 %[3]v,%[2]v,0 %[3]v,%[4]v,0 %[1]v,%[4]v,0
	</coordinates></LinearRing></outerBoundaryIs>%[5]s</Polygon>`, lon, lat, lon+width, lat+height, strings.Join(holes, ""))
}

func kmlHole(lon, lat, size float64) string {
	return fmt.Sprintf(`<innerBoundaryIs><LinearRing><coordinates>%[1]v,%[2]v %[3]v,%[2]v %[3]v,%[4]v %[1]v,%[4]v %[1]v,%[2]v</coordinates></LinearRing></innerBoundaryIs>`,
		lon, lat, lon+size, lat+size)
}

// surveyorKML liči na datoteku od geometra: fascikla, ime u više redova, rupa, parcela od
// dva dela, tačka bunara i jedna prevelika granica.
var surveyorKML = `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2"><Document><name>Premer</name><Folder><name>Parcele</name>
<Placemark><name>  Šuma
	iznad potoka </name>` + kmlPolygon(19.84, 45.15, 0.005, 0.003, kmlHole(19.841, 45.151, 0.001)) + `</Placemark>
<Placemark><name>Dve njive</name><MultiGeometry>` + kmlPolygon(19.90, 45.15, 0.002, 0.002) + kmlPolygon(19.91, 45.15, 0.002, 0.002) + `</MultiGeometry></Placemark>
<Placemark><name>Bunar</name><Point><coordinates>19.85,45.15,0</coordinates></Point></Placemark>
<Placemark><name>Ceo atar</name>` + kmlPolygon(19.70, 45.10, 0.1, 0.1) + `</Placemark>
</Folder></Document></kml>`

func uploadParcels(as *laraveltest.Client, name string, content []byte) *webtest.Response {
	return as.Upload("/v1/parcels/import", nil, webtest.File{Field: "file", Name: name, Content: content})
}

func assertFileError(t *testing.T, res *webtest.Response, want string) {
	t.Helper()
	p := assertProblem(t, res, http.StatusUnprocessableEntity, "validation-failed")
	if got := p.Errors["file"]; len(got) == 0 || !strings.Contains(got[0], want) {
		t.Errorf("greške su %v, očekivano file: %q", p.Errors, want)
	}
}

// Datoteka od geometra: API vrati granice sa imenima i površinom, ništa ne sačuva, a
// granica poslata u createParcel dobija istu površinu kao u pregledu.
func TestSurveyorKMLIsPreviewedThenSaved(t *testing.T) {
	client := tests.New(t)
	as := owner(client, "uvoz@example.com")

	preview := uploadParcels(as, "premer.kml", []byte(surveyorKML)).AssertOK().JSON[importPreview]()
	if len(preview.Data) != 3 || preview.SkippedCount != 1 {
		t.Fatalf("očekivane 3 granice i preskočen bunar, a stiglo je %d i %d preskočenih", len(preview.Data), preview.SkippedCount)
	}
	forest, fields, whole := preview.Data[0], preview.Data[1], preview.Data[2]
	if forest.Name == nil || *forest.Name != "Šuma iznad potoka" || forest.Problem != nil {
		t.Errorf("prva granica: ime iz KML-a bez suvišnih praznina i bez problema: %+v", forest)
	}
	if forest.AreaHa < 12 || forest.AreaHa > 13 {
		t.Errorf("šuma od oko 13 ha bez rupe od oko 0,9 ha, a površina je %v", forest.AreaHa)
	}
	var multi struct {
		Coordinates [][][][2]float64 `json:"coordinates"`
	}
	if err := json.Unmarshal(fields.Geometry, &multi); err != nil || len(multi.Coordinates) != 2 || fields.Problem != nil {
		t.Errorf("MultiGeometry od dve njive je jedna granica od dva dela: %s %+v", fields.Geometry, fields)
	}
	if whole.Problem == nil || !strings.Contains(*whole.Problem, "najviše 300 ha") {
		t.Errorf("prevelika granica mora doći sa porukom iz createParcel: %+v", whole)
	}

	type list struct {
		Data []parcelBody `json:"data"`
	}
	if n := len(as.GetJSON("/v1/parcels").AssertOK().JSON[list]().Data); n != 0 {
		t.Fatalf("pregled ne sme ništa da sačuva, a nalog ima %d parcela", n)
	}

	var geometry map[string]any
	if err := json.Unmarshal(forest.Geometry, &geometry); err != nil {
		t.Fatal(err)
	}
	saved := createParcel(t, as, *forest.Name, geometry)
	if saved.AreaHa != forest.AreaHa {
		t.Errorf("sačuvana parcela ima %v ha, a pregled je rekao %v ha", saved.AreaHa, forest.AreaHa)
	}
}

// KMZ je zipovan KML; čita se isto kao KML.
func TestKMZIsReadLikeKML(t *testing.T) {
	client := tests.New(t)
	as := owner(client, "kmz@example.com")

	var buf bytes.Buffer
	z := zip.NewWriter(&buf)
	w, err := z.Create("doc.kml")
	if err != nil {
		t.Fatal(err)
	}
	if _, err := w.Write([]byte(surveyorKML)); err != nil {
		t.Fatal(err)
	}
	if err := z.Close(); err != nil {
		t.Fatal(err)
	}

	preview := uploadParcels(as, "premer.kmz", buf.Bytes()).AssertOK().JSON[importPreview]()
	if len(preview.Data) != 3 || preview.SkippedCount != 1 || *preview.Data[0].Name != "Šuma iznad potoka" {
		t.Errorf("KMZ mora dati iste granice kao KML: %+v", preview)
	}
}

// GeoJSON iz GIS programa: ime iz svojstva naziv, linije se preskaču, a sama geometrija
// (bez Feature) je granica bez imena.
func TestGeoJSONFeaturesAndBareGeometry(t *testing.T) {
	client := tests.New(t)
	as := owner(client, "geojson@example.com")

	collection := map[string]any{"type": "FeatureCollection", "features": []any{
		map[string]any{"type": "Feature", "properties": map[string]any{"NAZIV": "Voćnjak kod puta", "povrsina": 1.2},
			"geometry": rectangle(19.84, 45.15, 0.002, 0.001)},
		map[string]any{"type": "Feature", "properties": nil,
			"geometry": map[string]any{"type": "LineString", "coordinates": [][2]float64{{19.84, 45.15}, {19.85, 45.16}}}},
		map[string]any{"type": "Feature", "properties": map[string]any{"name": "Van oblasti"},
			"geometry": rectangle(2.35, 48.85, 0.002, 0.002)},
	}}
	body, _ := json.Marshal(collection)
	preview := uploadParcels(as, "parcele.geojson", body).AssertOK().JSON[importPreview]()
	if len(preview.Data) != 2 || preview.SkippedCount != 1 {
		t.Fatalf("očekivane 2 granice i preskočena linija: %+v", preview)
	}
	if orchard := preview.Data[0]; orchard.Name == nil || *orchard.Name != "Voćnjak kod puta" || orchard.Problem != nil || orchard.AreaHa <= 0 {
		t.Errorf("voćnjak: ime iz svojstva NAZIV i površina: %+v", orchard)
	}
	if far := preview.Data[1]; far.Problem == nil || !strings.Contains(*far.Problem, "van oblasti") || far.AreaHa <= 0 {
		t.Errorf("granica u Parizu mora doći sa porukom o oblasti i površinom: %+v", far)
	}

	bare, _ := json.Marshal(rectangle(19.84, 45.15, 0.002, 0.001))
	single := uploadParcels(as, "granica.json", bare).AssertOK().JSON[importPreview]()
	if len(single.Data) != 1 || single.Data[0].Name != nil {
		t.Errorf("sama geometrija je jedna granica bez imena: %+v", single)
	}
}

// Datoteke koje ne mogu da se pročitaju: greška 422 na polju file sa razlogom.
func TestUnreadableParcelFilesAreRejected(t *testing.T) {
	client := tests.New(t)
	as := owner(client, "losa@example.com")

	// Gaus-Krigerove koordinate (metri), kako ih izvozi stariji GIS bez preračunavanja.
	projected, _ := json.Marshal(map[string]any{"type": "Polygon", "coordinates": [][][2]float64{{
		{7403000, 5003000}, {7403300, 5003000}, {7403300, 5003200}, {7403000, 5003000},
	}}})
	onlyPoints := `<kml xmlns="http://www.opengis.net/kml/2.2"><Placemark><Point><coordinates>19.8,45.1</coordinates></Point></Placemark></kml>`
	gpx := `<?xml version="1.0"?><gpx version="1.1"><trk><name>Šetnja</name></trk></gpx>`

	assertFileError(t, uploadParcels(as, "metri.geojson", projected), "WGS84")
	assertFileError(t, uploadParcels(as, "bunar.kml", []byte(onlyPoints)), "nema nijedne granice")
	assertFileError(t, uploadParcels(as, "staza.gpx", []byte(gpx)), "nije KML, KMZ, GeoJSON ni zipovan shapefile")
	assertFileError(t, uploadParcels(as, "parcele.kml", []byte(`<kml><Placemark><Polygon>`)), "oštećena")
	assertFileError(t, uploadParcels(as, "beleske.txt", []byte("parcela 12/3, 4 ha")), "nije KML, KMZ, GeoJSON ni zipovan shapefile")
	assertFileError(t, as.Upload("/v1/parcels/import", nil, webtest.FakeFile("file", "velika.kml", 6000)), "5 MB")
	assertFileError(t, as.Upload("/v1/parcels/import", nil), "Izaberi datoteku")
}
