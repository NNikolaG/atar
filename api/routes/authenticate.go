package routes

import (
	"go.laravel.com/web"

	"app/identity"
	"app/services"
)

// authenticate čita podešavanja iz servisa pri svakom zahtevu, pa testovi vide svoje okruženje.
type authenticate struct{}

func (authenticate) Handle(r *web.Request, next web.Next) *web.Response {
	return identity.Authenticate{Config: services.From(r).Identity}.Handle(r, next)
}
