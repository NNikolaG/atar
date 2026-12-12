package alertfeedback

import (
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/alerts"
	"app/models"
)

type SetFeedback struct {
	Feedback string `json:"feedback"`
}

func (f *SetFeedback) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.Feedback,
			rule.Required.Message("Izaberi odgovor."),
			rule.In(alerts.Feedbacks...).Message("Odgovor mora biti „tačno”, „lažna uzbuna” ili „moja seča”."),
		),
	)
}

// Update: odgovor korisnika na upozorenje; vraća upozorenje (ugovor: setAlertFeedback).
func Update(r *web.Request) *web.Response {
	form, err := r.Validate[SetFeedback]()
	if err != nil {
		return web.Fail(err)
	}
	a, err := alerts.Find(r, r.User[models.User](), r.PathValue("alertId"))
	if err != nil {
		return web.Fail(err)
	}
	if err := alerts.SetFeedback(r, a, form.Feedback); err != nil {
		return web.Fail(err)
	}

	return web.JSON(alerts.NewView(*a))
}
