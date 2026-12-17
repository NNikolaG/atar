package identity

import (
	"context"
	"errors"
	"fmt"
	"strings"
	"time"

	"go.laravel.com/date"
	"go.laravel.com/db"
	"go.laravel.com/mail"
	"go.laravel.com/model"
	"go.laravel.com/queue"
	"go.laravel.com/rate"
	"go.laravel.com/validation"
	"go.laravel.com/web"

	"app/billing"
	"app/models"
)

// Config su podešavanja iz okruženja (services.New).
type Config struct {
	// WebURL je adresa veb aplikacije; linkovi iz emaila vode na nju.
	WebURL string
	// CookieSecure: kolačići sa prefiksom __Host- i atributom Secure. Isključuje se samo
	// za pregledače koji ne prihvataju Secure kolačiće na http://localhost (Safari).
	CookieSecure bool
}

const (
	passwordResetTTL     = 30 * time.Minute
	emailVerificationTTL = 48 * time.Hour
	purposePasswordReset = "password_reset"
	purposeEmailVerify   = "email_verification"
	purposeEmailChange   = "email_change"
	emailTaken           = "Ovaj email već ima nalog."
)

// NormalizeEmail: email se čuva i poredi malim slovima (kolona ima check).
func NormalizeEmail(email string) string {
	return strings.ToLower(strings.TrimSpace(email))
}

// Register pravi nalog i prvu sesiju, a link za potvrdu emaila stavlja u red.
func Register(ctx context.Context, cfg Config, ip, name, email, password string, client Client) (*Issued, error) {
	email = NormalizeEmail(email)
	if msg := WeakPasswordReason(password, name, email); msg != "" {
		return nil, invalid("password", msg)
	}
	if err := limit(ctx, "register:"+ip, rate.PerHour(10)); err != nil {
		return nil, err
	}

	taken, err := model.Query[models.User]().WhereEq("email", email).Exists(ctx)
	if err != nil {
		return nil, err
	}
	if taken {
		return nil, invalid("email", emailTaken)
	}

	hashed, err := HashPassword(password)
	if err != nil {
		return nil, err
	}

	issued, err := db.TransactionValue(ctx, func(ctx context.Context) (*Issued, error) {
		user := models.User{Role: "user", Name: strings.TrimSpace(name), Email: email, Password: hashed}
		if err := model.Create(ctx, &user); err != nil {
			return nil, err
		}
		if err := queueEmailVerification(ctx, cfg, user); err != nil {
			return nil, err
		}

		return startSession(ctx, user, client)
	})
	// Dve istovremene registracije istog emaila prođu proveru iznad; drugu zaustavlja
	// jedinstveni indeks na users.email.
	if db.IsUniqueViolation(err) {
		return nil, invalid("email", emailTaken)
	}
	if err != nil {
		return nil, err
	}

	return issued, nil
}

// Login proverava lozinku i pravi sesiju. Nepostojeći nalog i pogrešna lozinka daju
// istu grešku i traju isto (ASVS 6.3.8). Ograničenja (ASVS 6.3.1): 5 neuspeha u minuti
// po emailu i IP adresi, i 20 na sat po emailu, da napad sa mnogo adresa ne pogađa
// lozinku jednog naloga bez kraja.
func Login(ctx context.Context, ip, email, password string, client Client) (*Issued, error) {
	email = NormalizeEmail(email)
	limits := []struct {
		key   string
		limit rate.Limit
	}{
		{"login:" + email + "|" + ip, rate.PerMinute(5)},
		{"login-email:" + email, rate.PerHour(20)},
	}
	for _, l := range limits {
		if _, err := rate.Check(ctx, l.key, l.limit); err != nil {
			return nil, err
		}
	}

	user, err := model.Query[models.User]().WhereEq("email", email).First(ctx)
	found := err == nil
	if err != nil && !db.IsNotFound(err) {
		return nil, err
	}
	hash := dummyHash
	if found {
		hash = user.Password
	}
	if !CheckPassword(password, hash) || !found || user.Suspended {
		for _, l := range limits {
			if err := rate.Hit(ctx, l.key, l.limit); err != nil {
				return nil, err
			}
		}

		return nil, ErrInvalidCredentials
	}
	for _, l := range limits {
		_ = rate.Clear(ctx, l.key)
	}

	// Uskladi prijavu sa promenom prava i opozivom svih prethodnih sesija.
	return db.TransactionValue(ctx, func(ctx context.Context) (*Issued, error) {
		current, err := model.Query[models.User]().WhereEq("id", user.ID).LockForUpdate().First(ctx)
		if db.IsNotFound(err) {
			return nil, ErrInvalidCredentials
		}
		if err != nil {
			return nil, err
		}
		if current.Suspended || current.Password != user.Password || current.Email != email {
			return nil, ErrInvalidCredentials
		}
		return startSession(ctx, current, client)
	})
}

