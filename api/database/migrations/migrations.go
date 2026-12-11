package migrations

import "go.laravel.com/db"

// All su sve migracije: tabele okvira (graditelj šeme) i naše iz sql/.
// Laravel ih pokreće po imenu, bez obzira na redosled u listi.
var All = append([]db.Migration{
	{Name: "0001_01_01_000000_create_sessions_table", Run: createSessionsTable},
	{Name: "0001_01_01_000001_create_cache_table", Run: createCacheTable},
	{Name: "0001_01_01_000002_create_jobs_table", Run: createJobsTable},
}, sqlMigrations()...)
