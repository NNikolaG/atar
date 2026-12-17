// Package paddle je adapter za Paddle Billing, veb naplatu (odluka docs/odluke/0016-paddle-za-veb.md):
// proverava potpis webhook-a i Paddle-ov događaj svodi na billing.Notification. Polja Paddle-a
// ne izlaze iz ovog paketa.
package paddle

import (
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"strconv"
	"strings"
	"time"

	"app/billing"
)

const Source = "paddle"

var (
	ErrInvalidSignature = errors.New("paddle: potpis nije ispravan")
	ErrMalformed        = errors.New("paddle: telo nije Paddle-ov događaj")
)

// Tolerance je koliko sme da kasni potpis. Paddle-ovi SDK-ovi dozvoljavaju 5 sekundi; više
// dozvoljavamo zbog razlike satova, a ponovljen događaj svakako prepoznajemo po event_id.
const Tolerance = 5 * time.Minute

// Verify proverava zaglavlje Paddle-Signature (ts=...;h1=...): HMAC-SHA256 tajnom odredišta nad
// "ts:telo". Dok Paddle menja tajnu, zaglavlje nosi više h1, pa je dovoljno da jedan odgovara.
func Verify(secret, header string, body []byte, now time.Time) error {
	if secret == "" {
		return fmt.Errorf("%w: PADDLE_WEBHOOK_SECRET nije postavljen", ErrInvalidSignature)
	}
	var ts string
	var signatures []string
	for part := range strings.SplitSeq(header, ";") {
		key, value, _ := strings.Cut(strings.TrimSpace(part), "=")
		switch key {
		case "ts":
			ts = value
		case "h1":
			signatures = append(signatures, value)
		}
	}
	unix, err := strconv.ParseInt(ts, 10, 64)
	if err != nil || len(signatures) == 0 {
		return ErrInvalidSignature
	}
	if age := now.Sub(time.Unix(unix, 0)); age > Tolerance || age < -Tolerance {
		return fmt.Errorf("%w: potpis je star %s", ErrInvalidSignature, age)
	}
	mac := hmac.New(sha256.New, []byte(secret))
	mac.Write([]byte(ts + ":"))
	mac.Write(body)
	want := mac.Sum(nil)
	for _, s := range signatures {
		if got, err := hex.DecodeString(s); err == nil && hmac.Equal(got, want) {
			return nil
		}
	}

	return ErrInvalidSignature
}

type event struct {
	EventID    string          `json:"event_id"`
	EventType  string          `json:"event_type"`
	OccurredAt time.Time       `json:"occurred_at"`
	Data       json.RawMessage `json:"data"`
}

type period struct {
	StartsAt time.Time `json:"starts_at"`
	EndsAt   time.Time `json:"ends_at"`
}

type subscription struct {
	ID                   string     `json:"id"`
	Status               string     `json:"status"`
	StartedAt            *time.Time `json:"started_at"`
	CreatedAt            time.Time  `json:"created_at"`
	CanceledAt           *time.Time `json:"canceled_at"`
	PausedAt             *time.Time `json:"paused_at"`
	CurrentBillingPeriod *period    `json:"current_billing_period"`
	ScheduledChange      *struct {
		Action string `json:"action"`
	} `json:"scheduled_change"`
	Items []struct {
		Price struct {
			ID string `json:"id"`
		} `json:"price"`
	} `json:"items"`
	CustomData struct {
		UserID string `json:"user_id"`
	} `json:"custom_data"`
}

type adjustment struct {
	Action         string  `json:"action"`
	Type           string  `json:"type"`
	Status         string  `json:"status"`
	SubscriptionID *string `json:"subscription_id"`
}

// Parse svodi telo webhook-a na obaveštenje. Pretplata (subscription.*) daje novo stanje, a
// odobren pun povraćaj novca ili chargeback za pretplatu (adjustment.*) njen kraj. Ostali događaji
// se samo čuvaju.
func Parse(body []byte) (billing.Notification, error) {
	var e event
	if err := json.Unmarshal(body, &e); err != nil || e.EventID == "" || e.EventType == "" || e.OccurredAt.IsZero() || len(e.Data) == 0 {
		return billing.Notification{}, ErrMalformed
	}
	n := billing.Notification{Source: Source, EventID: e.EventID, EventType: e.EventType, OccurredAt: e.OccurredAt, Payload: body}

	switch {
	case strings.HasPrefix(e.EventType, "subscription."):
		var s subscription
		if err := json.Unmarshal(e.Data, &s); err != nil || s.ID == "" {
			return billing.Notification{}, ErrMalformed
		}
		sub := s.event(e.OccurredAt)
		n.Subscription, n.AccountID = &sub, s.CustomData.UserID
	case strings.HasPrefix(e.EventType, "adjustment."):
		var a adjustment
		if err := json.Unmarshal(e.Data, &a); err != nil {
			return billing.Notification{}, ErrMalformed
		}
		if (a.Action == "refund" || a.Action == "chargeback") && a.Type == "full" && a.Status == "approved" && a.SubscriptionID != nil {
			n.Refund = *a.SubscriptionID
		}
	}

	return n, nil
}

// event svodi Paddle-ova stanja na stanja pretplate (subscriptions.status). Zakazano otkazivanje
// ili pauza znači da važi do kraja perioda i ne obnavlja se. past_due je period odlaganja dok
// Paddle ponovo naplaćuje (Paddle preporučuje da pristup ostane). Pauzirana i otkazana pretplata
// ne važe; pauzirana ponovo važi kad Paddle javi nastavak.
func (s subscription) event(occurredAt time.Time) billing.Event {
	e := billing.Event{Source: Source, ExternalID: s.ID, OccurredAt: occurredAt, StartsAt: s.CreatedAt}
	if s.StartedAt != nil {
		e.StartsAt = *s.StartedAt
	}
	if len(s.Items) > 0 {
		e.ProductID = s.Items[0].Price.ID
	}
	if s.CurrentBillingPeriod != nil {
		end := s.CurrentBillingPeriod.EndsAt
		e.EndsAt = &end
	}

	switch s.Status {
	case "active", "trialing":
		e.Status = "active"
		if s.ScheduledChange != nil && (s.ScheduledChange.Action == "cancel" || s.ScheduledChange.Action == "pause") {
			e.Status = "canceled"
		}
	case "past_due":
		e.Status = "grace_period"
	default: // canceled, paused
		e.Status = "expired"
		end := occurredAt
		for _, t := range []*time.Time{s.CanceledAt, s.PausedAt} {
			if t != nil {
				end = *t
			}
		}
		e.EndsAt = &end
	}

	return e
}
