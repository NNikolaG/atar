package identity

import (
	"context"
	"net/http"
	"time"
	"uuid"

	"go.laravel.com/auth"
	"go.laravel.com/date"
	"go.laravel.com/validation"
	"go.laravel.com/validation/rule"
	"go.laravel.com/web"

	"app/models"
)

// ClientHeader: veb ga šalje uz svaki zahtev (CSRF, RFC 10017 6.1.3.3). Forma ili slika sa
// drugog sajta ne može da postavi sopstveno zaglavlje, a fetch sa drugog sajta bi tražio
// CORS, koji za /v1 nije otvoren.
const ClientHeader = "X-Noro-Client"

// CookieNames vraća imena kolačića: sa prefiksom __Host- (ASVS 3.3.3) kad je Secure uključen.
func (c Config) CookieNames() (access, refresh string) {
	if c.CookieSecure {
		return "__Host-noro_access", "__Host-noro_refresh"
	}

	return "noro_access", "noro_refresh"
}

func (c Config) cookie(name, value string, expires time.Time, now time.Time) *http.Cookie {
	return &http.Cookie{
		Name:     name,
		Value:    value,
		Path:     "/",
		MaxAge:   max(int(expires.Sub(now).Seconds()), 1),
		Secure:   c.CookieSecure,
		HttpOnly: true,
		SameSite: http.SameSiteStrictMode,
	}
}

// WithAuthCookies stavlja tokene u kolačiće (samo veb).
func (c Config) WithAuthCookies(ctx context.Context, res *web.Response, issued *Issued) *web.Response {
	now := date.Now(ctx)
	access, refresh := c.CookieNames()

	return res.
		WithCookie(c.cookie(access, issued.AccessToken, issued.Session.AccessExpiresAt, now)).
		WithCookie(c.cookie(refresh, issued.RefreshToken, issued.Session.ExpiresAt, now))
}

// WithoutAuthCookies briše kolačiće sa tokenima.
func (c Config) WithoutAuthCookies(res *web.Response) *web.Response {
	access, refresh := c.CookieNames()
	for _, name := range []string{access, refresh} {
		res = res.WithCookie(&http.Cookie{
			Name: name, Path: "/", MaxAge: -1, Secure: c.CookieSecure, HttpOnly: true, SameSite: http.SameSiteStrictMode,
		})
	}

	return res
}

// RequireWebHeader proverava CSRF zaglavlje za veb klijenta.
func RequireWebHeader(r *web.Request) error {
	if r.Header.Get(ClientHeader) != ClientWeb {
		return ErrCSRFHeaderMissing
	}

	return nil
}

// RefreshTokenFrom vraća token za osvežavanje: veb iz kolačića (uz CSRF zaglavlje), mobilni iz tela.
func (c Config) RefreshTokenFrom(r *web.Request, client Client, fromBody string) (string, error) {
	if client.Type != ClientWeb {
		return fromBody, nil
	}
	if err := RequireWebHeader(r); err != nil {
		return "", err
	}
	_, refresh := c.CookieNames()
	ck, err := r.Cookie(refresh)
	if err != nil {
		return "", nil
	}

	return ck.Value, nil
}

type sessionKey struct{}

// CurrentSession je sesija iz koje je stigao zahtev (posle Authenticate middleware-a).
func CurrentSession(ctx context.Context) *models.UserSession {
	s, _ := ctx.Value(sessionKey{}).(*models.UserSession)

	return s
}

// Authenticate je middleware za zaštićene rute: Bearer token (mobilni) ili kolačić uz
// zaglavlje X-Noro-Client: web (veb). Korisnika dalje vide r.User i auth.Can.
type Authenticate struct {
	Config Config
}

func (m Authenticate) Handle(r *web.Request, next web.Next) *web.Response {
	token := r.BearerToken()
	if token == "" {
		access, _ := m.Config.CookieNames()
		if ck, err := r.Cookie(access); err == nil && ck.Value != "" {
			if err := RequireWebHeader(r); err != nil {
				return web.Fail(err)
			}
			token = ck.Value
		}
	}
	if token == "" {
		return web.Fail(ErrUnauthenticated)
	}

	user, session, err := AuthenticateToken(r, token)
	if err != nil {
		return web.Fail(err)
	}

	r = r.WithContext(context.WithValue(r.Context(), sessionKey{}, session))

	return auth.Via(func(*web.Request) (*models.User, error) { return user, nil }).Handle(r, next)
}

