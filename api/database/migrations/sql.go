package migrations

import (
	"context"
	"embed"
	"fmt"
	"io/fs"
	"path"
	"strings"

	"go.laravel.com/db"
)

// Naše migracije su čist SQL u sql/<yyyy_mm_dd_hhmmss>_<opis>.sql. Graditelj šeme
// okvira pravi bigserial, varchar, timestamp bez zone i geometry bez SRID-a, što
// krši pravila iz database/CLAUDE.md, pa ga koristimo samo za tabele okvira.

//go:embed sql/*.sql
var sqlFiles embed.FS

// noTransaction je oznaka u prvom redu fajla za migracije koje ne smeju u
// transakciju, npr. create index concurrently.
const noTransaction = "-- no-transaction"

// sqlMigrations učitava sve fajlove iz sql/; Laravel ih pokreće po imenu.
func sqlMigrations() []db.Migration {
	names, err := fs.Glob(sqlFiles, "sql/*.sql")
	if err != nil {
		panic(err)
	}

	migrations := make([]db.Migration, 0, len(names))
	for _, name := range names {
		body, err := sqlFiles.ReadFile(name)
		if err != nil {
			panic(err)
		}
		query := string(body)

		migrations = append(migrations, db.Migration{
			Name: strings.TrimSuffix(path.Base(name), ".sql"),
			Run: func(ctx context.Context) error {
				// Prazan fajl bi se upisao kao izvršen, pa se kasnije izmene ne bi primenile.
				if strings.TrimSpace(query) == "" {
					return fmt.Errorf("%s je prazna migracija", name)
				}
				// ExecContext šalje SQL kako je napisan. db.Exec bi svaki ? pretvorio u $n,
				// i u komentarima i u telima funkcija ($$ ... $$).
				_, err := db.From(ctx).ExecContext(ctx, query)
				return err
			},
			NoTransaction: strings.HasPrefix(query, noTransaction),
		})
	}

	return migrations
}
