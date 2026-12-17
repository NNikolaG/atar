package paddlewebhook

import (
	"errors"
	"io"
	"log/slog"
	"net/http"
	"time"

	"go.laravel.com/web"

	"app/billing"
	"app/platform/problem"
	"app/services"
	"app/sources/paddle"
)

var (
	errInvalidSignature = problem.New(http.StatusUnauthorized, "invalid-signature", "Potpis obaveštenja nije ispravan")
	errMalformed        = problem.New(http.StatusBadRequest, "bad-request", "Telo nije Paddle-ov događaj")
)

// Store prima obaveštenje Paddle-a (ugovor: receivePaddleWebhook).
func Store(r *web.Request) *web.Response {
	body, err := io.ReadAll(r.Body)
	if err != nil {
		return web.Fail(err)
	}
	if err := paddle.Verify(services.From(r).PaddleWebhookSecret, r.Header.Get("Paddle-Signature"), body, time.Now()); err != nil {
		slog.WarnContext(r, "obaveštenje Paddle-a je odbijeno", "error", err)

		return web.Fail(errInvalidSignature)
	}
	n, err := paddle.Parse(body)
	if errors.Is(err, paddle.ErrMalformed) {
		return web.Fail(errMalformed)
	}
	if err := billing.Receive(r, n); err != nil {
		return web.Fail(err)
	}

	return web.JSON(map[string]bool{"received": true})
}
