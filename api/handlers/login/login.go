package login

import (
	"net/http"

	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/identity"
	"app/services"
)

type Login struct {
	Email    string          `json:"email"`
	Password string          `json:"password"`
	Client   identity.Client `json:"client"`
}

func (f *Login) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Email, rule.Required.Message("Unesi email."), rule.Max(320).Message("Email je predugačak.")),
		rule.Field(&f.Password, rule.Required.Message("Unesi lozinku."), rule.Max(identity.PasswordMax).Message("Lozinka je predugačka.")),
	)
}

// Store: prijava emailom i lozinkom (ugovor: login).
func Store(r *web.Request) *web.Response {
	form, err := r.Validate[Login]()
	if err != nil {
		return web.Fail(err)
	}
	if form.Client.Type == identity.ClientWeb {
		if err := identity.RequireWebHeader(r); err != nil {
			return web.Fail(err)
		}
		form.Client.DeviceName = identity.WebDeviceName(r.Header.Get("User-Agent"))
	}

	issued, err := identity.Login(r, r.IP(), form.Email, form.Password, form.Client)
	if err != nil {
		return web.Fail(err)
	}

	return services.From(r).Identity.Respond(r, issued, http.StatusOK)
}
