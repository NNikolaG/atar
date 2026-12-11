package emailverification

import (
	"net/http"

	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/identity"
	"app/models"
	"app/services"
)

// Store: ponovo pošalji link za potvrdu emaila (ugovor: resendEmailVerification).
func Store(r *web.Request) *web.Response {
	if err := identity.SendEmailVerification(r, services.From(r).Identity, r.User[models.User]()); err != nil {
		return web.Fail(err)
	}

	return web.NoContent().WithStatus(http.StatusAccepted)
}

type Verify struct {
	Token string `json:"token"`
}

func (f *Verify) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Token, rule.Required.Message("Nedostaje token iz linka."), rule.Max(200).Message("Link je neispravan ili je istekao. Zatraži novi.")),
	)
}

// Update: potvrda emaila tokenom iz linka (ugovor: verifyEmail).
func Update(r *web.Request) *web.Response {
	form, err := r.Validate[Verify]()
	if err != nil {
		return web.Fail(err)
	}
	if err := identity.VerifyEmail(r, r.IP(), form.Token); err != nil {
		return web.Fail(err)
	}

	return web.NoContent()
}
