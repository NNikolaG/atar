package emailchange

import (
	"net/http"

	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/identity"
	"app/models"
	"app/services"
)

type ChangeEmail struct {
	Email    string `json:"email"`
	Password string `json:"password"`
}

func (f *ChangeEmail) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Email, rule.Required.Message("Unesi novi email."), rule.Email.Message("Email nije ispravan."), rule.Max(320).Message("Email je predugačak.")),
		rule.Field(&f.Password, rule.Required.Message("Unesi lozinku."), rule.Max(identity.PasswordMax).Message("Lozinka je predugačka.")),
	)
}

// Update: promena emaila uz lozinku; adresa se menja tek posle potvrde linkom (ugovor: changeEmail).
func Update(r *web.Request) *web.Response {
	form, err := r.Validate[ChangeEmail]()
	if err != nil {
		return web.Fail(err)
	}
	if err := identity.RequestEmailChange(r, services.From(r).Identity, r.User[models.User](), form.Email, form.Password); err != nil {
		return web.Fail(err)
	}

	return web.NoContent().WithStatus(http.StatusAccepted)
}
