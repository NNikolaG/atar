// Package geo je GeoJSON tip za geometriju parcela (RFC 7946, WGS84).
//
// Napolje (API) izlazi kao GeoJSON. U bazu ide kao EWKT (SRID=4326;MULTIPOLYGON(...)),
// koji PostGIS prima za kolonu geometry(MultiPolygon, 4326) bez ST_ funkcija. Iz baze
// čita i hex EWKB (ono što PostgreSQL vraća za geometry kolonu) i GeoJSON tekst
// (izlaz ST_AsGeoJSON iz SQL funkcija).
package geo

import (
	"database/sql/driver"
	"encoding/binary"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"math"
	"strconv"
	"strings"
)

// SRID je WGS84, jedini koordinatni sistem u bazi i API-ju.
const SRID = 4326

// Point je [geografska dužina, geografska širina].
type Point [2]float64

// Ring je zatvoren niz tačaka: prva i poslednja su iste.
type Ring []Point

// Polygon je spoljni prsten i, po potrebi, rupe.
type Polygon []Ring

// MultiPolygon je geometrija parcele. Jedan poligon je MultiPolygon sa jednim članom.
type MultiPolygon []Polygon

type geoJSON struct {
	Type        string          `json:"type"`
	Coordinates json.RawMessage `json:"coordinates"`
}

// MarshalJSON vraća GeoJSON MultiPolygon.
func (m MultiPolygon) MarshalJSON() ([]byte, error) {
	coords, err := json.Marshal([]Polygon(m))
	if err != nil {
		return nil, err
	}

	return json.Marshal(geoJSON{Type: "MultiPolygon", Coordinates: coords})
}

// UnmarshalJSON prima GeoJSON Polygon ili MultiPolygon i proverava ga.
func (m *MultiPolygon) UnmarshalJSON(data []byte) error {
	var g geoJSON
	if err := json.Unmarshal(data, &g); err != nil {
		return err
	}

	var out MultiPolygon
	switch g.Type {
	case "MultiPolygon":
		// []Polygon, ne MultiPolygon: inače bi se ova metoda pozvala nad koordinatama.
		var ps []Polygon
		if err := json.Unmarshal(g.Coordinates, &ps); err != nil {
			return fmt.Errorf("geo: koordinate: %w", err)
		}
		out = MultiPolygon(ps)
	case "Polygon":
		var p Polygon
		if err := json.Unmarshal(g.Coordinates, &p); err != nil {
			return fmt.Errorf("geo: koordinate: %w", err)
		}
		out = MultiPolygon{p}
	default:
		return fmt.Errorf("geo: očekivan Polygon ili MultiPolygon, a stigao je %q", g.Type)
	}

	if err := out.Validate(); err != nil {
		return err
	}
	*m = out

	return nil
}

// Validate proverava oblik: koordinate u WGS84 opsegu, zatvoreni prstenovi od bar
// četiri tačke. Samopresecanje i slično popravlja baza (ST_MakeValid) pri upisu.
func (m MultiPolygon) Validate() error {
	if len(m) == 0 {
		return errors.New("geo: geometrija je prazna")
	}
	for _, p := range m {
		if len(p) == 0 {
			return errors.New("geo: poligon nema prsten")
		}
		for _, r := range p {
			if len(r) < 4 {
				return errors.New("geo: prsten mora imati bar četiri tačke")
			}
			if r[0] != r[len(r)-1] {
				return errors.New("geo: prsten nije zatvoren")
			}
			for _, pt := range r {
				lon, lat := pt[0], pt[1]
				if math.IsNaN(lon) || math.IsNaN(lat) || lon < -180 || lon > 180 || lat < -90 || lat > 90 {
					return fmt.Errorf("geo: tačka [%v, %v] nije u WGS84 opsegu", lon, lat)
				}
			}
		}
	}

	return nil
}

// Input je GeoJSON geometrija iz tela zahteva. Validacija okvira veže objekte u strukture,
// pa granica stiže ovako, a MultiPolygon je pravi oblik.
type Input struct {
	Type        string `json:"type"`
	Coordinates any    `json:"coordinates"`
}

// MultiPolygon proverava i pretvara ulaz; Polygon postaje MultiPolygon sa jednim članom.
func (in Input) MultiPolygon() (MultiPolygon, error) {
	raw, err := json.Marshal(in)
	if err != nil {
		return nil, err
	}
	var m MultiPolygon
	if err := m.UnmarshalJSON(raw); err != nil {
		return nil, err
	}

	return m, nil
}

