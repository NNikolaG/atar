package plan

import (
	"go.laravel.com/web"

	"app/billing"
	"app/models"
)

// Show: paket korisnika, ograničenja i potrošnja (ugovor: getMyPlan).
func Show(r *web.Request) *web.Response {
	s, err := billing.StatusOf(r, r.User[models.User]().ID)
	if err != nil {
		return web.Fail(err)
	}

	return web.JSON(billing.NewView(s))
}
