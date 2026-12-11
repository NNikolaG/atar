// Package problem pretvara greške u odgovore po RFC 9457 (application/problem+json).
// Kodovi u polju type su deo ugovora (contracts/openapi.yaml) i klijenti ih porede.
package problem

import (
	"encoding/json"
	"errors"
	"fmt"
	"math"
	"net/http"

	"go.laravel.com/auth"
	"go.laravel.com/rate"
	"go.laravel.com/web"
)

// Problem je telo odgovora greške.
type Problem struct {
	Type   string              `json:"type"`
	Title  string              `json:"title"`
	Status int                 `json:"status"`
	Detail string              `json:"detail,omitempty"`
	Errors map[string][]string `json:"errors,omitempty"`
}

// Error je greška domena sa svojim kodom, npr. pogrešna lozinka.
type Error struct {
	Status int
	Code   string
	Title  string
	Detail string
}

func (e *Error) Error() string   { return e.Code + ": " + e.Title }
func (e *Error) StatusCode() int { return e.Status }

// New pravi grešku sa kodom iz ugovora, npr. New(401, "invalid-credentials", "Pogrešan email ili lozinka").
func New(status int, code, title string) *Error {
	return &Error{Status: status, Code: code, Title: title}
}

// WithDetail vraća kopiju sa dužim opisom.
func (e *Error) WithDetail(detail string) *Error {
	c := *e
	c.Detail = detail

	return &c
}

var byStatus = map[int]Problem{
	http.StatusBadRequest:          {Type: "bad-request", Title: "Neispravan zahtev"},
	http.StatusUnauthorized:        {Type: "unauthenticated", Title: "Nisi prijavljen"},
	http.StatusForbidden:           {Type: "forbidden", Title: "Nemaš pravo na ovu radnju"},
	http.StatusNotFound:            {Type: "not-found", Title: "Nije pronađeno"},
	http.StatusMethodNotAllowed:    {Type: "method-not-allowed", Title: "Metod nije dozvoljen"},
	http.StatusUnprocessableEntity: {Type: "validation-failed", Title: "Neispravan unos", Detail: "Proveri označena polja."},
	http.StatusTooManyRequests:     {Type: "too-many-requests", Title: "Previše pokušaja"},
	http.StatusServiceUnavailable:  {Type: "service-unavailable", Title: "Usluga trenutno nije dostupna"},
}

// Render je web.Errors.Render: svaka greška na API ruti izlazi kao problem+json.
func Render(r *web.Request, err error) *web.Response {
	status := web.StatusOf(err)
	p := forStatus(status)
	header := http.Header{}

	var domain *Error
	var input *web.InputError
	var tooMany *rate.TooManyAttemptsError
	switch {
	case errors.As(err, &domain):
		p = Problem{Type: domain.Code, Title: domain.Title, Status: domain.Status, Detail: domain.Detail}
	case errors.As(err, &input):
		p.Errors = make(map[string][]string, len(input.Fields))
		for _, f := range input.Fields {
			p.Errors[f.Field] = append(p.Errors[f.Field], f.Messages...)
		}
	case errors.As(err, &tooMany):
		seconds := int(math.Ceil(tooMany.RetryAfter.Seconds()))
		p.Detail = fmt.Sprintf("Pokušaj ponovo za %d s.", seconds)
		for k, v := range tooMany.Header() {
			header[k] = v
		}
	case errors.Is(err, auth.ErrUnauthenticated):
		p = forStatus(http.StatusUnauthorized)
	}
	p.Type = "/problems/" + p.Type

	body, mErr := json.Marshal(p)
	if mErr != nil {
		return nil
	}
	header.Set("Content-Type", "application/problem+json")

	return &web.Response{Status: p.Status, Header: header, Body: body}
}

func forStatus(status int) Problem {
	if p, ok := byStatus[status]; ok {
		p.Status = status
		return p
	}
	if status >= 500 {
		return Problem{Type: "server-error", Title: "Greška na serveru", Status: status}
	}

	return Problem{Type: "bad-request", Title: http.StatusText(status), Status: status}
}
