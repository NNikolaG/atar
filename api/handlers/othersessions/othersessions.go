package othersessions

import (
	"go.laravel.com/web"

	"app/identity"
	"app/models"
)

// Destroy: odjavi sve druge uređaje (ugovor: revokeOtherSessions).
func Destroy(r *web.Request) *web.Response {
	if err := identity.RevokeOtherSessions(r, r.User[models.User]().ID, identity.CurrentSession(r), "revoked"); err != nil {
		return web.Fail(err)
	}

	return web.NoContent()
}
