package models

import (
	"time"
	"uuid"
)

// UserSession je prijava na jednom uređaju (odluka 0009). Tokeni su samo SHA-256 hash.
type UserSession struct {
	ID                       int64      `json:"-"`
	PublicID                 uuid.UUID  `json:"id" db:",default"`
	UserID                   int64      `json:"-"`
	ClientType               string     `json:"client_type"`
	DeviceName               *string    `json:"device_name"`
	AccessTokenHash          []byte     `json:"-"`
	AccessExpiresAt          time.Time  `json:"-"`
	RefreshTokenHash         []byte     `json:"-"`
	PreviousRefreshTokenHash []byte     `json:"-"`
	RotatedAt                *time.Time `json:"-"`
	LastUsedAt               time.Time  `json:"last_used_at"`
	ExpiresAt                time.Time  `json:"expires_at"`
	RevokedAt                *time.Time `json:"-"`
	RevokedReason            *string    `json:"-"`
	CreatedAt                time.Time  `json:"created_at"`
	UpdatedAt                time.Time  `json:"-"`
}
