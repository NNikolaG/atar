package passwordreset

import (
	"net/http"

	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/identity"
	"app/services"
)

type Forgot struct {
	Email string `json:"email"`
}

func (f *Forgot) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Email, rule.Required.Message("Unesi email."), rule.Email.Message("Email nije ispravan."), rule.Max(320).Message("Email je predugačak.")),
	)
}

// Store: pošalji link za novu lozinku; uvek 202 (ugovor: requestPasswordReset).
func Store(r *web.Request) *web.Response {
	form, err := r.Validate[Forgot]()
	if err != nil {
		return web.Fail(err)
	}
	if err := identity.RequestPasswordReset(r, services.From(r).Identity, r.IP(), form.Email); err != nil {
		return web.Fail(err)
	}

	return web.NoContent().WithStatus(http.StatusAccepted)
}

type Reset struct {
	Token    string `json:"token"`
	Password string `json:"password"`
}

func (f *Reset) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Token, rule.Required.Message("Nedostaje token iz linka."), rule.Max(200).Message("Link je neispravan ili je istekao. Zatraži novi.")),
		rule.Field(&f.Password, identity.PasswordRules()...),
	)
}

// Update: nova lozinka uz token iz emaila (ugovor: resetPassword).
func Update(r *web.Request) *web.Response {
	form, err := r.Validate[Reset]()
	if err != nil {
		return web.Fail(err)
	}
	if err := identity.ResetPassword(r, r.IP(), form.Token, form.Password); err != nil {
		return web.Fail(err)
	}

	return web.NoContent()
}
