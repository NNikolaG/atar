package password

import (
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/identity"
	"app/models"
)

type ChangePassword struct {
	CurrentPassword      string `json:"current_password"`
	Password             string `json:"password"`
	SignOutOtherSessions *bool  `json:"sign_out_other_sessions"`
}

func (f *ChangePassword) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.CurrentPassword, rule.Required.Message("Unesi trenutnu lozinku."), rule.Max(identity.PasswordMax).Message("Lozinka je predugačka.")),
		rule.Field(&f.Password, identity.PasswordRules()...),
	)
}

// Update: promena lozinke uz trenutnu (ugovor: changePassword).
func Update(r *web.Request) *web.Response {
	form, err := r.Validate[ChangePassword]()
	if err != nil {
		return web.Fail(err)
	}
	signOut := form.SignOutOtherSessions == nil || *form.SignOutOtherSessions

	err = identity.ChangePassword(r, r.User[models.User](), identity.CurrentSession(r), form.CurrentPassword, form.Password, signOut)
	if err != nil {
		return web.Fail(err)
	}

	return web.NoContent()
}