// NumPoints je broj tačaka u svim prstenovima, kao ST_NPoints.
func (m MultiPolygon) NumPoints() int {
	n := 0
	for _, p := range m {
		for _, r := range p {
			n += len(r)
		}
	}

	return n
}

// Bounds je pravougaonik oko geometrije: najmanja i najveća dužina i širina.
func (m MultiPolygon) Bounds() (lo, hi Point) {
	lo, hi = Point{math.Inf(1), math.Inf(1)}, Point{math.Inf(-1), math.Inf(-1)}
	for _, p := range m {
		for _, r := range p {
			for _, pt := range r {
				lo = Point{min(lo[0], pt[0]), min(lo[1], pt[1])}
				hi = Point{max(hi[0], pt[0]), max(hi[1], pt[1])}
			}
		}
	}

	return lo, hi
}

// HasArea kaže da li bar jedan spoljni prsten ima površinu. Prsten čije su sve tačke na
// jednoj liniji nema je, i od njega ST_MakeValid ne ostavlja poligon. Računa se u odnosu na
// prvu tačku, da zaokruživanje velikih koordinata ne napravi površinu od linije; prag je
// oko 0,0001 m².
func (m MultiPolygon) HasArea() bool {
	const minTwiceArea = 1e-14 // u kvadratnim stepenima
	for _, p := range m {
		r := p[0]
		o := r[0]
		var twice float64
		for i := range len(r) - 1 {
			a, b := r[i], r[i+1]
			twice += (a[0]-o[0])*(b[1]-o[1]) - (b[0]-o[0])*(a[1]-o[1])
		}
		if math.Abs(twice) > minTwiceArea {
			return true
		}
	}

	return false
}

// Value upisuje EWKT, koji PostGIS čita direktno u geometry kolonu.
func (m MultiPolygon) Value() (driver.Value, error) {
	if err := m.Validate(); err != nil {
		return nil, err
	}

	return "SRID=" + strconv.Itoa(SRID) + ";" + m.WKT(), nil
}

// WKT je geometrija kao WKT, bez SRID-a i bez provere WGS84 opsega, za koordinate u
// drugom sistemu koje baza tek preračunava (npr. shapefile u metrima).
func (m MultiPolygon) WKT() string {
	var b strings.Builder
	b.WriteString("MULTIPOLYGON(")
	for i, p := range m {
		if i > 0 {
			b.WriteByte(',')
		}
		b.WriteByte('(')
		for j, r := range p {
			if j > 0 {
				b.WriteByte(',')
			}
			b.WriteByte('(')
			for k, pt := range r {
				if k > 0 {
					b.WriteByte(',')
				}
				b.WriteString(strconv.FormatFloat(pt[0], 'f', -1, 64))
				b.WriteByte(' ')
				b.WriteString(strconv.FormatFloat(pt[1], 'f', -1, 64))
			}
			b.WriteByte(')')
		}
		b.WriteByte(')')
	}
	b.WriteByte(')')

	return b.String()
}

// Scan čita hex EWKB (geometry kolona) ili GeoJSON (ST_AsGeoJSON).
func (m *MultiPolygon) Scan(src any) error {
	var s string
	switch v := src.(type) {
	case string:
		s = v
	case []byte:
		s = string(v)
	case nil:
		return errors.New("geo: NULL geometrija; za kolonu koja može biti NULL koristi *geo.MultiPolygon")
	default:
		return fmt.Errorf("geo: ne znam da pročitam %T", src)
	}

	s = strings.TrimSpace(s)
	if strings.HasPrefix(s, "{") {
		return m.UnmarshalJSON([]byte(s))
	}

	raw, err := hex.DecodeString(s)
	if err != nil {
		return fmt.Errorf("geo: ni GeoJSON ni hex EWKB: %w", err)
	}
	out, err := parseEWKB(raw)
	if err != nil {
		return err
	}
	*m = out

	return nil
}

// Location je tačka na mapi kao GeoJSON Point, npr. sredina parcele. Samo se čita iz baze.
type Location Point

// MarshalJSON vraća GeoJSON Point.
func (l Location) MarshalJSON() ([]byte, error) {
	coords, err := json.Marshal([2]float64(l))
	if err != nil {
		return nil, err
	}

	return json.Marshal(geoJSON{Type: "Point", Coordinates: coords})
}

