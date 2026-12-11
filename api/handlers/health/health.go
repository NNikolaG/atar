package health

import (
	"net/http"

	"go.laravel.com/db"
	"go.laravel.com/web"
)

// Show: API radi i baza odgovara (ugovor: getHealth).
func Show(r *web.Request) *web.Response {
	if _, err := db.SelectOne[int](r, "select 1"); err != nil {
		return web.Fail(&web.Error{Status: http.StatusServiceUnavailable, Message: "Baza ne odgovara", Err: err})
	}

	return web.JSON(map[string]string{"status": "ok"})
}
