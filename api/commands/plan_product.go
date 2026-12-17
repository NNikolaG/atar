package commands

import (
	"context"
	"errors"
	"flag"

	"go.laravel.com/console"

	"app/billing"
)

// PlanProduct vezuje šifru proizvoda kod izvora naplate (Paddle cena pri_..., proizvod u
// prodavnici) za paket. Šifre se razlikuju po okruženju (Paddle sandbox i live), pa se upisuju
// ovom komandom u svakom okruženju, a ne migracijom.
type PlanProduct struct {
	source  string
	plan    string
	product string
}

func (*PlanProduct) Name() string { return "billing:product" }
func (*PlanProduct) Description() string {
	return "Veži šifru proizvoda izvora naplate (npr. Paddle cenu) za paket"
}

func (p *PlanProduct) Flags(flags *flag.FlagSet) {
	flags.StringVar(&p.source, "source", "", "Izvor: paddle, app_store ili google_play")
	flags.StringVar(&p.plan, "plan", "", "Kod paketa iz tabele plans (npr. cuvar)")
	flags.StringVar(&p.product, "product", "", "Šifra kod izvora (npr. pri_01...)")
}

func (p *PlanProduct) Run(ctx context.Context, c *console.Console) error {
	if p.source == "" || p.plan == "" || p.product == "" {
		return errors.New("navedi --source, --plan i --product")
	}
	if err := billing.LinkProduct(ctx, p.source, p.plan, p.product); err != nil {
		return err
	}
	c.Successf("%s %s je paket %s.", p.source, p.product, p.plan)

	return nil
}
