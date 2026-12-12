package identity

import (
	"context"
	"time"

	"go.laravel.com/date"
	"go.laravel.com/db"
)

// keepEnded: koliko ostaju završene sesije i iskorišćeni ili istekli linkovi, za slučaj da
// treba videti šta se desilo sa nalogom (npr. prijava o krađi sesije).
const keepEnded = 30 * 24 * time.Hour

// PruneEnded briše sesije i linkove iz emaila koji su završili pre više od 30 dana.
func PruneEnded(ctx context.Context) error {
	before := date.Now(ctx).Add(-keepEnded)
	if _, err := db.Exec(ctx, "delete from user_tokens where expires_at < ?", before); err != nil {
		return err
	}
	_, err := db.Exec(ctx, `delete from user_sessions
		where revoked_at < ? or expires_at < ? or last_used_at < ?`, before, before, before.Add(-IdleTimeout))

	return err
}
