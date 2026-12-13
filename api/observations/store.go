package observations

import (
	"context"
	"strings"

	"go.laravel.com/date"
	"go.laravel.com/db"
)

const columns = "sensor, acquired, index, mean, std, p2, p5, p10, p25, p50, p75, p90, pixels, valid_fraction, resolution_m, " +
	"scl_dark, scl_shadow, scl_vegetation, scl_bare, scl_water"

// batch: 500 redova × 21 kolona ostaje daleko ispod granice od 65.535 parametara po upitu.
const batch = 500

// Save upisuje merenja parcele. Isto merenje (parcela, senzor, indeks, dan) se prepisuje:
// provajder ume da ponovo obradi scenu, a važi poslednja obrada.
func Save(ctx context.Context, parcelID int64, samples []Sample) error {
	return db.Transaction(ctx, func(ctx context.Context) error {
		for start := 0; start < len(samples); start += batch {
			part := samples[start:min(start+batch, len(samples))]
			rows := make([]string, len(part))
			args := make([]any, 0, len(part)*21)
			for i, s := range part {
				rows[i] = "(" + strings.TrimSuffix(strings.Repeat("?, ", 21), ", ") + ")"
				args = append(args, parcelID, s.Sensor, s.Acquired.Format("2006-01-02"), s.Index, s.Mean, s.Std,
					s.P2, s.P5, s.P10, s.P25, s.P50, s.P75, s.P90, s.Pixels, min(s.ValidFraction, 1), s.ResolutionM,
					s.SclDark, s.SclShadow, s.SclVegetation, s.SclBare, s.SclWater)
			}
			_, err := db.Exec(ctx, "insert into observations (parcel_id, "+columns+") values "+strings.Join(rows, ", ")+`
				on conflict (parcel_id, sensor, index, acquired) do update set
				mean = excluded.mean, std = excluded.std, p2 = excluded.p2, p5 = excluded.p5, p10 = excluded.p10,
				p25 = excluded.p25, p50 = excluded.p50, p75 = excluded.p75, p90 = excluded.p90,
				pixels = excluded.pixels, valid_fraction = excluded.valid_fraction, resolution_m = excluded.resolution_m,
				scl_dark = excluded.scl_dark, scl_shadow = excluded.scl_shadow, scl_vegetation = excluded.scl_vegetation,
				scl_bare = excluded.scl_bare, scl_water = excluded.scl_water`, args...)
			if err != nil {
				return err
			}
		}

		return nil
	})
}

// Of su sva merenja parcele, hronološki.
func Of(ctx context.Context, parcelID int64) ([]Sample, error) {
	return db.Select[Sample](ctx, "select "+columns+" from observations where parcel_id = ? order by acquired, sensor, index", parcelID)
}

// CreateNextPartitions pravi particiju za sledeću godinu, pre nego što stigne prvo merenje.
func CreateNextPartitions(ctx context.Context) error {
	next := date.Now(ctx).Year() + 1
	_, err := db.Exec(ctx, "select observations_create_partitions(?, ?)", next, next)

	return err
}
