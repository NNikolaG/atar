package models

import "time"

// UserToken je jednokratni token iz emaila: reset lozinke ili potvrda emaila.
type UserToken struct {
	ID        int64
	UserID    int64
	Purpose   string
	TokenHash []byte
	Email     string
	ExpiresAt time.Time
	UsedAt    *time.Time
	CreatedAt time.Time
}
