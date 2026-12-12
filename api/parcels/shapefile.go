package parcels

import (
	"archive/zip"
	"bytes"
	"encoding/binary"
	"io"
	"math"
	"path"
	"strings"
	"unicode/utf8"

	"golang.org/x/text/encoding/charmap"

	"app/platform/geo"
)

const (
	msgNoPRJ   = "Shapefile nema .prj datoteku, pa ne znamo njegov koordinatni sistem. Dodaj .prj u zip ili ga izvezi u WGS84 (EPSG:4326)."
	msgTooBig  = "Raspakovana datoteka je veća od 50 MB."
	shpPolygon = 5
	shpPolyZ   = 15
	shpPolyM   = 25
)

// readShapefiles čita svaki .shp iz zipa, sa .dbf (imena), .prj (koordinatni sistem) i
// .cpg (kodna strana imena) istog imena. Zapis sa poligonom je jedna granica; ostali
// (tačke, linije, prazni) se preskaču.
func readShapefiles(z *zip.Reader) ([]found, int, error) {
	layers := map[string]map[string]*zip.File{}
	var order []string
	for _, f := range z.File {
		ext := strings.ToLower(path.Ext(f.Name))
		base := strings.ToLower(strings.TrimSuffix(f.Name, path.Ext(f.Name)))
		if layers[base] == nil {
			layers[base] = map[string]*zip.File{}
			order = append(order, base)
		}
		layers[base][ext] = f
	}

	var (
		items   []found
		skipped int
		sawShp  bool
	)
	for _, base := range order {
		files := layers[base]
		if files[".shp"] == nil {
			continue
		}
		sawShp = true
		shp, err := unzipped(files[".shp"])
		if err != nil {
			return nil, 0, err
		}
		records, err := parseSHP(shp)
		if err != nil {
			return nil, 0, err
		}

		var names []string
		if files[".dbf"] != nil {
			dbf, err := unzipped(files[".dbf"])
			if err != nil {
				return nil, 0, err
			}
			cpg := ""
			if files[".cpg"] != nil {
				b, err := unzipped(files[".cpg"])
				if err != nil {
					return nil, 0, err
				}
				cpg = string(b)
			}
			if names, err = parseDBF(dbf, cpg); err != nil {
				return nil, 0, err
			}
		}

		crs := ""
		if files[".prj"] != nil {
			b, err := unzipped(files[".prj"])
			if err != nil {
				return nil, 0, err
			}
			crs = strings.TrimSpace(string(bytes.TrimPrefix(b, []byte("\xef\xbb\xbf"))))
		}

		for i, polygons := range records {
			if len(polygons) == 0 {
				skipped++
				continue
			}
			if crs == "" && !inLonLatRange(polygons) {
				return nil, 0, fieldError("file", msgNoPRJ)
			}
			name := ""
			if i < len(names) {
				name = names[i]
			}
			items = append(items, found{name: name, polygons: polygons, crs: crs})
		}
	}

	if !sawShp {
		return nil, 0, fieldError("file", msgUnknownFormat)
	}

	return items, skipped, nil
}

func unzipped(f *zip.File) ([]byte, error) {
	r, err := f.Open()
	if err != nil {
		return nil, fieldError("file", msgBroken)
	}
	defer r.Close()
	b, err := io.ReadAll(io.LimitReader(r, maxUnzippedBytes+1))
	if err != nil {
		return nil, fieldError("file", msgBroken)
	}
	if len(b) > maxUnzippedBytes {
		return nil, fieldError("file", msgTooBig)
	}

	return b, nil
}

// parseSHP vraća poligone svakog zapisa, redom; zapis koji nije poligon je nil. Format:
// ESRI Shapefile Technical Description (1998).
func parseSHP(b []byte) ([][]geo.Polygon, error) {
	broken := fieldError("file", msgBroken)
	if len(b) < 100 || binary.BigEndian.Uint32(b[0:4]) != 9994 {
		return nil, broken
	}

	var records [][]geo.Polygon
	for off := 100; off+8 <= len(b); {
		size := int(binary.BigEndian.Uint32(b[off+4:off+8])) * 2
		off += 8
		if size < 4 || off+size > len(b) {
			return nil, broken
		}
		rec := b[off : off+size]
		off += size

		switch binary.LittleEndian.Uint32(rec[0:4]) {
		case shpPolygon, shpPolyZ, shpPolyM:
			rings, err := shpRings(rec)
			if err != nil {
				return nil, err
			}
			// Svaki prsten je zaseban deo: spoljne prstenove od rupa razdvaja baza
			// (ST_MakeValid u parcels_clean_geometry), po pravilu par-nepar, pa ne zavisi od
			// smera prstena, koji mnogi programi ne poštuju.
			polygons := make([]geo.Polygon, 0, len(rings))
			for _, r := range rings {
				polygons = append(polygons, geo.Polygon{r})
			}
			records = append(records, polygons)
		default:
			records = append(records, nil)
		}
	}

	return records, nil
}

