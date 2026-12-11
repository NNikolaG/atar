package feature_test

import (
	"math"
	"testing"

	"go.laravel.com/db"

	"app/tests"
)

// Test baza se gradi iz naših SQL migracija: PostGIS i pgmq moraju da postoje.
func TestTheTestDatabaseHasPostGIS(t *testing.T) {
	client := tests.New(t)

	// Kvadrat 0.01° x 0.01° na 43° S je oko 90 ha.
	hectares, err := db.SelectOne[float64](client.Context(),
		"select ST_Area(ST_GeomFromText('POLYGON((19.6 43.1, 19.61 43.1, 19.61 43.11, 19.6 43.11, 19.6 43.1))', 4326)::geography) / 10000")
	if err != nil {
		t.Fatal(err)
	}
	if math.Abs(hectares-90.6) > 1 {
		t.Errorf("površina je %.1f ha, očekivano oko 90.6", hectares)
	}
}

func TestTheTestDatabaseHasTheQueues(t *testing.T) {
	client := tests.New(t)

	queues, err := db.Select[string](client.Context(), "select queue_name from pgmq.list_queues() order by 1")
	if err != nil {
		t.Fatal(err)
	}
	want := []string{"notifications", "observations", "reports"}
	if len(queues) != len(want) {
		t.Fatalf("redovi su %v, očekivano %v", queues, want)
	}
	for i := range want {
		if queues[i] != want[i] {
			t.Fatalf("redovi su %v, očekivano %v", queues, want)
		}
	}
}