// ChangePassword menja lozinku uz trenutnu; podrazumevano odjavljuje druge uređaje (ASVS 7.4.3).
func ChangePassword(ctx context.Context, user *models.User, current *models.UserSession, currentPassword, password string, signOutOthers bool) error {
	key := fmt.Sprintf("password-change:%d", user.ID)
	limitPerMinute := rate.PerMinute(5)
	if _, err := rate.Check(ctx, key, limitPerMinute); err != nil {
		return err
	}
	if !CheckPassword(currentPassword, user.Password) {
		if err := rate.Hit(ctx, key, limitPerMinute); err != nil {
			return err
		}

		return invalid("current_password", "Trenutna lozinka nije tačna.")
	}
	if msg := WeakPasswordReason(password, user.Name, user.Email); msg != "" {
		return invalid("password", msg)
	}

	hashed, err := HashPassword(password)
	if err != nil {
		return err
	}

	return db.Transaction(ctx, func(ctx context.Context) error {
		if err := model.Update(ctx, user, db.Values{"password": hashed}); err != nil {
			return err
		}
		// Link za reset poslat pre promene više ne sme da važi (OWASP Forgot Password).
		if _, err := model.Query[models.UserToken]().WhereEq("user_id", user.ID).WhereEq("purpose", purposePasswordReset).Delete(ctx); err != nil {
			return err
		}
		if signOutOthers {
			return revokeOtherSessions(ctx, user.ID, current, revokedPasswordChanged)
		}

		return nil
	})
}

// DeleteAccount trajno briše nalog uz trenutnu lozinku. Parcele, upozorenja, sesije,
// tokeni i pretplate idu kaskadno iz baze, pa ukradena sesija bez lozinke ne briše ništa.
// Potvrda ide na adresu naloga, da vlasnik sazna i za brisanje koje nije sam pokrenuo.
func DeleteAccount(ctx context.Context, user *models.User, password string) error {
	key := fmt.Sprintf("account-delete:%d", user.ID)
	limitPerMinute := rate.PerMinute(5)
	if _, err := rate.Check(ctx, key, limitPerMinute); err != nil {
		return err
	}
	if !CheckPassword(password, user.Password) {
		if err := rate.Hit(ctx, key, limitPerMinute); err != nil {
			return err
		}

		return invalid("password", "Lozinka nije tačna.")
	}

	return db.Transaction(ctx, func(ctx context.Context) error {
		if err := LockAccess(ctx); err != nil {
			return err
		}
		if err := KeepSuperadmin(ctx, user.ID); err != nil {
			return err
		}
		if _, err := model.Query[models.User]().WhereEq("id", user.ID).Delete(ctx); err != nil {
			return err
		}

		return mail.To(*user).Queue(ctx, mail.Message{
			Subject: "Noro nalog je obrisan",
			Text: fmt.Sprintf("Zdravo %s,\n\ntvoj Noro nalog je obrisan, zajedno sa parcelama i upozorenjima. "+
				"Ako ga nisi ti obrisao, odmah promeni lozinku na emailu i javi nam se odgovorom na ovu poruku.\n\nNoro",
				user.Name),
		})
	})
}

// RequestEmailChange šalje link na novu adresu i obaveštenje na staru. Adresa se menja tek
// kad se link otvori, pa greška u kucanju ne zaključa nalog na adresu koju niko ne čita.
func RequestEmailChange(ctx context.Context, cfg Config, user *models.User, email, password string) error {
	if err := limit(ctx, fmt.Sprintf("email-change:%d", user.ID), rate.PerHour(10)); err != nil {
		return err
	}
	if !CheckPassword(password, user.Password) {
		return invalid("password", "Lozinka nije tačna.")
	}
	email = NormalizeEmail(email)
	if email == user.Email {
		return invalid("email", "To je već email ovog naloga.")
	}
	taken, err := model.Query[models.User]().WhereEq("email", email).Exists(ctx)
	if err != nil {
		return err
	}
	if taken {
		return invalid("email", emailTaken)
	}

	return db.Transaction(ctx, func(ctx context.Context) error {
		token, err := issueUserToken(ctx, *user, purposeEmailChange, email, emailVerificationTTL)
		if err != nil {
			return err
		}
		err = mail.To(mail.Address{Name: user.Name, Email: email}).Queue(ctx, mail.Message{
			Subject: "Potvrdi novi email za Noro",
			Text: fmt.Sprintf("Zdravo %s,\n\npotvrdi da je ovo nova adresa tvog Noro naloga otvaranjem ovog linka (važi 48 sati):\n%s/verify-email?token=%s\n\n"+
				"Do potvrde nalog i upozorenja ostaju na staroj adresi.\n\nNoro",
				user.Name, cfg.WebURL, token),
		})
		if err != nil {
			return err
		}

		return mail.To(*user).Queue(ctx, mail.Message{
			Subject: "Zahtev za promenu emaila na Noro nalogu",
			Text: fmt.Sprintf("Zdravo %s,\n\nza tvoj Noro nalog zatražena je promena emaila na %s. Adresa se menja tek kad se otvori link poslat na nju.\n\n"+
				"Ako to nisi bio ti, neko zna tvoju lozinku: odmah je promeni na %s/forgot-password.\n\nNoro",
				user.Name, email, cfg.WebURL),
		})
	})
}

