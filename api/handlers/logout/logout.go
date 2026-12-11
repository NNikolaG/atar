package logout

import (
	"go.laravel.com/web"

	"app/identity"
	"app/services"
)

// Store: odjava sa ovog uređaja (ugovor: logout).
func Store(r *web.Request) *web.Response {
	if err := identity.Logout(r, identity.CurrentSession(r)); err != nil {
		return web.Fail(err)
	}

	return services.From(r).Identity.WithoutAuthCookies(web.NoContent())
}
