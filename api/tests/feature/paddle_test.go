package feature_test

import (
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"net/http"
	"strconv"
	"strings"
	"testing"
	"time"

	"go.laravel.com/db"
	"go.laravel.com/laraveltest"
	"go.laravel.com/webtest"

	"app/tests"
)

const paddleSecret = "pdl_ntfset_test"

func paddleClient(t *testing.T) *laraveltest.Client {
	return tests.New(t, laraveltest.Env(map[string]string{"PADDLE_WEBHOOK_SECRET": paddleSecret}))
}

// sendPaddle šalje događaj potpisan kao Paddle: HMAC-SHA256 nad "ts:telo".
func sendPaddle(client *laraveltest.Client, secret string, event map[string]any) *webtest.Response {
	body, _ := json.Marshal(event)
	ts := strconv.FormatInt(time.Now().Unix(), 10)
	mac := hmac.New(sha256.New, []byte(secret))
	mac.Write([]byte(ts + ":"))
	mac.Write(body)

	return client.NewBrowser().WithHeader("Paddle-Signature", "ts="+ts+";h1="+hex.EncodeToString(mac.Sum(nil))).
		PostBody("/v1/webhooks/paddle", "application/json", body)
}

func paddleEvent(id, eventType string, at time.Time, data map[string]any) map[string]any {
	return map[string]any{"event_id": id, "event_type": eventType, "occurred_at": at.UTC().Format(time.RFC3339Nano),
		"notification_id": "ntf_" + id, "data": data}
}

func paddleSubscription(userID, price string, periodEnd time.Time, change any) map[string]any {
	return map[string]any{
		"id": "sub_01", "status": "active", "customer_id": "ctm_01",
		"created_at": time.Now().Add(-time.Hour).UTC().Format(time.RFC3339), "started_at": time.Now().Add(-time.Hour).UTC().Format(time.RFC3339),
		"current_billing_period": map[string]any{"starts_at": time.Now().Add(-time.Hour).UTC().Format(time.RFC3339), "ends_at": periodEnd.UTC().Format(time.RFC3339)},
		"scheduled_change":       change,
		"items":                  []any{map[string]any{"price": map[string]any{"id": price}}},
		"custom_data":            map[string]any{"user_id": userID},
	}
}

func eventError(t *testing.T, client *laraveltest.Client, eventID string) string {
	t.Helper()
	errs, err := db.Select[string](client.Context(),
		"select coalesce(error, '') from billing_events where source = 'paddle' and event_id = ?", eventID)
	if err != nil || len(errs) != 1 {
		t.Fatalf("događaj %s nije sačuvan jednom: %v %v", eventID, errs, err)
	}

	return errs[0]
}

