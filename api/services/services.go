package services

import (
	"context"

	laravel "go.laravel.com"
	"go.laravel.com/config"

	"app/identity"
	"app/observations"
	"app/sources/cdse"
)

type Services struct {
	Identity   identity.Config
	Monitoring Monitoring
}

// Monitoring je nadzor parcela sa satelita. Isključen je dok se ne uključi u .env
// (MONITORING_ENABLED), jer troši mesečnu kvotu CDSE-a; testovi menjaju Source lažnim izvorom.
type Monitoring struct {
	Enabled      bool
	IntervalDays int // koliko često se dopunjuju merenja jedne parcele
	Source       observations.Provider
}

func New(env *config.Env, app *laravel.App) Services {
	return Services{
		Identity: identity.Config{
			WebURL:       env.String("WEB_URL", "http://localhost:4200"),
			CookieSecure: env.Bool("AUTH_COOKIE_SECURE", true),
		},
		Monitoring: Monitoring{
			Enabled:      env.Bool("MONITORING_ENABLED", false),
			IntervalDays: max(1, env.Int("MONITORING_INTERVAL_DAYS", 3)),
			Source: &cdse.Client{
				ID:              env.String("CDSE_CLIENT_ID", ""),
				Secret:          env.String("CDSE_CLIENT_SECRET", ""),
				MonthlyRequests: env.Int("CDSE_MONTHLY_REQUESTS", 9000),
				MonthlyPU:       float64(env.Int("CDSE_MONTHLY_PU", 9000)),
			},
		},
	}
}

func From(ctx context.Context) *Services {
	return laravel.ServicesOf[*Services](ctx)
}
