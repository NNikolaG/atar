package identity

import (
	"crypto/rand"
	"crypto/sha256"
	"encoding/base64"
)

// Prefiksi tokena: vidi se šta je token, a alati za tajne ga lakše prepoznaju u logovima.
const (
	prefixAccess        = "noro_at_"
	prefixRefresh       = "noro_rt_"
	prefixPasswordReset = "noro_pr_"
	prefixEmailVerify   = "noro_ev_"
	prefixEmailChange   = "noro_ec_"
)

// newToken vraća nasumičan token od 256 bita (ASVS 7.2.3 traži bar 128) i njegov SHA-256 hash.
// U bazi je samo hash; dug nasumičan token ne treba spor heš kao lozinka.
func newToken(prefix string) (string, []byte) {
	b := make([]byte, 32)
	if _, err := rand.Read(b); err != nil {
		panic(err) // crypto/rand ne vraća grešku na podržanim sistemima
	}
	token := prefix + base64.RawURLEncoding.EncodeToString(b)

	return token, hashToken(token)
}

func hashToken(token string) []byte {
	sum := sha256.Sum256([]byte(token))

	return sum[:]
}
