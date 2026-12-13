package alerts

import (
	"context"
	"fmt"
	"time"

	"go.laravel.com/db"
	"go.laravel.com/mail"
	"go.laravel.com/model"

	"app/models"
	"app/observations"
)

// smallChangeHa: seča ispod 0,3 ha je u fazi 0 imala najslabiji signal, pa je upozorenje na
// tako maloj parceli samo „moguća promena” (analysis/RESULTS.md, Preporuka).
const smallChangeHa = 0.3

// Evaluate pokreće detektor nad svim merenjima parcele i upisuje promene kao upozorenja.
// Promena koja je potvrđena pre nego što je parcela dodata ne postaje upozorenje: istorija
// služi samo za osnovicu. Ponovljen posao je bezopasan (jedno upozorenje po danu potvrde), a
// kad drugi senzor kasnije potvrdi istu promenu, postojeće upozorenje dobija i taj dokaz.
// Za nova upozorenja vlasniku sa potvrđenim emailom ide poruka. Vraća broj novih upozorenja.
func Evaluate(ctx context.Context, webURL string, parcelID int64) (int, error) {
	parcel, err := model.Find[models.Parcel](ctx, parcelID)
	if err != nil {
		return 0, err
	}
	if parcel.MonitoringStatus != "active" {
		return 0, nil
	}
	samples, err := observations.Of(ctx, parcel.ID)
	if err != nil {
		return 0, err
	}
	since := parcel.CreatedAt.UTC().Truncate(24 * time.Hour)

	var created []string
	err = db.Transaction(ctx, func(ctx context.Context) error {
		for _, d := range DetectParcel(samples, Optical, Radar, &Partial) {
			if d.Confirmed.Before(since) {
				continue
			}
			from := d.LastClear
			if from.IsZero() {
				from = d.FirstSeen
			}
			type saved struct {
				Inserted bool
			}
			s, err := db.SelectOne[saved](ctx, `
				insert into alerts (parcel_id, kind, confidence, optical, radar, zone, geometry, position, observed_from, observed_to)
				select id, 'vegetation_loss', ?, ?, ?, 'parcel', geometry, 'center', ?, ? from parcels where id = ?
				on conflict (parcel_id, kind, observed_to) do update set
					optical = alerts.optical or excluded.optical,
					radar = alerts.radar or excluded.radar,
					confidence = excluded.confidence,
					updated_at = now()
				returning xmax = 0 as inserted`,
				confidence(d, parcel.AreaHa), d.Optical(), d.Radar(), from, d.Confirmed, parcel.ID)
			if err != nil {
				return err
			}
			if s.Inserted {
				created = append(created, d.Confirmed.Format("2. 1. 2006."))
			}
		}
		if len(created) == 0 {
			return nil
		}

		return notify(ctx, webURL, parcel, created)
	})

	return len(created), err
}

// confidence: optika i radar zajedno su pouzdani, sama optika verovatna, a sam radar (zimi
// smrznuto tlo i sneg) i mala parcela su moguća promena koju treba proveriti na terenu.
func confidence(d Detection, parcelHa float64) string {
	switch {
	case !d.Optical() || parcelHa < smallChangeHa:
		return "low"
	case d.Radar():
		return "high"
	default:
		return "medium"
	}
}

func notify(ctx context.Context, webURL string, parcel models.Parcel, dates []string) error {
	owner, err := model.Find[models.User](ctx, parcel.UserID)
	if err != nil {
		return err
	}
	if owner.EmailVerifiedAt == nil {
		return nil
	}
	seen := dates[0]
	if len(dates) > 1 {
		seen = fmt.Sprintf("%s (i još %d)", dates[len(dates)-1], len(dates)-1)
	}

	return mail.To(owner).Queue(ctx, mail.Message{
		Subject: fmt.Sprintf("Noro: promena na parceli %s", parcel.Name),
		Text: fmt.Sprintf("Zdravo %s,\n\nna parceli %s satelit je video promenu vegetacije, na snimku od %s.\n\n"+
			"Pogledaj upozorenje u aplikaciji:\n%s/app/alerts\n\n"+
			"Kad proveriš, javi nam u aplikaciji da li je promena tačna, lažna uzbuna ili tvoja seča. Tako upozorenja postaju preciznija.\n\nNoro",
			owner.Name, parcel.Name, seen, webURL),
	})
}
