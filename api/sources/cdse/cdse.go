// Package cdse je adapter za Copernicus Data Space (Sentinel Hub Statistical API): merenja
// Sentinel-2 i Sentinel-1 po parceli za domen observations. Zahtevi su isti kao u analysis/
// (s2.py, s1.py), gde su provereni na pravim podacima; ko ih menja, menja ih i tamo.
package cdse

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"strconv"
	"sync"
	"time"

	"go.laravel.com/db"
	"go.laravel.com/httpclient"

	"app/observations"
)

const (
	TokenURL      = "https://identity.dataspace.copernicus.eu/auth/realms/CDSE/protocol/openid-connect/token"
	StatisticsURL = "https://sh.dataspace.copernicus.eu/statistics/v1"
)

// Client implementira observations.Provider. Pre svakog zahteva proverava mesečnu kvotu, a
// posle beleži potrošnju (zahtev i PU iz odgovora) u source_usage.
type Client struct {
	ID, Secret      string
	MonthlyRequests int
	MonthlyPU       float64

	mu      sync.Mutex
	token   string
	expires time.Time
}

func (c *Client) Samples(ctx context.Context, sensor string, area observations.Area, from, to time.Time) ([]observations.Sample, error) {
	body, err := requestBody(sensor, area, from, to)
	if err != nil {
		return nil, err
	}
	if err := c.checkQuota(ctx); err != nil {
		return nil, err
	}
	res, err := c.post(ctx, body)
	if err != nil {
		return nil, err
	}
	pu, _ := strconv.ParseFloat(res.Header.Get("x-processingunits-spent"), 64)
	if err := c.record(ctx, pu); err != nil {
		return nil, err
	}
	var parsed response
	if err := json.Unmarshal(res.Body, &parsed); err != nil {
		return nil, fmt.Errorf("cdse: odgovor nije JSON: %w", err)
	}

	return parse(parsed, sensor, area.ResolutionM, area.Pixels), nil
}

// post šalje zahtev; ponavlja posle prekida veze, 429 i 5xx, a posle 401 traži nov token.
func (c *Client) post(ctx context.Context, body any) (*httpclient.Response, error) {
	for range 2 {
		token, err := c.accessToken(ctx)
		if err != nil {
			return nil, err
		}
		res, err := httpclient.Token(token).JSON(body).Timeout(5*time.Minute).
			Retry(5, 2*time.Second, 4*time.Second, 8*time.Second, 16*time.Second).
			RetryWhen(func(err error, _ int) bool {
				if _, ok := errors.AsType[*httpclient.ConnectionError](err); ok {
					return true
				}
				status, ok := errors.AsType[*httpclient.StatusError](err)
				return ok && (status.Response.Status == http.StatusTooManyRequests || status.Response.Status >= 500)
			}).
			Post(ctx, StatisticsURL)
		if status, ok := errors.AsType[*httpclient.StatusError](err); ok {
			res = status.Response
			err = nil
		}
		if err != nil {
			return nil, err
		}
		if res.Status == http.StatusUnauthorized {
			c.mu.Lock()
			c.token = ""
			c.mu.Unlock()
			continue
		}
		if !res.Successful() {
			return nil, fmt.Errorf("cdse: Statistical API %d: %.500s", res.Status, res.Text())
		}

		return res, nil
	}

	return nil, errors.New("cdse: token je odbijen dvaput zaredom")
}

func (c *Client) accessToken(ctx context.Context) (string, error) {
	c.mu.Lock()
	defer c.mu.Unlock()
	if c.token != "" && time.Now().Before(c.expires) {
		return c.token, nil
	}
	if c.ID == "" || c.Secret == "" {
		return "", errors.New("cdse: nisu podešeni CDSE_CLIENT_ID i CDSE_CLIENT_SECRET")
	}
	res, err := httpclient.Form(map[string][]string{
		"grant_type": {"client_credentials"}, "client_id": {c.ID}, "client_secret": {c.Secret},
	}).EnsureSuccessful().Post(ctx, TokenURL)
	if err != nil {
		return "", err
	}
	t, err := res.JSON[struct {
		AccessToken string `json:"access_token"`
		ExpiresIn   int    `json:"expires_in"`
	}]()
	if err != nil {
		return "", err
	}
	c.token = t.AccessToken
	c.expires = time.Now().Add(time.Duration(t.ExpiresIn)*time.Second - time.Minute)

	return c.token, nil
}

func (c *Client) checkQuota(ctx context.Context) error {
	type usage struct {
		Requests        int
		ProcessingUnits float64
	}
	u, err := db.SelectOne[usage](ctx, `select coalesce(sum(requests), 0)::int as requests,
		coalesce(sum(processing_units), 0)::float8 as processing_units
		from source_usage where source = 'cdse' and month = date_trunc('month', now())::date`)
	if err != nil {
		return err
	}
	if u.Requests >= c.MonthlyRequests || u.ProcessingUnits >= c.MonthlyPU {
		return observations.ErrQuota
	}

	return nil
}

func (c *Client) record(ctx context.Context, pu float64) error {
	_, err := db.Exec(ctx, `insert into source_usage (source, month, requests, processing_units)
		values ('cdse', date_trunc('month', now())::date, 1, ?)
		on conflict (source, month) do update set requests = source_usage.requests + 1,
			processing_units = source_usage.processing_units + excluded.processing_units, updated_at = now()`, pu)

	return err
}
