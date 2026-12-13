package jobs

import (
	"context"
	"errors"
	"fmt"
	"log/slog"
	"time"

	"go.laravel.com/db"
	"go.laravel.com/queue"

	"app/alerts"
	"app/observations"
	"app/services"
)

// MonitorParcel dopunjuje merenja parcele sa satelita i pokreće detektor nad njima.
type MonitorParcel struct {
	ParcelID int64
}

func (MonitorParcel) JobName() string { return "observations.monitor-parcel" }

func (MonitorParcel) JobOptions() queue.Options {
	return queue.Options{Tries: 3, Backoff: []time.Duration{time.Minute, 10 * time.Minute}, Timeout: 15 * time.Minute}
}

func (j MonitorParcel) Handle(ctx context.Context) error {
	s := services.From(ctx)
	if !s.Monitoring.Enabled || s.Monitoring.Source == nil {
		return nil
	}
	err := observations.Fetch(ctx, s.Monitoring.Source, j.ParcelID)
	switch {
	case db.IsNotFound(err):
		return nil // parcela je obrisana dok je posao čekao
	case errors.Is(err, observations.ErrQuota):
		slog.WarnContext(ctx, "nadzor čeka sledeći mesec: kvota izvora je potrošena", "parcel_id", j.ParcelID)
		return nil
	case err != nil:
		return err
	}
	_, err = alerts.Evaluate(ctx, s.Identity.WebURL, j.ParcelID)

	return err
}

// DispatchMonitoring stavlja u red parcele pod nadzorom kojima su merenja starija od
// Monitoring.IntervalDays (i nove, koje ih nemaju). Isključen nadzor ne radi ništa.
func DispatchMonitoring(ctx context.Context) error {
	m := services.From(ctx).Monitoring
	if !m.Enabled {
		return nil
	}
	var due []int64
	err := db.Transaction(ctx, func(ctx context.Context) error {
		var err error
		due, err = db.Select[int64](ctx, fmt.Sprintf(`
			update parcels set observations_queued_at = now()
			where id in (
				select id from parcels
				where monitoring_status = 'active'
					and (observations_queued_at is null or observations_queued_at < now() - interval '%d days')
				order by observations_queued_at nulls first, id
				limit 500
				for update skip locked
			)
			returning id`, m.IntervalDays))
		if err != nil {
			return err
		}
		for _, id := range due {
			if _, err := queue.Dispatch(ctx, MonitorParcel{ParcelID: id}); err != nil {
				return err
			}
		}

		return nil
	})

	return err
}
