package paddle

import (
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"strconv"
	"testing"
	"time"
)

func sign(secret, ts string, body []byte) string {
	mac := hmac.New(sha256.New, []byte(secret))
	mac.Write([]byte(ts + ":"))
	mac.Write(body)

	return hex.EncodeToString(mac.Sum(nil))
}

// Potpis važi ako odgovara bilo koji h1 (Paddle menja tajnu) i ako nije prestar; izmenjeno telo,
// stari potpis i prazna tajna se odbijaju.
func TestVerify(t *testing.T) {
	body := []byte(`{"event_id":"evt_01"}`)
	now := time.Unix(1_800_000_000, 0)
	ts := strconv.FormatInt(now.Unix(), 10)
	good := sign("pdl_ntfset_nova", ts, body)
	old := sign("pdl_ntfset_stara", ts, body)

	cases := []struct {
		name, secret, header string
		body                 []byte
		ok                   bool
	}{
		{"ispravan", "pdl_ntfset_nova", "ts=" + ts + ";h1=" + good, body, true},
		{"jedan od dva h1 pri promeni tajne", "pdl_ntfset_nova", "ts=" + ts + ";h1=" + old + ";h1=" + good, body, true},
		{"izmenjeno telo", "pdl_ntfset_nova", "ts=" + ts + ";h1=" + good, []byte(`{"event_id":"evt_02"}`), false},
		{"druga tajna", "pdl_ntfset_nova", "ts=" + ts + ";h1=" + old, body, false},
		{"prazna tajna", "", "ts=" + ts + ";h1=" + sign("", ts, body), body, false},
		{"bez h1", "pdl_ntfset_nova", "ts=" + ts, body, false},
	}
	for _, c := range cases {
		err := Verify(c.secret, c.header, c.body, now)
		if (err == nil) != c.ok || (err != nil && !errors.Is(err, ErrInvalidSignature)) {
			t.Errorf("%s: %v", c.name, err)
		}
	}

	stale := strconv.FormatInt(now.Add(-Tolerance-time.Second).Unix(), 10)
	if err := Verify("pdl_ntfset_nova", "ts="+stale+";h1="+sign("pdl_ntfset_nova", stale, body), body, now); err == nil {
		t.Error("potpis stariji od dozvoljenog mora biti odbijen")
	}
}
