package commands

import (
	"context"

	"go.laravel.com/schedule"

	"app/billing"
	"app/identity"
	"app/observations"
)

func Schedule(ctx context.Context, s *schedule.Schedule) {
	// Istekle pretplate i probni periodi: nadzor se svodi na ono što paket pokriva.
	s.Call("billing-fit-monitoring", billing.FitAllMonitoring).Hourly()
	// Završene sesije i linkovi iz emaila, i poslovi koji nisu uspeli pre više od 30 dana.
	s.Call("identity-prune-ended", identity.PruneEnded).DailyAt("03:30")
	s.Command("queue:flush --hours=720").DailyAt("03:40")
	s.Call("observations-partitions", observations.CreateNextPartitions).DailyAt("03:50")
}