// UserView je User iz ugovora.
type UserView struct {
	Suspended     bool      `json:"suspended"`
	Permissions   []string  `json:"permissions"`
	Role          string    `json:"role"`
	ID            uuid.UUID `json:"id"`
	Name          string    `json:"name"`
	Email         string    `json:"email"`
	EmailVerified bool      `json:"email_verified"`
	CreatedAt     time.Time `json:"created_at"`
}

func NewUserView(u models.User) UserView {
	return UserView{Permissions: u.Permissions(), Suspended: u.Suspended, Role: u.Role, ID: u.PublicID, Name: u.Name, Email: u.Email, EmailVerified: u.EmailVerifiedAt != nil, CreatedAt: u.CreatedAt.UTC()}
}

// SessionView je Session iz ugovora.
type SessionView struct {
	ID         uuid.UUID `json:"id"`
	ClientType string    `json:"client_type"`
	DeviceName *string   `json:"device_name"`
	CreatedAt  time.Time `json:"created_at"`
	LastUsedAt time.Time `json:"last_used_at"`
	ExpiresAt  time.Time `json:"expires_at"`
	Current    bool      `json:"current"`
}

func NewSessionView(s models.UserSession, current *models.UserSession) SessionView {
	return SessionView{
		ID: s.PublicID, ClientType: s.ClientType, DeviceName: s.DeviceName,
		CreatedAt: s.CreatedAt.UTC(), LastUsedAt: s.LastUsedAt.UTC().Truncate(time.Minute), ExpiresAt: s.ExpiresAt.UTC(),
		Current: IsCurrent(&s, current),
	}
}

// TokensView su Tokens iz ugovora (samo mobilni).
type TokensView struct {
	TokenType             string    `json:"token_type"`
	AccessToken           string    `json:"access_token"`
	AccessTokenExpiresAt  time.Time `json:"access_token_expires_at"`
	RefreshToken          string    `json:"refresh_token"`
	RefreshTokenExpiresAt time.Time `json:"refresh_token_expires_at"`
}

// AuthSessionView je AuthSession iz ugovora.
type AuthSessionView struct {
	User    UserView    `json:"user"`
	Session SessionView `json:"session"`
	Tokens  *TokensView `json:"tokens,omitempty"`
}

// Respond vraća odgovor prijave: veb dobija tokene samo u kolačićima, mobilni u telu.
func (c Config) Respond(r *web.Request, issued *Issued, status int) *web.Response {
	view := AuthSessionView{User: NewUserView(issued.User), Session: NewSessionView(issued.Session, &issued.Session)}
	if issued.Session.ClientType != ClientWeb {
		view.Tokens = &TokensView{
			TokenType:             "Bearer",
			AccessToken:           issued.AccessToken,
			AccessTokenExpiresAt:  issued.Session.AccessExpiresAt.UTC(),
			RefreshToken:          issued.RefreshToken,
			RefreshTokenExpiresAt: issued.Session.ExpiresAt.UTC(),
		}
	}
	res := web.JSON(view).WithStatus(status).WithHeader("Cache-Control", "no-store")
	if issued.Session.ClientType == ClientWeb {
		res = c.WithAuthCookies(r, res, issued)
	}

	return res
}

// Rules: tip klijenta iz ugovora i ime uređaja do 100 znakova.
func (c *Client) Rules() validation.Rules {
	return validation.For(c,
		rule.Field(&c.Type,
			rule.Required.Message("Nedostaje tip klijenta."),
			rule.In(ClientWeb, ClientIOS, ClientAndroid).Message("Tip klijenta mora biti web, ios ili android."),
		),
		rule.Field(&c.DeviceName, rule.Max(100).Message("Ime uređaja može imati najviše :max znakova.")),
	)
}
