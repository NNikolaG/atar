package commands

import (
	"context"
	"errors"
	"flag"
	"fmt"
	"time"

	"go.laravel.com/console"
	"go.laravel.com/db"
	"go.laravel.com/model"

	"app/billing"
	"app/identity"
	"app/models"
)

// GrantPlan daje nalogu paket mimo naplate u aplikaciji: firme i opštine koje plaćaju
// fakturom, poklon, probni korisnici. Pretplata se dodaje uz postojeće; važi najbolji paket.
type GrantPlan struct {
	email string
	plan  string
	until string
}

func (*GrantPlan) Name() string { return "billing:grant" }
func (*GrantPlan) Description() string {
	return "Daj nalogu paket (faktura, poklon), bez naplate u aplikaciji"
}

func (g *GrantPlan) Flags(flags *flag.FlagSet) {
	flags.StringVar(&g.email, "email", "", "Email naloga")
	flags.StringVar(&g.plan, "plan", "", "Kod paketa iz tabele plans (npr. cuvar)")
	flags.StringVar(&g.until, "until", "", "Poslednji dan važenja, YYYY-MM-DD (prazno: bez kraja)")
}

func (g *GrantPlan) Run(ctx context.Context, c *console.Console) error {
	if g.email == "" || g.plan == "" {
		return errors.New("navedi --email i --plan")
	}
	var until *time.Time
	if g.until != "" {
		day, err := time.Parse(time.DateOnly, g.until)
		if err != nil {
			return fmt.Errorf("--until mora biti datum YYYY-MM-DD: %w", err)
		}
		end := day.AddDate(0, 0, 1)
		until = &end
	}
	user, err := model.Query[models.User]().WhereEq("email", identity.NormalizeEmail(g.email)).First(ctx)
	if db.IsNotFound(err) {
		return fmt.Errorf("nema naloga %s", g.email)
	}
	if err != nil {
		return err
	}
	if err := billing.Grant(ctx, user.ID, g.plan, until); err != nil {
		return err
	}
	c.Successf("Nalog %s ima paket %s.", user.Email, g.plan)

	return nil
}
