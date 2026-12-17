package billing

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"log/slog"
	"time"
	"uuid"

	"go.laravel.com/db"
	"go.laravel.com/model"

	"app/models"
)

var (
	ErrUnknownAccount      = errors.New("billing: obaveštenje ne pripada nijednom nalogu")
	ErrUnknownSubscription = errors.New("billing: nema pretplate na koju se obaveštenje odnosi")
)

// Notification je obaveštenje izvora naplate onako kako je stiglo (Payload), sa izmenom koju
// adapter izvora iz njega čita. Obaveštenje bez izmene (događaj koji nas ne zanima) samo se čuva.
type Notification struct {
	Source     string
	EventID    string
	EventType  string
	OccurredAt time.Time
	Payload    json.RawMessage

	// Subscription je novo stanje pretplate naloga AccountID (javni ID naloga koji je kupio).
	Subscription *Event
	AccountID    string

	// Refund je pretplata (external_id kod izvora) za koju je vraćen sav novac.
	Refund string
}

// Receive čuva obaveštenje izvora naplate (odluka 0015, korak 4) i primenjuje ga, jednom po
// (source, event_id). Obaveštenje koje ne može da se primeni ni kad stigne ponovo (nepoznat
// proizvod ili nalog, kupovina drugog naloga) beleži se uz grešku i nije greška za izvor. Ostale
// greške se vraćaju, da izvor pošalje ponovo.
func Receive(ctx context.Context, n Notification) error {
	stored, err := db.Select[struct {
		ID        int64
		Processed bool
	}](ctx, `
		insert into billing_events (source, event_id, event_type, occurred_at, payload)
		values (?, ?, ?, ?, ?::jsonb)
		on conflict (source, event_id) do update set updated_at = now()
		returning id, processed_at is not null as processed`,
		n.Source, n.EventID, n.EventType, n.OccurredAt, string(n.Payload))
	if err != nil {
		return err
	}
	if stored[0].Processed {
		return nil
	}

	err = apply(ctx, n)
	switch {
	case err == nil:
		_, err = db.Exec(ctx, "update billing_events set processed_at = now(), error = null, updated_at = now() where id = ?", stored[0].ID)

		return err
	case errors.Is(err, ErrUnknownProduct), errors.Is(err, ErrUnknownAccount), errors.Is(err, ErrOwnedByOther):
		slog.ErrorContext(ctx, "obaveštenje naplate nije primenjeno", "source", n.Source, "event_id", n.EventID, "error", err)
		_, err = db.Exec(ctx, "update billing_events set processed_at = now(), error = ?, updated_at = now() where id = ?", err.Error(), stored[0].ID)

		return err
	default:
		_, _ = db.Exec(ctx, "update billing_events set error = ?, updated_at = now() where id = ?", err.Error(), stored[0].ID)

		return err
	}
}

func apply(ctx context.Context, n Notification) error {
	switch {
	case n.Subscription != nil:
		user, err := accountOf(ctx, n.AccountID)
		if err != nil {
			return err
		}

		return Record(ctx, user, *n.Subscription)
	case n.Refund != "":
		return Refund(ctx, n.Source, n.Refund, n.OccurredAt)
	}

	return nil
}

func accountOf(ctx context.Context, publicID string) (*models.User, error) {
	id, err := uuid.Parse(publicID)
	if err != nil {
		return nil, fmt.Errorf("%w: %q", ErrUnknownAccount, publicID)
	}
	user, err := model.Query[models.User]().WhereEq("public_id", id).First(ctx)
	if db.IsNotFound(err) {
		return nil, fmt.Errorf("%w: %s", ErrUnknownAccount, id)
	}
	if err != nil {
		return nil, err
	}

	return &user, nil
}

// Refund završava pretplatu za koju je vraćen sav novac, ma kakvi događaji stigli pre ili posle
// (Paddle ne čuva redosled): važi ponovo tek kad izvor javi novi period. Pretplata koja još nije
// stigla je ErrUnknownSubscription, da izvor pošalje obaveštenje ponovo.
func Refund(ctx context.Context, source, externalID string, occurredAt time.Time) error {
	users, err := db.Select[int64](ctx, `
		update subscriptions
		set status = 'refunded', source_event_at = greatest(source_event_at, ?), updated_at = now()
		where source = ? and external_id = ?
		returning user_id`, occurredAt, source, externalID)
	if err != nil {
		return err
	}
	if len(users) == 0 {
		return fmt.Errorf("%w: %s %q", ErrUnknownSubscription, source, externalID)
	}
	user, err := model.Find[models.User](ctx, users[0])
	if err != nil {
		return err
	}

	return FitMonitoring(ctx, &user)
}
