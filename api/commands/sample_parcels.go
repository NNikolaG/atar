package commands

import (
	"context"
	"errors"
	"flag"
	"fmt"
	"time"

	"go.laravel.com/config"
	"go.laravel.com/console"
	"go.laravel.com/date"
	"go.laravel.com/db"
	"go.laravel.com/model"

	"app/identity"
	"app/models"
	"app/parcels"
	"app/platform/geo"
)

// SampleParcels pravi probne parcele i upozorenja za jedan nalog, da veb i aplikacije mogu
// da se probaju dok obrada snimaka ne postoji. Samo lokalno i u testovima.
type SampleParcels struct {
	email string
	fresh bool
}

func (*SampleParcels) Name() string { return "dev:sample-parcels" }
func (*SampleParcels) Description() string {
	return "Napravi probne parcele i upozorenja za nalog (samo lokalno)"
}

func (s *SampleParcels) Flags(flags *flag.FlagSet) {
	flags.StringVar(&s.email, "email", "", "Email naloga kome se prave parcele")
	flags.BoolVar(&s.fresh, "fresh", false, "Prvo obriši sve parcele i upozorenja tog naloga")
}

// sampleParcel je pravougaonik oko tačke, sa zonama promene zadatim kao udeo širine i visine.
type sampleParcel struct {
	name, landType string
	lon, lat, w, h float64
	alerts         []sampleAlert
}

type sampleAlert struct {
	x, y           float64 // sredina zone, 0–1 od jugozapadnog ugla
	confidence     string
	optical, radar bool
	daysAgo        int
	feedback       string
}

// sampleParcelAge je koliko dana unazad su parcele nacrtane: pre najstarijeg upozorenja,
// jer upozorenje starije od granice veb prikazuje kao „odnosi se na prethodnu granicu”.
const sampleParcelAge = 60

var sampleParcelSet = []sampleParcel{
	{name: "Crni bor", landType: "forest", lon: 19.8421, lat: 45.1468, w: 0.0055, h: 0.0034, alerts: []sampleAlert{
		{x: 0.5, y: 0.85, confidence: "medium", optical: true, radar: true, daysAgo: 6},
		{x: 0.2, y: 0.3, confidence: "high", optical: true, radar: true, daysAgo: 40, feedback: "confirmed"},
	}},
	{name: "Gornja livada", landType: "meadow", lon: 19.5402, lat: 43.8735, w: 0.0035, h: 0.0022, alerts: []sampleAlert{
		{x: 0.85, y: 0.5, confidence: "low", optical: true, daysAgo: 12},
	}},
	{name: "Stari voćnjak", landType: "orchard", lon: 20.6153, lat: 44.0118, w: 0.0016, h: 0.0011},
	{name: "Polje uz reku", landType: "field", lon: 20.4501, lat: 44.9203, w: 0.004, h: 0.0008, alerts: []sampleAlert{
		{x: 0.5, y: 0.5, confidence: "high", radar: true, daysAgo: 25, feedback: "own_activity"},
	}},
}

func (s *SampleParcels) Run(ctx context.Context, c *console.Console) error {
	if env := config.From(ctx).App.Env; env != config.Local && env != config.Testing {
		return fmt.Errorf("probni podaci se prave samo lokalno, a okruženje je %q", env)
	}
	if s.email == "" {
		return errors.New("navedi nalog: --email=petar@example.com")
	}
	user, err := model.Query[models.User]().WhereEq("email", identity.NormalizeEmail(s.email)).First(ctx)
	if db.IsNotFound(err) {
		return fmt.Errorf("nema naloga %s; prvo se registruj", s.email)
	}
	if err != nil {
		return err
	}

	err = db.Transaction(ctx, func(ctx context.Context) error {
		existing, err := model.Query[models.Parcel]().WhereEq("user_id", user.ID).Count(ctx)
		if err != nil {
			return err
		}
		if existing > 0 && !s.fresh {
			return fmt.Errorf("nalog već ima %d parcela; dodaj --fresh da ih obrišeš i napraviš probne", existing)
		}
		if _, err := model.Query[models.Parcel]().WhereEq("user_id", user.ID).Delete(ctx); err != nil {
			return err
		}

		for _, sp := range sampleParcelSet {
			p, err := parcels.Create(ctx, &user, sp.name, sp.landType, rect(sp.lon, sp.lat, sp.w, sp.h))
			if err != nil {
				return err
			}
			drawn := date.Now(ctx).AddDate(0, 0, -sampleParcelAge)
			if _, err := db.Exec(ctx, "update parcels set created_at = ?, updated_at = ?, geometry_updated_at = ? where id = ?", drawn, drawn, drawn, p.ID); err != nil {
				return err
			}
			for _, sa := range sp.alerts {
				if err := insertSampleAlert(ctx, p, sp, sa); err != nil {
					return err
				}
			}
		}

		return nil
	})
	if err != nil {
		return err
	}
	c.Successf("Napravljeno %d parcela sa upozorenjima za %s.", len(sampleParcelSet), user.Email)

	return nil
}

// insertSampleAlert upisuje upozorenje kao što će ga upisati obrada; položaj računa baza.
func insertSampleAlert(ctx context.Context, p *models.Parcel, sp sampleParcel, sa sampleAlert) error {
	zw, zh := sp.w*0.15, sp.h*0.15
	zone := rect(sp.lon+sp.w*sa.x-zw/2, sp.lat+sp.h*sa.y-zh/2, zw, zh)
	position, err := db.SelectOne[string](ctx, "select alerts_position(?::geometry, ?::geometry)", p.Geometry, zone)
	if err != nil {
		return err
	}

	now := date.Now(ctx)
	to := now.AddDate(0, 0, -sa.daysAgo)
	a := models.Alert{
		ParcelID: p.ID, Kind: "vegetation_loss", Confidence: sa.confidence, Optical: sa.optical, Radar: sa.radar,
		Geometry: zone, Position: position, ObservedFrom: to.AddDate(0, 0, -10), ObservedTo: to,
		CreatedAt: to.Add(6 * time.Hour),
	}
	if sa.feedback != "" {
		a.Feedback, a.FeedbackAt = &sa.feedback, &now
	}

	return model.Create(ctx, &a)
}

func rect(lon, lat, w, h float64) geo.MultiPolygon {
	return geo.MultiPolygon{{{{lon, lat}, {lon + w, lat}, {lon + w, lat + h}, {lon, lat + h}, {lon, lat}}}}
}
