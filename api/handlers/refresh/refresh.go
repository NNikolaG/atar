package refresh

import (
	"errors"
	"net/http"

	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/identity"
	"app/services"
)

type Refresh struct {
	Client       identity.Client `json:"client"`
	RefreshToken string          `json:"refresh_token"`
}

func (f *Refresh) Rules() validation.Rules {
	return validation.For(f,
		rule.Field(&f.RefreshToken, rule.Max(200).Message("Token je predugačak.")),
	)
}

// Store: novi par tokena (ugovor: refreshSession).
func Store(r *web.Request) *web.Response {
	form, err := r.Validate[Refresh]()
	if err != nil {
		return web.Fail(err)
	}
	cfg := services.From(r).Identity

	token, err := cfg.RefreshTokenFrom(r, form.Client, form.RefreshToken)
	if err != nil {
		return web.Fail(err)
	}
	if token == "" {
		return web.Fail(identity.ErrInvalidRefresh)
	}

	issued, err := identity.Refresh(r, token, form.Client)
	if err != nil {
		res := web.Fail(err)
		if form.Client.Type == identity.ClientWeb && errors.Is(err, identity.ErrInvalidRefresh) {
			res = cfg.WithoutAuthCookies(res)
		}
		return res
	}

	return cfg.Respond(r, issued, http.StatusOK)
}
