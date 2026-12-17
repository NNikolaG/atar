package models

import (
	"context"
	"strconv"
	"time"
	"uuid"

	"go.laravel.com/auth"
	"go.laravel.com/mail"
)

// User: interni ID ne izlazi iz baze, klijent vidi samo PublicID.
type User struct {
	Suspended         bool       `json:"suspended"`
	ReadOverview      bool       `json:"-"`
	ReadUsers         bool       `json:"-"`
	ReadSubscriptions bool       `json:"-"`
	ReadAudit         bool       `json:"-"`
	RevokeSessions    bool       `json:"-"`
	Role              string     `json:"role" db:",default"`
	ID                int64      `json:"-"`
	PublicID          uuid.UUID  `json:"id" db:",default"`
	Name              string     `json:"name"`
	Email             string     `json:"email"`
	EmailVerifiedAt   *time.Time `json:"email_verified_at"`
	Password          string     `json:"-"`
	RememberToken     *string    `json:"-"`
	CreatedAt         time.Time  `json:"created_at"`
	UpdatedAt         time.Time  `json:"updated_at"`
}

func (u User) AuthIdentifier() string {
	return strconv.FormatInt(u.ID, 10)
}

func (u User) AuthPassword() string {
	return u.Password
}

func (u User) AuthRememberToken() string {
	if u.RememberToken == nil {
		return ""
	}

	return *u.RememberToken
}

func (u User) MailAddress() mail.Address {
	return mail.Address{Name: u.Name, Email: u.Email}
}

func CurrentUser(ctx context.Context) *User {
	return auth.User[User](ctx)
}
