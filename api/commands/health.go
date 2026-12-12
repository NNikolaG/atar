package commands

import (
	"context"
	"flag"
	"fmt"
	"net/http"
	"time"

	"go.laravel.com/console"
	"go.laravel.com/db"
)

// Health je provera zdravlja za kontejner: produkcijski image nema curl ni shell.
// Sa --url proverava HTTP server (API), a bez njega bazu (radnik reda).
type Health struct {
	url string
}

func (*Health) Name() string { return "health" }
func (*Health) Description() string {
	return "Proveri da li API odgovara (--url) ili da li je baza dostupna"
}

func (h *Health) Flags(flags *flag.FlagSet) {
	flags.StringVar(&h.url, "url", "", "Adresa koju treba da vrati `200`, npr. http://127.0.0.1:8000/up")
}

func (h *Health) Run(ctx context.Context, c *console.Console) error {
	ctx, cancel := context.WithTimeout(ctx, 3*time.Second)
	defer cancel()

	if h.url == "" {
		_, err := db.SelectOne[int](ctx, "select 1")
		return err
	}

	req, err := http.NewRequestWithContext(ctx, http.MethodGet, h.url, nil)
	if err != nil {
		return err
	}
	res, err := http.DefaultClient.Do(req)
	if err != nil {
		return err
	}
	defer res.Body.Close()
	if res.StatusCode != http.StatusOK {
		return fmt.Errorf("%s je vratio %d", h.url, res.StatusCode)
	}

	return nil
}
