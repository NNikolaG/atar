package models

import "slices"

const (
	ReadOverview      = "overview.read"
	ReadUsers         = "users.read"
	ReadSubscriptions = "subscriptions.read"
	ReadAudit         = "audit.read"
	RevokeSessions    = "sessions.revoke"
)

func (u User) Permissions() []string {
	permissions := []string{}
	if u.ReadOverview {
		permissions = append(permissions, ReadOverview)
	}
	if u.ReadUsers {
		permissions = append(permissions, ReadUsers)
	}
	if u.ReadSubscriptions {
		permissions = append(permissions, ReadSubscriptions)
	}
	if u.ReadAudit {
		permissions = append(permissions, ReadAudit)
	}
	if u.RevokeSessions {
		permissions = append(permissions, RevokeSessions)
	}
	return permissions
}

func (u User) Allows(permission string) bool {
	return !u.Suspended && u.EmailVerifiedAt != nil && (u.Role == "superadmin" || slices.Contains(u.Permissions(), permission))
}
