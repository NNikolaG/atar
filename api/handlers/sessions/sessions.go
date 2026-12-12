package sessions

import (
	"go.laravel.com/web"

	"app/identity"
	"app/models"
	"app/platform/page"
)

// Index: aktivne sesije korisnika, najnovije prvo (ugovor: listMySessions).
func Index(r *web.Request) *web.Response {
	user := r.User[models.User]()
	current := identity.CurrentSession(r)

	paginator, err := identity.ActiveSessions(r, user.ID).CursorPaginate(r, page.Of(r))
	if err != nil {
		return web.Fail(err)
	}

	data := make([]identity.SessionView, 0, len(paginator.Items()))
	for _, s := range paginator.Items() {
		data = append(data, identity.NewSessionView(s, current))
	}

	return web.JSON(page.List[identity.SessionView, page.Meta]{Data: data, Meta: page.MetaOf(paginator)})
}