// Pretplata sa veba prati Paddle-ove webhook-ove: samo potpisan događaj se prima, ponovljen se
// obrađuje jednom, zakazano otkazivanje gasi obnavljanje, a vraćen novac vraća besplatan paket
// dok Paddle ne naplati novi period.
func TestAWebSubscriptionFollowsPaddleWebhooks(t *testing.T) {
	client := paddleClient(t)
	storeProducts(t, client)
	as := freeOwner(client, "veb@example.com")
	userID := userByEmail(t, client, "veb@example.com").PublicID.String()
	start := time.Now().Add(-time.Minute)
	monthEnd := time.Now().AddDate(0, 1, 0)

	created := paddleEvent("evt_01", "subscription.created", start, paddleSubscription(userID, "pri_cuvar", monthEnd, nil))
	assertProblem(t, sendPaddle(client, "pdl_ntfset_drugi", created), http.StatusUnauthorized, "invalid-signature")
	assertProblem(t, client.NewBrowser().PostJSON("/v1/webhooks/paddle", created), http.StatusUnauthorized, "invalid-signature")
	client.AssertDatabaseCount("billing_events", 0)

	for range 2 {
		sendPaddle(client, paddleSecret, created).AssertOK()
	}
	client.AssertDatabaseCount("billing_events", 1)
	if got := myPlan(as); got.Plan.Code != "cuvar" || sourceOf(got) != "web" || !got.Renews ||
		got.EndsAt == nil || got.EndsAt.Unix() != monthEnd.Unix() {
		t.Fatalf("plaćen Čuvar sa veba važi do kraja perioda i obnavlja se: %+v", got)
	}

	cancel := map[string]any{"action": "cancel", "effective_at": monthEnd.UTC().Format(time.RFC3339), "resume_at": nil}
	sendPaddle(client, paddleSecret, paddleEvent("evt_02", "subscription.updated", start.Add(time.Second),
		paddleSubscription(userID, "pri_cuvar", monthEnd, cancel))).AssertOK()
	if got := myPlan(as); got.Plan.Code != "cuvar" || got.Renews {
		t.Fatalf("zakazano otkazivanje: Čuvar važi do kraja perioda i ne obnavlja se: %+v", got)
	}

	refund := func(id, subscription string, at time.Time) map[string]any {
		return paddleEvent(id, "adjustment.created", at, map[string]any{
			"id": "adj_" + id, "action": "refund", "type": "full", "status": "approved",
			"subscription_id": subscription, "transaction_id": "txn_01",
		})
	}
	sendPaddle(client, paddleSecret, refund("evt_03", "sub_01", start.Add(2*time.Second))).AssertOK()
	if got := myPlan(as); got.Plan.Code != "free" || got.Source != nil {
		t.Fatalf("vraćen novac odmah vraća besplatan paket: %+v", got)
	}

	sendPaddle(client, paddleSecret, paddleEvent("evt_04", "subscription.updated", start.Add(3*time.Second),
		paddleSubscription(userID, "pri_cuvar", monthEnd, nil))).AssertOK()
	if got := myPlan(as).Plan.Code; got != "free" {
		t.Fatalf("događaj za već vraćen period ne vraća paket, a paket je %s", got)
	}

	nextEnd := monthEnd.AddDate(0, 1, 0)
	sendPaddle(client, paddleSecret, paddleEvent("evt_05", "subscription.updated", start.Add(4*time.Second),
		paddleSubscription(userID, "pri_cuvar", nextEnd, nil))).AssertOK()
	if got := myPlan(as); got.Plan.Code != "cuvar" || !got.Renews {
		t.Fatalf("naplaćen novi period ponovo daje Čuvar: %+v", got)
	}
	client.AssertDatabaseCount("subscriptions", 1)
}

// Događaj koji ne može da se primeni ni kad stigne ponovo (nepoznat proizvod ili nalog) prima se
// i beleži uz grešku, da Paddle ne šalje uzalud. Povraćaj za pretplatu koja još nije stigla
// (Paddle ne čuva redosled) vraća grešku, da ga Paddle pošalje ponovo.
func TestAPaddleEventThatCannotApplyIsKeptWithTheReason(t *testing.T) {
	client := paddleClient(t)
	storeProducts(t, client)
	freeOwner(client, "veb@example.com")
	userID := userByEmail(t, client, "veb@example.com").PublicID.String()
	end := time.Now().AddDate(0, 1, 0)

	sendPaddle(client, paddleSecret, paddleEvent("evt_10", "subscription.created", time.Now(),
		paddleSubscription(userID, "pri_nepoznat", end, nil))).AssertOK()
	sendPaddle(client, paddleSecret, paddleEvent("evt_11", "subscription.created", time.Now(),
		paddleSubscription("0193b3a0-7c5e-7a10-9f2a-6c1d2e3f4a5b", "pri_cuvar", end, nil))).AssertOK()
	client.AssertDatabaseCount("subscriptions", 0)
	for id, want := range map[string]string{"evt_10": "nepoznata šifra proizvoda", "evt_11": "ne pripada nijednom nalogu"} {
		if got := eventError(t, client, id); !strings.Contains(got, want) {
			t.Errorf("%s: greška je %q, očekivano da sadrži %q", id, got, want)
		}
	}

	early := paddleEvent("evt_12", "adjustment.created", time.Now(), map[string]any{
		"id": "adj_12", "action": "refund", "type": "full", "status": "approved", "subscription_id": "sub_99",
	})
	sendPaddle(client, paddleSecret, early).AssertStatus(http.StatusInternalServerError)
	if got := eventError(t, client, "evt_12"); !strings.Contains(got, "nema pretplate") {
		t.Errorf("povraćaj pre pretplate čeka ponovno slanje, a greška je %q", got)
	}
}
