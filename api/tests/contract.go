package tests

import (
	"bytes"
	"fmt"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"sync"
	"testing"

	"github.com/pb33f/libopenapi"
	validator "github.com/pb33f/libopenapi-validator"
	"github.com/pb33f/libopenapi-validator/config"
	laravel "go.laravel.com"
	lconfig "go.laravel.com/config"
	"go.laravel.com/laraveltest"
	"go.laravel.com/web"
)

// Contract proverava svaki odgovor koji test dobije protiv contracts/openapi.yaml:
// ruta, status i telo moraju biti opisani u ugovoru. Tako feature testovi
// usput hvataju razliku između API-ja i ugovora, bez posebnog testa po ruti.
var Contract laraveltest.Option = laraveltest.OptionFunc(func(t testing.TB, options *laravel.Options) {
	check, err := contract()
	if err != nil {
		t.Fatalf("ugovor: %v", err)
	}

	change := options.Middleware
	options.Middleware = func(m *laravel.Middleware, cfg *lconfig.Config) {
		if change != nil {
			change(m, cfg)
		}
		m.Global.Prepend(web.MiddlewareFunc(func(r *web.Request, next web.Next) *web.Response {
			res := next(r)
			if problems := check(r.Request, res); problems != "" {
				t.Errorf("%s %s → %d ne odgovara ugovoru:\n%s\ntelo: %s", r.Method, r.URL.RequestURI(), status(res), problems, res.Body)
			}

			return res
		}))
	}
})

// contract učitava ugovor jednom za sve testove u paketu.
var contract = sync.OnceValues(func() (func(*http.Request, *web.Response) string, error) {
	_, here, _, _ := runtime.Caller(0)
	spec, err := os.ReadFile(filepath.Join(filepath.Dir(here), "..", "..", "contracts", "openapi.yaml"))
	if err != nil {
		return nil, err
	}
	document, err := libopenapi.NewDocument(spec)
	if err != nil {
		return nil, err
	}
	v, errs := validator.NewValidator(document, config.WithFormatAssertions())
	if len(errs) > 0 {
		return nil, errs[0]
	}

	var mu sync.Mutex

	return func(r *http.Request, res *web.Response) string {
		response := &http.Response{
			StatusCode: status(res),
			Header:     res.Header,
			Body:       io.NopCloser(bytes.NewReader(res.Body)),
			Request:    r,
		}

		mu.Lock()
		ok, problems := v.ValidateHttpResponse(r, response)
		mu.Unlock()
		if ok {
			return ""
		}

		var out strings.Builder
		for _, p := range problems {
			fmt.Fprintf(&out, "  - %s", p.Message)
			if p.Reason != "" && p.Reason != p.Message {
				fmt.Fprintf(&out, ": %s", p.Reason)
			}
			for _, s := range p.SchemaValidationErrors {
				fmt.Fprintf(&out, "\n      %s: %s", s.FieldPath, s.Reason)
			}
			out.WriteString("\n")
		}

		return out.String()
	}, nil
})

func status(res *web.Response) int {
	if res.Status == 0 {
		return http.StatusOK
	}

	return res.Status
}
