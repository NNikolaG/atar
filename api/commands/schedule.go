package commands

import (
	"context"

	"go.laravel.com/schedule"

	"app/billing"
)

func Schedule(ctx context.Context, s *schedule.Schedule) {
	// Istekle pretplate i probni periodi: nadzor se svodi na ono što paket pokriva.
	s.Call("billing-fit-monitoring", billing.FitAllMonitoring).Hourly()
}
