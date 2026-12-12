// Package billing su paketi, pretplate i prava koja iz njih slede (docs/odluke/0012-paketi-kao-podaci.md).
// Ograničenja paketa su podaci u tabeli plans, a kod ih samo poredi sa potrošnjom.
package billing

import (
	"context"
	"fmt"
	"net/http"
	"strconv"
	"strings"
	"time"

	"go.laravel.com/db"

	"app/platform/problem"
)

var ErrLimitExceeded = problem.New(http.StatusForbidden, "plan-limit-exceeded", "Paket je popunjen")

// Status je paket korisnika i njegova potrošnja (funkcija baze billing_status).
type Status struct {
	PlanCode   string
	PlanName   string
	MaxParcels *int
	MaxAreaHa  *float64
	EndsAt     *time.Time
	Parcels    int
	AreaHa     float64
}

func StatusOf(ctx context.Context, userID int64) (Status, error) {
	return db.SelectOne[Status](ctx, `
		select plan_code, plan_name, max_parcels, max_area_ha::float8 as max_area_ha, ends_at,
		       parcels, area_ha::float8 as area_ha
		from billing_status(?)`, userID)
}

// Lock zaključava korisnika do kraja transakcije, da dva istovremena upisa ne prođu proveru
// paketa svaki za sebe.
func Lock(ctx context.Context, userID int64) error {
	_, err := db.Exec(ctx, "select 1 from users where id = ? for update", userID)

	return err
}

// EnsureWithin vraća ErrLimitExceeded ako je posle upisa potrošnja veća od paketa. Zove se
// samo kad upis povećava potrošnju, pa korisnik koji je već preko (manji paket posle
// isteka pretplate) i dalje može da preimenuje ili smanji parcelu.
func EnsureWithin(ctx context.Context, userID int64) error {
	s, err := StatusOf(ctx, userID)
	if err != nil {
		return err
	}
	if s.MaxParcels != nil && s.Parcels > *s.MaxParcels {
		return ErrLimitExceeded.WithDetail(fmt.Sprintf("Paket %s pokriva najviše %s.", s.PlanName, parcelsText(*s.MaxParcels)))
	}
	if s.MaxAreaHa != nil && s.AreaHa > *s.MaxAreaHa {
		return ErrLimitExceeded.WithDetail(fmt.Sprintf("Paket %s pokriva najviše %s ha, a parcele bi imale %s ha.",
			s.PlanName, hectares(*s.MaxAreaHa), hectares(s.AreaHa)))
	}

	return nil
}

// parcelsText je broj parcela u akuzativu: 1 parcelu, 3 parcele, 5 parcela, 21 parcelu.
func parcelsText(n int) string {
	word := "parcela"
	switch d, dd := n%10, n%100; {
	case d == 1 && dd != 11:
		word = "parcelu"
	case d >= 2 && d <= 4 && (dd < 12 || dd > 14):
		word = "parcele"
	}

	return strconv.Itoa(n) + " " + word
}

// hectares je površina sa decimalnim zarezom, bez nula na kraju: 10, 62,4, 0,35.
func hectares(ha float64) string {
	s := strconv.FormatFloat(ha, 'f', 2, 64)
	s = strings.TrimRight(strings.TrimRight(s, "0"), ".")

	return strings.Replace(s, ".", ",", 1)
}

// Grant daje korisniku paket bez naplate kroz aplikaciju (faktura, poklon, probni nalog),
// od sada do until; nil je bez kraja.
func Grant(ctx context.Context, userID int64, planCode string, until *time.Time) error {
	res, err := db.Exec(ctx, `
		insert into subscriptions (user_id, plan_id, source, ends_at)
		select ?, id, 'manual', ? from plans where code = ?`, userID, until, planCode)
	if err != nil {
		return err
	}
	if n, err := res.RowsAffected(); err != nil || n == 0 {
		return fmt.Errorf("nema paketa %q", planCode)
	}

	return nil
}

// StartTrial daje probni period paketa koji ga nudi (plans.trial_days), jednom po nalogu.
// Bez takvog paketa ne radi ništa.
func StartTrial(ctx context.Context, userID int64) error {
	_, err := db.Exec(ctx, `
		insert into subscriptions (user_id, plan_id, source, ends_at)
		select ?, id, 'trial', now() + make_interval(days => trial_days) from plans where trial_days is not null
		on conflict (user_id) where source = 'trial' do nothing`, userID)

	return err
}
