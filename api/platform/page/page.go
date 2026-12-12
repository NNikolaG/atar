// Package page je straničenje lista po ugovoru: parametri cursor i limit i odgovor
// {data, meta: {next_cursor}}.
package page

import (
	"strconv"

	"go.laravel.com/pagination"
	"go.laravel.com/web"
)

// Granice parametra limit iz ugovora (components.parameters.Limit).
const (
	DefaultLimit = 25
	MaxLimit     = 200
)

// Of čita cursor i limit iz zahteva. Neispravan limit daje podrazumevani, a prevelik najveći.
func Of(r *web.Request) pagination.Page {
	size, err := strconv.Atoi(r.URL.Query().Get("limit"))
	switch {
	case err != nil || size < 1:
		size = DefaultLimit
	case size > MaxLimit:
		size = MaxLimit
	}

	return r.Page(size)
}

// Meta je PageMeta iz ugovora.
type Meta struct {
	NextCursor *string `json:"next_cursor"`
}

// MetaOf vraća kursor sledeće stranice, ili null kad je ovo poslednja.
func MetaOf[T any](p *pagination.CursorPaginator[T]) Meta {
	var m Meta
	if next := p.NextCursor(); !next.IsZero() {
		s := next.String()
		m.NextCursor = &s
	}

	return m
}

// List je odgovor liste.
type List[T, M any] struct {
	Data []T `json:"data"`
	Meta M   `json:"meta"`
}