// Scan čita hex EWKB tačke (geometry(Point, 4326) kolona).
func (l *Location) Scan(src any) error {
	var s string
	switch v := src.(type) {
	case string:
		s = v
	case []byte:
		s = string(v)
	default:
		return fmt.Errorf("geo: ne znam da pročitam tačku iz %T", src)
	}
	raw, err := hex.DecodeString(strings.TrimSpace(s))
	if err != nil {
		return fmt.Errorf("geo: tačka nije hex EWKB: %w", err)
	}

	r := &wkbReader{b: raw}
	t, err := r.header()
	if err != nil {
		return err
	}
	if t != wkbPoint {
		return fmt.Errorf("geo: očekivana tačka, a u bazi je tip %d", t)
	}
	x, err := r.float64()
	if err != nil {
		return err
	}
	y, err := r.float64()
	if err != nil {
		return err
	}
	*l = Location{x, y}

	return nil
}

const (
	wkbPoint        = 1
	wkbPolygon      = 3
	wkbMultiPolygon = 6
	ewkbZ           = 0x80000000
	ewkbM           = 0x40000000
	ewkbSRID        = 0x20000000
)

type wkbReader struct {
	b   []byte
	ord binary.ByteOrder
}

func (r *wkbReader) take(n int) ([]byte, error) {
	if len(r.b) < n {
		return nil, errors.New("geo: EWKB je kraći nego što treba")
	}
	out := r.b[:n]
	r.b = r.b[n:]

	return out, nil
}

func (r *wkbReader) uint32() (uint32, error) {
	b, err := r.take(4)
	if err != nil {
		return 0, err
	}

	return r.ord.Uint32(b), nil
}

func (r *wkbReader) float64() (float64, error) {
	b, err := r.take(8)
	if err != nil {
		return 0, err
	}

	return math.Float64frombits(r.ord.Uint64(b)), nil
}

// header čita red bajtova i tip, preskače SRID i vraća osnovni tip geometrije.
func (r *wkbReader) header() (uint32, error) {
	order, err := r.take(1)
	if err != nil {
		return 0, err
	}
	switch order[0] {
	case 0:
		r.ord = binary.BigEndian
	case 1:
		r.ord = binary.LittleEndian
	default:
		return 0, errors.New("geo: nepoznat red bajtova u EWKB")
	}

	t, err := r.uint32()
	if err != nil {
		return 0, err
	}
	if t&(ewkbZ|ewkbM) != 0 {
		return 0, errors.New("geo: očekivana 2D geometrija")
	}
	if t&ewkbSRID != 0 {
		srid, err := r.uint32()
		if err != nil {
			return 0, err
		}
		if srid != SRID {
			return 0, fmt.Errorf("geo: SRID je %d, očekivan %d", srid, SRID)
		}
	}

	return t &^ ewkbSRID, nil
}

func (r *wkbReader) polygon() (Polygon, error) {
	nRings, err := r.uint32()
	if err != nil {
		return nil, err
	}
	p := make(Polygon, 0, nRings)
	for range nRings {
		nPoints, err := r.uint32()
		if err != nil {
			return nil, err
		}
		ring := make(Ring, 0, nPoints)
		for range nPoints {
			x, err := r.float64()
			if err != nil {
				return nil, err
			}
			y, err := r.float64()
			if err != nil {
				return nil, err
			}
			ring = append(ring, Point{x, y})
		}
		p = append(p, ring)
	}

	return p, nil
}

func parseEWKB(b []byte) (MultiPolygon, error) {
	r := &wkbReader{b: b}
	t, err := r.header()
	if err != nil {
		return nil, err
	}

	switch t {
	case wkbPolygon:
		p, err := r.polygon()
		if err != nil {
			return nil, err
		}
		return MultiPolygon{p}, nil
	case wkbMultiPolygon:
		n, err := r.uint32()
		if err != nil {
			return nil, err
		}
		m := make(MultiPolygon, 0, n)
		for range n {
			// Svaki član ima svoje zaglavlje (red bajtova i tip).
			pt, err := r.header()
			if err != nil {
				return nil, err
			}
			if pt != wkbPolygon {
				return nil, fmt.Errorf("geo: član MultiPolygon-a je tip %d", pt)
			}
			p, err := r.polygon()
			if err != nil {
				return nil, err
			}
			m = append(m, p)
		}
		return m, nil
	default:
		return nil, fmt.Errorf("geo: očekivan Polygon ili MultiPolygon, a u bazi je tip %d", t)
	}
}
