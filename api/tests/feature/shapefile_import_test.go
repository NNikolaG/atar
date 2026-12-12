package feature_test

import (
	"archive/zip"
	"bytes"
	"encoding/binary"
	"encoding/json"
	"math"
	"testing"

	"golang.org/x/text/encoding/charmap"

	"app/tests"
)

// Zipovan shapefile, kakav šalje geometar (ugovor: previewParcelImport).

// mgiZone7 je .prj koji ArcGIS i QGIS pišu za stari srpski Gaus-Kriger (MGI 1901, zona 7).
const mgiZone7 = `PROJCS["MGI_1901_Balkans_zone_7",GEOGCS["GCS_MGI_1901",DATUM["D_MGI_1901",SPHEROID["Bessel_1841",6377397.155,299.1528128]],PRIMEM["Greenwich",0.0],UNIT["Degree",0.0174532925199433]],PROJECTION["Transverse_Mercator"],PARAMETER["False_Easting",7500000.0],PARAMETER["False_Northing",0.0],PARAMETER["Central_Meridian",21.0],PARAMETER["Scale_Factor",0.9999],PARAMETER["Latitude_Of_Origin",0.0],UNIT["Meter",1.0]]`

// Tačka 19,84° E, 45,25° N u zoni 7 (EPSG:3909), u metrima.
const gkX, gkY = 7409375.755, 5012372.211

// shpRing je prsten u koordinatama datoteke; shape bez prstenova je prazan zapis.
type shpRing [][2]float64

// square je kvadrat od tačke (x, y) širine w i visine h; clockwise daje smer kazaljke,
// koji shapefile traži za spoljni prsten.
func square(x, y, w, h float64, clockwise bool) shpRing {
	r := shpRing{{x, y}, {x + w, y}, {x + w, y + h}, {x, y + h}, {x, y}}
	if clockwise {
		for i, j := 0, len(r)-1; i < j; i, j = i+1, j-1 {
			r[i], r[j] = r[j], r[i]
		}
	}

	return r
}

// writeSHP piše .shp sa poligonima (tip 5) po ESRI specifikaciji.
func writeSHP(shapes [][]shpRing) []byte {
	var body bytes.Buffer
	for i, rings := range shapes {
		var rec bytes.Buffer
		w := func(v any) { binary.Write(&rec, binary.LittleEndian, v) }
		if len(rings) == 0 {
			w(int32(0))
		} else {
			w(int32(5))
			w([4]float64{})
			n := 0
			for _, r := range rings {
				n += len(r)
			}
			w(int32(len(rings)))
			w(int32(n))
			at := 0
			for _, r := range rings {
				w(int32(at))
				at += len(r)
			}
			for _, r := range rings {
				for _, pt := range r {
					w(pt)
				}
			}
		}
		binary.Write(&body, binary.BigEndian, int32(i+1))
		binary.Write(&body, binary.BigEndian, int32(rec.Len()/2))
		body.Write(rec.Bytes())
	}

	head := make([]byte, 100)
	binary.BigEndian.PutUint32(head[0:], 9994)
	binary.BigEndian.PutUint32(head[24:], uint32((100+body.Len())/2))
	binary.LittleEndian.PutUint32(head[28:], 1000)
	binary.LittleEndian.PutUint32(head[32:], 5)

	return append(head, body.Bytes()...)
}

// writeDBF piše dBase III sa jednim tekstualnim poljem; vrednosti su već kodirane.
func writeDBF(field string, values [][]byte) []byte {
	const size = 50
	var b bytes.Buffer
	head := make([]byte, 32)
	head[0] = 0x03
	binary.LittleEndian.PutUint32(head[4:], uint32(len(values)))
	binary.LittleEndian.PutUint16(head[8:], 32+32+1)
	binary.LittleEndian.PutUint16(head[10:], 1+size)
	b.Write(head)
	desc := make([]byte, 32)
	copy(desc, field)
	desc[11] = 'C'
	desc[16] = size
	b.Write(desc)
	b.WriteByte(0x0D)
	for _, v := range values {
		b.WriteByte(' ')
		b.Write(append(v, bytes.Repeat([]byte(" "), size-len(v))...))
	}
	b.WriteByte(0x1A)

	return b.Bytes()
}

func zipFiles(t *testing.T, files map[string][]byte) []byte {
	t.Helper()
	var buf bytes.Buffer
	z := zip.NewWriter(&buf)
	for name, content := range files {
		w, err := z.Create(name)
		if err != nil {
			t.Fatal(err)
		}
		if _, err := w.Write(content); err != nil {
			t.Fatal(err)
		}
	}
	if err := z.Close(); err != nil {
		t.Fatal(err)
	}

	return buf.Bytes()
}

