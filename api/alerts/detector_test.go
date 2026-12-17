package alerts

import (
	"compress/gzip"
	"encoding/csv"
	"encoding/json"
	"io"
	"math"
	"os"
	"path/filepath"
	"slices"
	"strconv"
	"testing"
	"time"

	"app/observations"
)

// Go detektor mora da da ista upozorenja kao detektor iz analysis/ (faza 0) na istim
// merenjima. U testdata je osam tipičnih slučajeva: požar, zimska seča koju radar vidi a
// optika potvrdi, tri promene sa novom osnovicom, dve seče u razmaku od godinu dana, optika i
// radar odvojeno, seča na 30% parcele, mirna šuma i promašena seča.
//
// Svi slučajevi iz faze 0 (posle izmene detektora u analysis/): izvezi merenja i očekivana
// upozorenja istim oblikom (samples.csv, expected.json) i pokreni test sa
// DETECTOR_PARITY_DIR=<folder>.
func TestDetectorMatchesAnalysis(t *testing.T) {
	samplesFile, expectedFile := filepath.Join("testdata", "detector-samples.csv.gz"), filepath.Join("testdata", "detector-expected.json")
	if dir := os.Getenv("DETECTOR_PARITY_DIR"); dir != "" {
		samplesFile, expectedFile = filepath.Join(dir, "samples.csv"), filepath.Join(dir, "expected.json")
	}
	byCase := readSamples(t, samplesFile)
	var expected map[string][]struct {
		FirstSeen string             `json:"first_seen"`
		Confirmed string             `json:"confirmed"`
		Sensors   []string           `json:"sensors"`
		Drops     map[string]float64 `json:"drops"`
	}
	raw, err := os.ReadFile(expectedFile)
	if err != nil {
		t.Fatal(err)
	}
	if err := json.Unmarshal(raw, &expected); err != nil {
		t.Fatal(err)
	}
	if len(expected) != len(byCase) {
		t.Fatalf("%d slučajeva u očekivanom, %d u merenjima", len(expected), len(byCase))
	}

	for id, want := range expected {
		got, _ := DetectParcel(byCase[id], Optical, Radar, &Partial)
		if len(got) != len(want) {
			t.Errorf("%s: %d upozorenja, očekivano %d: %+v", id, len(got), len(want), got)
			continue
		}
		for i, w := range want {
			g := got[i]
			if g.FirstSeen.Format(time.DateOnly) != w.FirstSeen || g.Confirmed.Format(time.DateOnly) != w.Confirmed || !slices.Equal(g.Sensors, w.Sensors) {
				t.Errorf("%s #%d: %s–%s %v, očekivano %s–%s %v", id, i, g.FirstSeen.Format(time.DateOnly), g.Confirmed.Format(time.DateOnly), g.Sensors, w.FirstSeen, w.Confirmed, w.Sensors)
			}
			if len(g.Drops) != len(w.Drops) {
				t.Errorf("%s #%d: padovi %v, očekivano %v", id, i, g.Drops, w.Drops)
			}
			for index, drop := range w.Drops {
				if math.Abs(g.Drops[index]-drop) > 1e-9 {
					t.Errorf("%s #%d: pad %s je %v, očekivano %v", id, i, index, g.Drops[index], drop)
				}
			}
		}
	}
}

// readSamples čita merenja u obliku iz analysis/ (case_id, sensor, acquired, index, p5, p10, p50,
// valid_fraction, scl_shadow; kolone po imenu), po slučaju.
func readSamples(t *testing.T, path string) map[string][]observations.Sample {
	t.Helper()
	f, err := os.Open(path)
	if err != nil {
		t.Fatal(err)
	}
	defer f.Close()
	var r io.Reader = f
	if filepath.Ext(path) == ".gz" {
		if r, err = gzip.NewReader(f); err != nil {
			t.Fatal(err)
		}
	}
	rows, err := csv.NewReader(r).ReadAll()
	if err != nil {
		t.Fatal(err)
	}
	col := map[string]int{}
	for i, name := range rows[0] {
		col[name] = i
	}
	optional := func(row []string, name string) *float64 {
		if row[col[name]] == "" {
			return nil
		}
		v, err := strconv.ParseFloat(row[col[name]], 64)
		if err != nil {
			t.Fatal(err)
		}

		return &v
	}
	out := map[string][]observations.Sample{}
	for _, row := range rows[1:] {
		acquired, err := time.Parse(time.DateOnly, row[col["acquired"]])
		if err != nil {
			t.Fatal(err)
		}
		valid := optional(row, "valid_fraction")
		if valid == nil {
			valid = new(float64)
		}
		id := row[col["case_id"]]
		out[id] = append(out[id], observations.Sample{
			Sensor: row[col["sensor"]], Acquired: acquired, Index: row[col["index"]],
			P5: optional(row, "p5"), P10: optional(row, "p10"), P50: optional(row, "p50"),
			ValidFraction: *valid, SclShadow: optional(row, "scl_shadow"),
		})
	}

	return out
}
