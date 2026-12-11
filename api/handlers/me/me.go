package me

import (
	"strings"

	"go.laravel.com/db"
	"go.laravel.com/model"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/identity"
	"app/models"
)

// Show: prijavljeni korisnik (ugovor: getMe).
func Show(r *web.Request) *web.Response {
	return web.JSON(identity.NewUserView(*r.User[models.User]()))
}

type UpdateProfile struct {
	Name validation.Sometimes[string] `json:"name"`
}

func (f *UpdateProfile) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Name, rule.Required.Message("Unesi ime."), rule.Max(200).Message("Ime može imati najviše :max znakova.")),
	)
}

// Update: izmena profila; za sada samo ime (ugovor: updateMe).
func Update(r *web.Request) *web.Response {
	form, err := r.Validate[UpdateProfile]()
	if err != nil {
		return web.Fail(err)
	}
	user := r.User[models.User]()
	if name, ok := form.Name.Get(); ok {
		if err := model.Update(r, user, db.Values{"name": strings.TrimSpace(name)}); err != nil {
			return web.Fail(err)
		}
	}

	return web.JSON(identity.NewUserView(*user))
}
