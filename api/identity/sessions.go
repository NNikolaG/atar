package identity

import (
	"bytes"
	"context"
	"errors"
	"net/http"
	"time"
	"uuid"

	laravel "go.laravel.com"
	"go.laravel.com/date"
	"go.laravel.com/db"
	"go.laravel.com/model"

	"app/models"
	"app/platform/problem"
)

// Trajanja iz odluke 0009.
const (
	AccessTokenTTL  = 15 * time.Minute
	IdleTimeout     = 60 * 24 * time.Hour  // odjava posle 60 dana nekorišćenja
	AbsoluteTimeout = 365 * 24 * time.Hour // ponovna prijava najkasnije posle godinu dana
	// RefreshGrace: drugo osvežavanje istim tokenom u ovom roku je trka dva taba, ne krađa.
	RefreshGrace = 30 * time.Second
	// lastUsedStep: last_used_at se upisuje najviše jednom u minuti, ne pri svakom zahtevu.
	lastUsedStep = time.Minute
)

// Tipovi klijenata iz ugovora (Client.type).
const (
	ClientWeb     = "web"
	ClientIOS     = "ios"
	ClientAndroid = "android"
)

// Razlozi opoziva sesije (kolona revoked_reason).
const (
	revokedLogout          = "logout"
	revokedByUser          = "revoked"
	revokedPasswordChanged = "password_changed"
	revokedPasswordReset   = "password_reset"
	revokedRefreshReuse    = "refresh_reuse"
)

var (
	ErrInvalidCredentials = problem.New(http.StatusUnauthorized, "invalid-credentials", "Pogrešan email ili lozinka")
	ErrUnauthenticated    = problem.New(http.StatusUnauthorized, "unauthenticated", "Nisi prijavljen")
	ErrInvalidRefresh     = problem.New(http.StatusUnauthorized, "invalid-refresh-token", "Sesija je istekla").WithDetail("Prijavi se ponovo.")
	ErrRefreshConflict    = problem.New(http.StatusConflict, "refresh-conflict", "Sesija je upravo osvežena")
	ErrCSRFHeaderMissing  = problem.New(http.StatusForbidden, "csrf-header-missing", "Nedostaje zaglavlje X-Noro-Client")
	ErrSessionNotFound    = problem.New(http.StatusNotFound, "not-found", "Nije pronađeno")
)

// Client je ko se prijavljuje (ugovor: Client).
type Client struct {
	Type       string  `json:"type"`
	DeviceName *string `json:"device_name"`
}

// Issued je rezultat prijave ili osvežavanja: korisnik, sesija i tokeni u čistom obliku.
// Tokeni se ne čuvaju nigde osim u odgovoru.
type Issued struct {
	User         models.User
	Session      models.UserSession
	AccessToken  string
	RefreshToken string
}

// startSession pravi novu sesiju za korisnika.
func startSession(ctx context.Context, user models.User, client Client) (*Issued, error) {
	now := date.Now(ctx)
	access, accessHash := newToken(prefixAccess)
	refresh, refreshHash := newToken(prefixRefresh)

	session := models.UserSession{
		UserID:           user.ID,
		ClientType:       client.Type,
		DeviceName:       client.DeviceName,
		AccessTokenHash:  accessHash,
		AccessExpiresAt:  now.Add(AccessTokenTTL),
		RefreshTokenHash: refreshHash,
		LastUsedAt:       now,
		ExpiresAt:        now.Add(AbsoluteTimeout),
	}
	if err := model.Create(ctx, &session); err != nil {
		return nil, err
	}

	return &Issued{User: user, Session: session, AccessToken: access, RefreshToken: refresh}, nil
}

// active su sesije koje nisu opozvane ni istekle.
func active(ctx context.Context) *model.Builder[models.UserSession] {
	now := date.Now(ctx)

	return model.Query[models.UserSession]().
		WhereNull("revoked_at").
		WhereGt("expires_at", now).
		WhereGt("last_used_at", now.Add(-IdleTimeout))
}

// AuthenticateToken nalazi sesiju i korisnika po pristupnom tokenu.
func AuthenticateToken(ctx context.Context, accessToken string) (*models.User, *models.UserSession, error) {
	now := date.Now(ctx)
	session, err := active(ctx).
		WhereEq("access_token_hash", hashToken(accessToken)).
		WhereGt("access_expires_at", now).
		First(ctx)
	if db.IsNotFound(err) {
		return nil, nil, ErrUnauthenticated
	}
	if err != nil {
		return nil, nil, err
	}

	user, err := model.Find[models.User](ctx, session.UserID)
	if err != nil {
		return nil, nil, err
	}

	if user.Suspended {
		return nil, nil, ErrUnauthenticated
	}
	// Povišena prava ne sme dobiti stara sesija pročitana neposredno pre opoziva.
	if user.Role == "superadmin" || len(user.Permissions()) > 0 {
		ok, err := active(ctx).WhereEq("id", session.ID).WhereEq("access_token_hash", hashToken(accessToken)).Exists(ctx)
		if err != nil {
			return nil, nil, err
		}
		if !ok {
			return nil, nil, ErrUnauthenticated
		}
	}

	if now.Sub(session.LastUsedAt) >= lastUsedStep {
		if err := model.Update(ctx, &session, db.Values{"last_used_at": now}); err != nil {
			laravel.Report(ctx, err) // zahtev ide dalje; ovo je samo evidencija
		}
	}

	return &user, &session, nil
}

