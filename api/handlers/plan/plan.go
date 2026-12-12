package plan

import (
	"time"

	"go.laravel.com/web"

	"app/billing"
	"app/models"
)

type limits struct {
	Parcels *int     `json:"parcels"`
	AreaHa  *float64 `json:"area_ha"`
}

type usage struct {
	Parcels int     `json:"parcels"`
	AreaHa  float64 `json:"area_ha"`
}

type view struct {
	Plan struct {
		Code string `json:"code"`
		Name string `json:"name"`
	} `json:"plan"`
	Limits limits     `json:"limits"`
	Usage  usage      `json:"usage"`
	EndsAt *time.Time `json:"ends_at"`
}

// Show: paket korisnika, ograničenja i potrošnja (ugovor: getMyPlan).
func Show(r *web.Request) *web.Response {
	s, err := billing.StatusOf(r, r.User[models.User]().ID)
	if err != nil {
		return web.Fail(err)
	}
	var v view
	v.Plan.Code, v.Plan.Name = s.PlanCode, s.PlanName
	v.Limits = limits{Parcels: s.MaxParcels, AreaHa: s.MaxAreaHa}
	v.Usage = usage{Parcels: s.Parcels, AreaHa: s.AreaHa}
	if s.EndsAt != nil {
		t := s.EndsAt.UTC()
		v.EndsAt = &t
	}

	return web.JSON(v)
}
