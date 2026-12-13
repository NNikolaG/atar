package cdse

import (
	"encoding/json"
	"fmt"
	"math"
	"strconv"
	"time"

	"app/observations"
)

// Evalscript-i su doslovno iz analysis/ (s2.py i s1.py, EVALSCRIPT_VERSION 1).
//
// Sentinel-2: NDVI i NBR, uz SCL klasu. Maskiraju se 0 bez podataka, 1 zasićeno, 8–10 oblaci
// i cirus, 11 sneg; senka oblaka (3) i tamna površina (2) ne, jer su zgarište i sveža seča
// često baš te klase.
const evalscriptS2 = `//VERSION=3
function setup() {
  return {
    input: [{bands: ["B04", "B08", "B8A", "B12", "SCL", "dataMask"]}],
    output: [
      {id: "index", bands: 2, sampleType: "FLOAT32"},
      {id: "scl", bands: 1, sampleType: "UINT8"},
      {id: "dataMask", bands: 1}
    ]
  };
}
const MASKED = [0, 1, 8, 9, 10, 11];
function evaluatePixel(s) {
  const valid = s.dataMask === 1 && !MASKED.includes(s.SCL);
  return {
    index: [(s.B08 - s.B04) / (s.B08 + s.B04), (s.B8A - s.B12) / (s.B8A + s.B12)],
    scl: [s.SCL],
    dataMask: [valid ? 1 : 0]
  };
}
`

// Sentinel-1: VV i VH u dB, gamma0 sa korekcijom terena.
const evalscriptS1 = `//VERSION=3
function setup() {
  return {
    input: [{bands: ["VV", "VH", "dataMask"]}],
    output: [
      {id: "db", bands: 2, sampleType: "FLOAT32"},
      {id: "dataMask", bands: 1}
    ]
  };
}
function db(x) { return 10 * Math.log(x) / Math.LN10; }
function evaluatePixel(s) {
  const valid = s.dataMask === 1 && s.VV > 0 && s.VH > 0;
  return {db: [db(s.VV), db(s.VH)], dataMask: [valid ? 1 : 0]};
}
`

// percentiles traže se za svaki indeks; histogram indeksa API odbija za celu godinu.
var percentiles = []int{2, 5, 10, 25, 50, 75, 90}

var orbits = map[string]string{observations.SensorS1Asc: "ASCENDING", observations.SensorS1Desc: "DESCENDING"}

func requestBody(sensor string, area observations.Area, from, to time.Time) (map[string]any, error) {
	data := []any{map[string]any{"type": "sentinel-2-l2a"}}
	evalscript := evalscriptS2
	calculations := map[string]any{
		"index": map[string]any{"statistics": map[string]any{"default": map[string]any{"percentiles": map[string]any{"k": percentiles}}}},
		"scl":   map[string]any{"histograms": map[string]any{"default": map[string]any{"bins": []int{0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12}}}},
	}
	if sensor != observations.SensorS2 {
		orbit, ok := orbits[sensor]
		if !ok {
			return nil, fmt.Errorf("cdse: nepoznat senzor %q", sensor)
		}
		data = []any{map[string]any{
			"type": "sentinel-1-grd",
			"dataFilter": map[string]any{
				"acquisitionMode": "IW", "polarization": "DV", "resolution": "HIGH", "orbitDirection": orbit,
			},
			"processing": map[string]any{"orthorectify": true, "backCoeff": "GAMMA0_TERRAIN", "demInstance": "COPERNICUS_30"},
		}}
		evalscript = evalscriptS1
		calculations = map[string]any{
			"db": map[string]any{"statistics": map[string]any{"default": map[string]any{"percentiles": map[string]any{"k": percentiles}}}},
		}
	}

	return map[string]any{
		"input": map[string]any{
			"bounds": map[string]any{
				"geometry":   area.GeoJSON,
				"properties": map[string]any{"crs": fmt.Sprintf("http://www.opengis.net/def/crs/EPSG/0/%d", area.EPSG)},
			},
			"data": data,
		},
		"aggregation": map[string]any{
			"timeRange": map[string]any{
				"from": from.Format("2006-01-02") + "T00:00:00Z",
				"to":   to.AddDate(0, 0, 1).Format("2006-01-02") + "T00:00:00Z",
			},
			"aggregationInterval": map[string]any{"of": "P1D"},
			"evalscript":          evalscript,
			"resx":                area.ResolutionM,
			"resy":                area.ResolutionM,
		},
		"calculations": calculations,
	}, nil
}