// Refresh menja par tokena (rotacija, RFC 9700 4.14). Token za osvežavanje važi jednom.
func Refresh(ctx context.Context, refreshToken string, client Client) (*Issued, error) {
	h := hashToken(refreshToken)

	issued, err := db.TransactionValue(ctx, func(ctx context.Context) (*Issued, error) {
		now := date.Now(ctx)
		session, err := active(ctx).WhereEq("refresh_token_hash", h).LockForUpdate().First(ctx)
		if db.IsNotFound(err) {
			return nil, errNotCurrent
		}
		if err != nil {
			return nil, err
		}
		if session.ClientType != client.Type {
			return nil, ErrInvalidRefresh
		}

		access, accessHash := newToken(prefixAccess)
		refresh, refreshHash := newToken(prefixRefresh)
		err = model.Update(ctx, &session, db.Values{
			"access_token_hash":           accessHash,
			"access_expires_at":           now.Add(AccessTokenTTL),
			"refresh_token_hash":          refreshHash,
			"previous_refresh_token_hash": h,
			"rotated_at":                  now,
			"last_used_at":                now,
		})
		if err != nil {
			return nil, err
		}

		user, err := model.Find[models.User](ctx, session.UserID)
		if err != nil {
			return nil, err
		}

		if user.Suspended {
			return nil, ErrInvalidRefresh
		}
		return &Issued{User: user, Session: session, AccessToken: access, RefreshToken: refresh}, nil
	})
	if errors.Is(err, errNotCurrent) {
		return nil, refreshReuse(ctx, h)
	}

	return issued, err
}

var errNotCurrent = errors.New("identity: token za osvežavanje nije trenutni")

// refreshReuse odlučuje šta znači token koji nije trenutni: trka dva taba (409),
// krađa (opoziv sesije) ili prosto nevažeći token. Opoziv se upisuje u svojoj
// transakciji, pre nego što se vrati greška, da ga greška ne bi poništila.
func refreshReuse(ctx context.Context, h []byte) error {
	var outcome error
	err := db.Transaction(ctx, func(ctx context.Context) error {
		session, err := model.Query[models.UserSession]().
			WhereNull("revoked_at").
			WhereEq("previous_refresh_token_hash", h).
			LockForUpdate().
			First(ctx)
		if db.IsNotFound(err) {
			outcome = ErrInvalidRefresh
			return nil
		}
		if err != nil {
			return err
		}
		if session.RotatedAt != nil && date.Now(ctx).Sub(*session.RotatedAt) <= RefreshGrace {
			outcome = ErrRefreshConflict
			return nil
		}

		// Stari token je stigao posle roka: neko ga je sačuvao. Opoziva se cela sesija.
		outcome = ErrInvalidRefresh
		laravel.Report(ctx, errors.New("identity: ponovo upotrebljen token za osvežavanje, sesija opozvana"))

		return revoke(ctx, &session, revokedRefreshReuse)
	})
	if err != nil {
		return err
	}

	return outcome
}

func revoke(ctx context.Context, session *models.UserSession, reason string) error {
	return model.Update(ctx, session, db.Values{"revoked_at": date.Now(ctx), "revoked_reason": reason})
}

// Logout opoziva trenutnu sesiju.
func Logout(ctx context.Context, session *models.UserSession) error {
	return revoke(ctx, session, revokedLogout)
}

// ActiveSessions su aktivne sesije korisnika, najnovije prvo.
func ActiveSessions(ctx context.Context, userID int64) *model.Builder[models.UserSession] {
	return active(ctx).WhereEq("user_id", userID).Latest("created_at").Latest("public_id")
}

// RevokeSession opoziva jednu sesiju korisnika po javnom ID-u.
func RevokeSession(ctx context.Context, user *models.User, publicID string) (*models.UserSession, error) {
	id, err := uuid.Parse(publicID)
	if err != nil {
		return nil, ErrSessionNotFound
	}
	session, err := active(ctx).WhereEq("user_id", user.ID).WhereEq("public_id", id).First(ctx)
	if db.IsNotFound(err) {
		return nil, ErrSessionNotFound
	}
	if err != nil {
		return nil, err
	}

	return &session, revoke(ctx, &session, revokedByUser)
}

// RevokeOtherSessions: korisnik odjavljuje sve druge uređaje.
func RevokeOtherSessions(ctx context.Context, userID int64, current *models.UserSession) error {
	return revokeOtherSessions(ctx, userID, current, revokedByUser)
}

// revokeOtherSessions opoziva sve sesije korisnika osim date (nil: sve).
func revokeOtherSessions(ctx context.Context, userID int64, keep *models.UserSession, reason string) error {
	q := model.Query[models.UserSession]().WhereEq("user_id", userID).WhereNull("revoked_at")
	if keep != nil {
		q = q.WhereNe("id", keep.ID)
	}
	_, err := q.Update(ctx, db.Values{"revoked_at": date.Now(ctx), "revoked_reason": reason})

	return err
}

// IsCurrent kaže da li je sesija ona iz koje je stigao zahtev.
func IsCurrent(session, current *models.UserSession) bool {
	return current != nil && bytes.Equal(session.PublicID[:], current.PublicID[:])
}