// confirmEmailChange prebacuje nalog na adresu iz linka. Linkovi poslati na staru adresu
// (reset lozinke, potvrda) posle toga ne važe, jer važe samo za adresu na koju su poslati.
func confirmEmailChange(ctx context.Context, token string) error {
	return db.Transaction(ctx, func(ctx context.Context) error {
		t, user, err := useUserToken(ctx, token, purposeEmailChange)
		if err != nil {
			return err
		}
		err = model.Update(ctx, user, db.Values{"email": t.Email, "email_verified_at": date.Now(ctx)})
		if db.IsUniqueViolation(err) {
			return invalid("token", "Ovu adresu je u međuvremenu zauzeo drugi nalog.")
		}
		if err != nil {
			return err
		}
		return billing.StartTrial(ctx, user)
	})
}

// RequestPasswordReset stavlja u red slanje linka za novu lozinku. Uvek uspeva, a
// nalog se traži tek u poslu, pa ni odgovor ni vreme odgovora ne otkrivaju da li postoji.
func RequestPasswordReset(ctx context.Context, cfg Config, ip, email string) error {
	if err := limit(ctx, "password-forgot:"+ip, rate.PerHour(20)); err != nil {
		return err
	}
	email = NormalizeEmail(email)
	// Novi link za isti email najviše jednom u minuti; višak se tiho odbacuje.
	if _, err := rate.Attempt(ctx, "password-forgot-email:"+email, rate.PerMinute(1)); err != nil {
		var tooMany *rate.TooManyAttemptsError
		if errors.As(err, &tooMany) {
			return nil
		}
		return err
	}
	_, err := queue.Dispatch(ctx, SendPasswordResetLink{Email: email, WebURL: cfg.WebURL})

	return err
}

// SendPasswordResetLink je posao koji nalazi nalog i šalje mu link za novu lozinku.
type SendPasswordResetLink struct {
	Email  string
	WebURL string
}

func (SendPasswordResetLink) JobName() string { return "identity.send-password-reset-link" }

func (SendPasswordResetLink) JobOptions() queue.Options {
	return queue.Options{Tries: 3, Backoff: []time.Duration{10 * time.Second, time.Minute}}
}

func (j SendPasswordResetLink) Handle(ctx context.Context) error {
	user, err := model.Query[models.User]().WhereEq("email", j.Email).First(ctx)
	if db.IsNotFound(err) {
		return nil
	}
	if err != nil {
		return err
	}

	return db.Transaction(ctx, func(ctx context.Context) error {
		if user.Suspended {
			return nil
		}
		token, err := issueUserToken(ctx, user, purposePasswordReset, user.Email, passwordResetTTL)
		if err != nil {
			return err
		}

		return mail.To(user).Queue(ctx, mail.Message{
			Subject: "Nova lozinka za Noro",
			Text: fmt.Sprintf("Zdravo %s,\n\nza novu lozinku otvori ovaj link (važi 30 minuta):\n%s/reset-password?token=%s\n\n"+
				"Ako nisi tražio novu lozinku, ignoriši ovu poruku; stara lozinka i dalje važi.\n\nNoro",
				user.Name, j.WebURL, token),
		})
	})
}

// ResetPassword postavlja novu lozinku uz token iz emaila i gasi sve sesije.
func ResetPassword(ctx context.Context, ip, token, password string) error {
	if err := limit(ctx, "password-reset:"+ip, rate.PerHour(20)); err != nil {
		return err
	}

	return db.Transaction(ctx, func(ctx context.Context) error {
		t, user, err := useUserToken(ctx, token, purposePasswordReset)
		if err != nil {
			return err
		}
		if t.Email != user.Email {
			return invalidToken()
		}
		if msg := WeakPasswordReason(password, user.Name, user.Email); msg != "" {
			return invalid("password", msg)
		}
		hashed, err := HashPassword(password)
		if err != nil {
			return err
		}
		if err := model.Update(ctx, user, db.Values{"password": hashed}); err != nil {
			return err
		}

		return revokeOtherSessions(ctx, user.ID, nil, revokedPasswordReset)
	})
}

