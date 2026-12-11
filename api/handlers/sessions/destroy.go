package sessions

import (
	"go.laravel.com/web"

	"app/identity"
	"app/models"
	"app/services"
)

// Destroy: odjavi jedan uređaj; za trenutni je isto što i odjava (ugovor: revokeSession).
func Destroy(r *web.Request) *web.Response {
	revoked, err := identity.RevokeSession(r, r.User[models.User](), r.PathValue("sessionId"))
	if err != nil {
		return web.Fail(err)
	}
	res := web.NoContent()
	if identity.IsCurrent(revoked, identity.CurrentSession(r)) {
		res = services.From(r).Identity.WithoutAuthCookies(res)
	}

	return res
}