// shpRings čita delove (prstenove) jednog poligona; Z i M vrednosti posle tačaka se ne čitaju.
func shpRings(rec []byte) ([]geo.Ring, error) {
	broken := fieldError("file", msgBroken)
	if len(rec) < 44 {
		return nil, broken
	}
	numParts := int(binary.LittleEndian.Uint32(rec[36:40]))
	numPoints := int(binary.LittleEndian.Uint32(rec[40:44]))
	pointsAt := 44 + 4*numParts
	if numParts < 0 || numPoints < 0 || numParts > len(rec) || numPoints > len(rec) || pointsAt+16*numPoints > len(rec) {
		return nil, broken
	}

	var rings []geo.Ring
	for p := range numParts {
		start := int(binary.LittleEndian.Uint32(rec[44+4*p:]))
		end := numPoints
		if p+1 < numParts {
			end = int(binary.LittleEndian.Uint32(rec[44+4*(p+1):]))
		}
		if start < 0 || end > numPoints || start > end {
			return nil, broken
		}
		ring := make(geo.Ring, 0, end-start+1)
		for i := start; i < end; i++ {
			at := pointsAt + 16*i
			ring = append(ring, geo.Point{
				math.Float64frombits(binary.LittleEndian.Uint64(rec[at:])),
				math.Float64frombits(binary.LittleEndian.Uint64(rec[at+8:])),
			})
		}
		if ring = closeRing(ring); ring != nil {
			rings = append(rings, ring)
		}
	}

	return rings, nil
}

func inLonLatRange(polygons []geo.Polygon) bool {
	for _, p := range polygons {
		for _, r := range p {
			for _, pt := range r {
				if math.IsNaN(pt[0]) || math.IsNaN(pt[1]) || math.Abs(pt[0]) > 180 || math.Abs(pt[1]) > 90 {
					return false
				}
			}
		}
	}

	return true
}

// parseDBF vraća ime svakog zapisa iz polja name ili naziv (dBase III). Kodnu stranu daje
// .cpg ili oznaka jezika u zaglavlju; bez njih je UTF-8, a tekst koji nije UTF-8 je
// Windows-1250, uobičajen za srpsku latinicu.
func parseDBF(b []byte, cpg string) ([]string, error) {
	broken := fieldError("file", msgBroken)
	if len(b) < 33 {
		return nil, broken
	}
	count := int(binary.LittleEndian.Uint32(b[4:8]))
	headerLen := int(binary.LittleEndian.Uint16(b[8:10]))
	recordLen := int(binary.LittleEndian.Uint16(b[10:12]))
	if headerLen > len(b) || recordLen == 0 {
		return nil, broken
	}

	fields := map[string][2]int{}
	at := 1 // prvi bajt zapisa je oznaka brisanja
	for pos := 32; pos+32 <= headerLen && b[pos] != 0x0D; pos += 32 {
		name := strings.ToLower(string(bytes.TrimRight(b[pos:pos+11], "\x00 ")))
		size := int(b[pos+16])
		fields[name] = [2]int{at, size}
		at += size
	}
	field, ok := fields["name"]
	if !ok {
		if field, ok = fields["naziv"]; !ok {
			return nil, nil
		}
	}

	decode := dbfDecoder(cpg, b[29])
	names := make([]string, 0, count)
	for i := range count {
		start := headerLen + i*recordLen + field[0]
		end := start + field[1]
		if end > len(b) {
			break
		}
		names = append(names, cleanName(decode(bytes.TrimRight(b[start:end], "\x00 "))))
	}

	return names, nil
}

func dbfDecoder(cpg string, languageDriver byte) func([]byte) string {
	cpg = strings.ToLower(cpg)
	var cm *charmap.Charmap
	switch {
	case strings.Contains(cpg, "utf"):
		return func(b []byte) string { return strings.ToValidUTF8(string(b), "") }
	case strings.Contains(cpg, "1251") || languageDriver == 0xC9:
		cm = charmap.Windows1251
	case strings.Contains(cpg, "1250") || languageDriver == 0xC8:
		cm = charmap.Windows1250
	}

	return func(b []byte) string {
		m := cm
		if m == nil {
			if utf8.Valid(b) {
				return string(b)
			}
			m = charmap.Windows1250
		}
		s, err := m.NewDecoder().Bytes(b)
		if err != nil {
			return ""
		}
		return string(s)
	}
}
