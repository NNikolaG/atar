package services

import (
	"context"

	laravel "go.laravel.com"
	"go.laravel.com/config"

	"app/identity"
)

type Services struct {
	Identity identity.Config
}

func New(env *config.Env, app *laravel.App) Services {
	return Services{
		Identity: identity.Config{
			WebURL:       env.String("WEB_URL", "http://localhost:4200"),
			CookieSecure: env.Bool("AUTH_COOKIE_SECURE", true),
		},
	}
}

func From(ctx context.Context) *Services {
	return laravel.ServicesOf[*Services](ctx)
}