// number je statistika iz odgovora: broj, ili "NaN" kao tekst kad nema validnih piksela.
type number float64

func (n *number) UnmarshalJSON(b []byte) error {
	var s string
	if json.Unmarshal(b, &s) == nil {
		v, err := strconv.ParseFloat(s, 64)
		*n = number(v)
		if err != nil {
			*n = number(math.NaN())
		}
		return nil
	}
	var v float64
	err := json.Unmarshal(b, &v)
	*n = number(v)

	return err
}

type stats struct {
	Mean        number            `json:"mean"`
	StDev       number            `json:"stDev"`
	SampleCount int               `json:"sampleCount"`
	NoDataCount int               `json:"noDataCount"`
	Percentiles map[string]number `json:"percentiles"`
}

type band struct {
	Stats     stats `json:"stats"`
	Histogram struct {
		Bins []struct {
			LowEdge float64 `json:"lowEdge"`
			Count   int     `json:"count"`
		} `json:"bins"`
	} `json:"histogram"`
}

type response struct {
	Data []struct {
		Interval struct {
			From string `json:"from"`
		} `json:"interval"`
		Outputs map[string]struct {
			Bands map[string]band `json:"bands"`
		} `json:"outputs"`
		Error json.RawMessage `json:"error"`
	} `json:"data"`
}

var sclClasses = map[int]func(*observations.Sample) **float64{
	2: func(s *observations.Sample) **float64 { return &s.SclDark },
	3: func(s *observations.Sample) **float64 { return &s.SclShadow },
	4: func(s *observations.Sample) **float64 { return &s.SclVegetation },
	5: func(s *observations.Sample) **float64 { return &s.SclBare },
	6: func(s *observations.Sample) **float64 { return &s.SclWater },
}

// parse pretvara odgovor u merenja, kao parse u analysis/. Dani sa greškom se preskaču.
// sampleCount broji piksele okvira, a pikseli van poligona su u noDataCount, pa se udeo
// validnih računa prema broju piksela same parcele.
func parse(r response, sensor string, resolutionM, pixels int) []observations.Sample {
	output, indices := "index", [][2]string{{"ndvi", "B0"}, {"nbr", "B1"}}
	if sensor != observations.SensorS2 {
		output, indices = "db", [][2]string{{"vv", "B0"}, {"vh", "B1"}}
	}
	var out []observations.Sample
	for _, item := range r.Data {
		if len(item.Error) > 0 && string(item.Error) != "null" {
			continue
		}
		acquired, err := time.Parse("2006-01-02", item.Interval.From[:10])
		if err != nil {
			continue
		}
		bands := item.Outputs[output].Bands
		var scl map[int]int
		valid := bands["B0"].Stats.SampleCount - bands["B0"].Stats.NoDataCount
		if sensor == observations.SensorS2 {
			scl = map[int]int{}
			for _, b := range item.Outputs["scl"].Bands["B0"].Histogram.Bins {
				scl[int(b.LowEdge)] = b.Count
			}
		}
		for _, ib := range indices {
			st := bands[ib[1]].Stats
			if sensor != observations.SensorS2 {
				valid = st.SampleCount - st.NoDataCount
			}
			s := observations.Sample{
				Sensor: sensor, Acquired: acquired, Index: ib[0],
				Mean: value(st.Mean), Std: value(st.StDev),
				Pixels: pixels, ValidFraction: min(1, float64(valid)/float64(pixels)), ResolutionM: resolutionM,
			}
			for _, k := range percentiles {
				n, ok := st.Percentiles[fmt.Sprintf("%d.0", k)]
				if !ok {
					continue // stariji odgovori nemaju p2 i p5
				}
				v := value(n)
				switch k {
				case 2:
					s.P2 = v
				case 5:
					s.P5 = v
				case 10:
					s.P10 = v
				case 25:
					s.P25 = v
				case 50:
					s.P50 = v
				case 75:
					s.P75 = v
				case 90:
					s.P90 = v
				}
			}
			if scl != nil && valid > 0 {
				for class, field := range sclClasses {
					f := float64(scl[class]) / float64(valid)
					*field(&s) = &f
				}
			}
			out = append(out, s)
		}
	}

	return out
}

// value: NaN i nedostajuća vrednost su nil (u bazi null).
func value(n number) *float64 {
	v := float64(n)
	if math.IsNaN(v) {
		return nil
	}

	return &v
}