// SendEmailVerification ponovo šalje link za potvrdu; najviše jednom u minuti.
func SendEmailVerification(ctx context.Context, cfg Config, user *models.User) error {
	if user.EmailVerifiedAt != nil {
		return nil
	}
	if err := limit(ctx, fmt.Sprintf("email-verification:%d", user.ID), rate.PerMinute(1)); err != nil {
		return err
	}
	return db.Transaction(ctx, func(ctx context.Context) error {
		return queueEmailVerification(ctx, cfg, *user)
	})
}

// queueEmailVerification izdaje token i stavlja mejl u red. Mejl se šalje tek kad se
// transakcija potvrdi (Laravel čeka commit), a red ga ponovo šalje ako dostava ne uspe.
func queueEmailVerification(ctx context.Context, cfg Config, user models.User) error {
	token, err := issueUserToken(ctx, user, purposeEmailVerify, user.Email, emailVerificationTTL)
	if err != nil {
		return err
	}

	return mail.To(user).Queue(ctx, mail.Message{
		Subject: "Potvrdi email za Noro",
		Text: fmt.Sprintf("Zdravo %s,\n\npotvrdi email otvaranjem ovog linka (važi 48 sati):\n%s/verify-email?token=%s\n\n"+
			"Dok ne potvrdiš email, upozorenja o promenama na parcelama ne stižu na ovu adresu.\n\nNoro",
			user.Name, cfg.WebURL, token),
	})
}

// VerifyEmail potvrđuje email tokenom iz linka. Link važi samo za adresu na koju je poslat.
func VerifyEmail(ctx context.Context, ip, token string) error {
	if err := limit(ctx, "email-verify:"+ip, rate.PerHour(30)); err != nil {
		return err
	}
	if strings.HasPrefix(token, prefixEmailChange) {
		return confirmEmailChange(ctx, token)
	}

	return db.Transaction(ctx, func(ctx context.Context) error {
		t, user, err := useUserToken(ctx, token, purposeEmailVerify)
		if err != nil {
			return err
		}
		if t.Email != user.Email {
			return invalidToken()
		}
		if user.EmailVerifiedAt != nil {
			return nil
		}

		if err := model.Update(ctx, user, db.Values{"email_verified_at": date.Now(ctx)}); err != nil {
			return err
		}

		// Probni period počinje kad nalog ima pravu adresu, na koju stižu upozorenja.
		return billing.StartTrial(ctx, user)
	})
}

// issueUserToken pravi novi jednokratni token i briše prethodne iste namene.
func issueUserToken(ctx context.Context, user models.User, purpose, email string, ttl time.Duration) (string, error) {
	token, h := newToken(map[string]string{purposePasswordReset: prefixPasswordReset, purposeEmailVerify: prefixEmailVerify, purposeEmailChange: prefixEmailChange}[purpose])
	err := db.Transaction(ctx, func(ctx context.Context) error {
		if _, err := model.Query[models.UserToken]().WhereEq("user_id", user.ID).WhereEq("purpose", purpose).Delete(ctx); err != nil {
			return err
		}

		return model.Create(ctx, &models.UserToken{
			UserID: user.ID, Purpose: purpose, TokenHash: h, Email: email,
			ExpiresAt: date.Now(ctx).Add(ttl),
		})
	})

	return token, err
}

// useUserToken nalazi važeći token i označava ga iskorišćenim.
func useUserToken(ctx context.Context, token, purpose string) (*models.UserToken, *models.User, error) {
	t, err := model.Query[models.UserToken]().
		WhereEq("token_hash", hashToken(token)).
		WhereEq("purpose", purpose).
		WhereNull("used_at").
		WhereGt("expires_at", date.Now(ctx)).
		LockForUpdate().
		First(ctx)
	if db.IsNotFound(err) {
		return nil, nil, invalidToken()
	}
	if err != nil {
		return nil, nil, err
	}
	if err := model.Update(ctx, &t, db.Values{"used_at": date.Now(ctx)}); err != nil {
		return nil, nil, err
	}
	user, err := model.Find[models.User](ctx, t.UserID)
	if err != nil {
		return nil, nil, err
	}

	if user.Suspended {
		return nil, nil, invalidToken()
	}
	return &t, &user, nil
}

func invalidToken() error {
	return invalid("token", "Link je neispravan ili je istekao. Zatraži novi.")
}

// limit broji pokušaj; prekoračenje je *rate.TooManyAttemptsError (429 sa Retry-After).
func limit(ctx context.Context, key string, l rate.Limit) error {
	_, err := rate.Attempt(ctx, key, l)

	return err
}

// invalid je greška validacije jednog polja (422 validation-failed).
func invalid(field, message string) error {
	return &web.InputError{Fields: validation.Errors{{Field: field, Messages: []string{message}}}}
}
