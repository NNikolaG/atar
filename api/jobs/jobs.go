package jobs

import "app/identity"

// All su svi poslovi koje radnik reda ume da pokrene.
var All = []any{
	identity.SendPasswordResetLink{},
	MonitorParcel{},
}
