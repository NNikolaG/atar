package sessions

import (
	"strconv"

	"go.laravel.com/web"

	"app/identity"
	"app/models"
)

type page struct {
	Data []identity.SessionView `json:"data"`
	Meta struct {
		NextCursor *string `json:"next_cursor"`
	} `json:"meta"`
}

// Index: aktivne sesije korisnika, najnovije prvo (ugovor: listMySessions).
func Index(r *web.Request) *web.Response {
	size, err := strconv.Atoi(r.URL.Query().Get("limit"))
	if err != nil || size < 1 || size > 100 {
		size = 25
	}
	user := r.User[models.User]()
	current := identity.CurrentSession(r)

	paginator, err := identity.ActiveSessions(r, user.ID).CursorPaginate(r, r.Page(size))
	if err != nil {
		return web.Fail(err)
	}

	var out page
	out.Data = make([]identity.SessionView, 0, len(paginator.Items()))
	for _, s := range paginator.Items() {
		out.Data = append(out.Data, identity.NewSessionView(s, current))
	}
	if next := paginator.NextCursor(); !next.IsZero() {
		c := next.String()
		out.Meta.NextCursor = &c
	}

	return web.JSON(out)
}
