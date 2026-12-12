package me

import (
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/identity"
	"app/models"
	"app/services"
)

type DeleteAccount struct {
	Password string `json:"password"`
}

func (f *DeleteAccount) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Password, rule.Required.Message("Unesi lozinku."), rule.Max(identity.PasswordMax).Message("Lozinka je predugačka.")),
	)
}

// Destroy: trajno brisanje naloga uz lozinku (ugovor: deleteMe).
func Destroy(r *web.Request) *web.Response {
	form, err := r.Validate[DeleteAccount]()
	if err != nil {
		return web.Fail(err)
	}
	if err := identity.DeleteAccount(r, r.User[models.User](), form.Password); err != nil {
		return web.Fail(err)
	}

	return services.From(r).Identity.WithoutAuthCookies(web.NoContent())
}
