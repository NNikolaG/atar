package feature_test

import (
	"testing"
	"uuid"

	"app/database/factories"
	"app/tests"
)

// Tabela users je naš SQL (identity, uuidv7, timestamptz), a model okvira mora da radi nad njom.
func TestAUserGetsKeysFromTheDatabase(t *testing.T) {
	client := tests.New(t)

	user := client.Create(factories.User)

	if user.ID == 0 {
		t.Error("ID nije dodeljen")
	}
	if user.PublicID == (uuid.UUID{}) {
		t.Error("PublicID nije dodeljen")
	}
	if user.CreatedAt.IsZero() {
		t.Error("CreatedAt nije upisan")
	}
}
