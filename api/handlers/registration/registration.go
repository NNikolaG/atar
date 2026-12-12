package registration

import (
	"net/http"

	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/identity"
	"app/services"
)

type Register struct {
	Name     string          `json:"name"`
	Email    string          `json:"email"`
	Password string          `json:"password"`
	Client   identity.Client `json:"client"`
}

func (f *Register) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Name, rule.Required.Message("Unesi ime."), rule.Max(200).Message("Ime može imati najviše :max znakova.")),
		rule.Field(&f.Email, rule.Required.Message("Unesi email."), rule.Email.Message("Email nije ispravan."), rule.Max(320).Message("Email je predugačak.")),
		rule.Field(&f.Password, identity.PasswordRules()...),
	)
}

// Store: novi nalog i prva sesija (ugovor: register).
func Store(r *web.Request) *web.Response {
	form, err := r.Validate[Register]()
	if err != nil {
		return web.Fail(err)
	}
	if form.Client.Type == identity.ClientWeb {
		if err := identity.RequireWebHeader(r); err != nil {
			return web.Fail(err)
		}
		form.Client.DeviceName = identity.WebDeviceName(r.Header.Get("User-Agent"))
	}
	cfg := services.From(r).Identity

	issued, err := identity.Register(r, cfg, r.IP(), form.Name, form.Email, form.Password, form.Client)
	if err != nil {
		return web.Fail(err)
	}

	return cfg.Respond(r, issued, http.StatusCreated)
}