// Shapefile u Gaus-Krigeru, sa imenima u Windows-1250 bez .cpg: API ga preračuna u WGS84,
// rupu smesti u parcelu, pročita ime sa srpskim slovima, a prazan zapis preskoči.
func TestGaussKrugerShapefileIsTransformedToWGS84(t *testing.T) {
	client := tests.New(t)
	as := owner(client, "shp@example.com")

	forest := []shpRing{
		square(gkX, gkY, 200, 150, true),
		square(gkX+50, gkY+50, 50, 50, false),
	}
	name, err := charmap.Windows1250.NewEncoder().Bytes([]byte("Šuma Đurđevo"))
	if err != nil {
		t.Fatal(err)
	}
	file := zipFiles(t, map[string][]byte{
		"premer/parcele.shp": writeSHP([][]shpRing{forest, nil}),
		"premer/parcele.dbf": writeDBF("NAZIV", [][]byte{name, nil}),
		"premer/parcele.prj": []byte(mgiZone7),
	})

	preview := uploadParcels(as, "premer.zip", file).AssertOK().JSON[importPreview]()
	if len(preview.Data) != 1 || preview.SkippedCount != 1 {
		t.Fatalf("očekivana jedna granica i preskočen prazan zapis: %+v", preview)
	}
	got := preview.Data[0]
	if got.Name == nil || *got.Name != "Šuma Đurđevo" || got.Problem != nil {
		t.Errorf("ime iz .dbf u Windows-1250 i bez problema: %+v", got)
	}
	// 200 × 150 m bez rupe od 50 × 50 m je 2,75 ha.
	if math.Abs(got.AreaHa-2.75) > 0.02 {
		t.Errorf("površina je %v ha, očekivano oko 2,75 ha", got.AreaHa)
	}
	var g struct {
		Coordinates [][][][2]float64 `json:"coordinates"`
	}
	if err := json.Unmarshal(got.Geometry, &g); err != nil || len(g.Coordinates) != 1 || len(g.Coordinates[0]) != 2 {
		t.Fatalf("jedan poligon sa rupom: %s", got.Geometry)
	}
	// Ugao (gkX, gkY) je 19,84° E, 45,25° N; 0,00001° je oko 1 m. Najzapadnija tačka nije
	// taj ugao, jer mreža Gaus-Krigera nije poravnata sa meridijanima.
	nearest := math.Inf(1)
	for _, pt := range g.Coordinates[0][0] {
		nearest = min(nearest, math.Hypot(pt[0]-19.84, pt[1]-45.25))
	}
	if nearest > 0.00001 {
		t.Errorf("nijedan ugao granice nije na [19.84 45.25]; najbliži je %v° daleko: %v", nearest, g.Coordinates[0][0])
	}
}

// Shapefile u WGS84 sme bez .prj; u metrima bez .prj ili sa .prj koji PROJ ne razume se
// odbija sa razlogom, kao i zip bez shapefile-a i KML-a.
func TestShapefileCoordinateSystemProblems(t *testing.T) {
	client := tests.New(t)
	as := owner(client, "shp-prj@example.com")

	lonLat := zipFiles(t, map[string][]byte{
		"parcela.shp": writeSHP([][]shpRing{{square(19.84, 45.15, 0.002, 0.001, true)}}),
	})
	plain := uploadParcels(as, "parcela.zip", lonLat).AssertOK().JSON[importPreview]()
	if len(plain.Data) != 1 || plain.Data[0].Name != nil || plain.Data[0].AreaHa <= 0 {
		t.Errorf("shapefile u stepenima bez .prj i .dbf je granica bez imena: %+v", plain)
	}

	metres := [][]shpRing{{square(gkX, gkY, 200, 150, true)}}
	assertFileError(t, uploadParcels(as, "bez-prj.zip", zipFiles(t, map[string][]byte{"p.shp": writeSHP(metres)})), "nema .prj")
	assertFileError(t, uploadParcels(as, "los-prj.zip", zipFiles(t, map[string][]byte{
		"p.shp": writeSHP(metres), "p.prj": []byte(`PROJCS["Lokalni_sistem_geometra"]`),
	})), "Ne prepoznajemo koordinatni sistem")
	assertFileError(t, uploadParcels(as, "slike.zip", zipFiles(t, map[string][]byte{"foto.jpg": []byte("x")})),
		"nije KML, KMZ, GeoJSON ni zipovan shapefile")
}
