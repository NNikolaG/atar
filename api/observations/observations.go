// Package observations su merenja satelitskih indeksa po parceli i snimku.
package observations

import (
	"math"
	"time"
)

// Senzori: Sentinel-2 i Sentinel-1 po prolazu, jer uzlazni i silazni prolaz gledaju teren
// pod različitim uglom i imaju svaki svoju osnovicu.
const (
	SensorS2     = "s2"
	SensorS1Asc  = "s1-asc"
	SensorS1Desc = "s1-desc"
)

// Sample je jedno merenje indeksa nad parcelom na jednom snimku, isti oblik kao `Sample`
// u analysis/ (faza 0). Statistika je nil kad snimak nema nijedan validan piksel.
type Sample struct {
	Sensor        string
	Acquired      time.Time // dan snimka (ponoć UTC); Statistical API daje dan, ne tačno vreme
	Index         string    // ndvi, nbr, vv, vh
	Mean          *float64
	Std           *float64
	P2            *float64
	P5            *float64
	P10           *float64
	P25           *float64
	P50           *float64
	P75           *float64
	P90           *float64
	Pixels        int
	ValidFraction float64 // udeo piksela sa podacima, bez oblaka i snega
	ResolutionM   int
	// Sentinel-2 SCL klase među validnim pikselima (udeo); nil za radar.
	SclDark       *float64
	SclShadow     *float64
	SclVegetation *float64
	SclBare       *float64
	SclWater      *float64
}

// Statistic vraća izabranu statistiku (mean, p2 ... p90), ili NaN kad je nema.
func (s Sample) Statistic(name string) float64 {
	v := map[string]*float64{
		"mean": s.Mean, "p2": s.P2, "p5": s.P5, "p10": s.P10, "p25": s.P25,
		"p50": s.P50, "p75": s.P75, "p90": s.P90,
	}[name]
	if v == nil {
		return math.NaN()
	}

	return *v
}
