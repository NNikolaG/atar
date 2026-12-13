package cdse

import (
	"encoding/csv"
	"encoding/json"
	"math"
	"os"
	"strconv"
	"testing"
)

// Pravi odgovori Statistical API-ja (Gabrovnica, jul–avgust 2026, iz keša analysis/) moraju da
// daju ista merenja kao parse u analysis/ (data/samples/s2.csv i s1.csv).
func TestResponsesAreReadLikeInAnalysis(t *testing.T) {
	rows := readCSV(t, "testdata/statistics-expected.csv")
	for _, sensor := range []string{"s2", "s1-desc"} {
		raw, err := os.ReadFile("testdata/statistics-" + sensor + ".json")
		if err != nil {
			t.Fatal(err)
		}
		var r response
		if err := json.Unmarshal(raw, &r); err != nil {
			t.Fatal(err)
		}
		var want []map[string]string
		for _, row := range rows {
			if row["sensor"] == sensor {
				want = append(want, row)
			}
		}
		pixels, _ := strconv.Atoi(want[0]["pixels"])
		res, _ := strconv.Atoi(want[0]["resolution_m"])
		got := parse(r, sensor, res, pixels)
		if len(got) != len(want) {
			t.Fatalf("%s: %d merenja, očekivano %d", sensor, len(got), len(want))
		}
		for i, w := range want {
			g := got[i]
			if g.Acquired.Format("2006-01-02") != w["acquired"] || g.Index != w["index"] {
				t.Fatalf("%s #%d: %s %s, očekivano %s %s", sensor, i, g.Acquired.Format("2006-01-02"), g.Index, w["acquired"], w["index"])
			}
			fields := map[string]*float64{
				"mean": g.Mean, "std": g.Std, "p2": g.P2, "p5": g.P5, "p10": g.P10, "p25": g.P25, "p50": g.P50,
				"p75": g.P75, "p90": g.P90, "valid_fraction": &g.ValidFraction, "scl_dark": g.SclDark,
				"scl_shadow": g.SclShadow, "scl_vegetation": g.SclVegetation, "scl_bare": g.SclBare, "scl_water": g.SclWater,
			}
			for name, v := range fields {
				if !same(v, w[name]) {
					t.Errorf("%s %s %s: %s je %v, očekivano %q", sensor, w["acquired"], w["index"], name, deref(v), w[name])
				}
			}
		}
	}
}

func same(v *float64, want string) bool {
	if want == "" {
		return v == nil
	}
	w, err := strconv.ParseFloat(want, 64)
	if err != nil || v == nil {
		return false
	}

	return math.Abs(*v-w) <= 1e-9*max(1, math.Abs(w))
}

func deref(v *float64) any {
	if v == nil {
		return nil
	}

	return *v
}

func readCSV(t *testing.T, path string) []map[string]string {
	t.Helper()
	f, err := os.Open(path)
	if err != nil {
		t.Fatal(err)
	}
	defer f.Close()
	all, err := csv.NewReader(f).ReadAll()
	if err != nil {
		t.Fatal(err)
	}
	var out []map[string]string
	for _, row := range all[1:] {
		m := map[string]string{}
		for i, name := range all[0] {
			m[name] = row[i]
		}
		out = append(out, m)
	}

	return out
}
