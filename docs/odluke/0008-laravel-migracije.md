# 0008: Šema kroz Laravel migracije pisane u SQL-u

Datum: 11. 12. 2026. Zamenjuje [0004](0004-sql-migracije.md).

**Kontekst:** Odluka 0004 je izabrala dbmate jer smo pretpostavili da migracije Laravel Go-a ne podržavaju PostGIS. Provera dokumentacije i koda okvira (v0.3.0) pokazala je da je slika drugačija:

- Migracija može da pokrene bilo koji SQL (`db.Exec`), pa PostGIS, pgmq i pg_cron rade.
- `laraveltest.RefreshDatabase` gradi test bazu samo iz migracija okvira. Sa dbmate-om bismo morali sami da pravimo test bazu.
- Graditelj šeme okvira za PostgreSQL pravi `bigserial`, `varchar(n)`, `timestamp without time zone` i `geometry` bez SRID-a, što se kosi sa našim pravilima za bazu.

**Odluka:** Laravel pokreće i beleži sve migracije (`go run . migrate`), a mi ih pišemo kao čist SQL u `api/database/migrations/sql/`. Aplikacija ih učitava sama, bez registrovanja. Graditelj šeme koristimo samo za tabele koje okvir isporučuje (sesije, keš, poslovi). dbmate i folder `db/` se uklanjaju; pravila su u `api/database/CLAUDE.md`.

**Posledice:**

- Testovi i `migrate:fresh` rade bez dodatnog koda.
- Šema je i dalje čist SQL. Ako okvir zamenimo, fajlovi iz `sql/` se prenose u drugi alat bez prepisivanja.
- Migracije idu samo unapred (okvir nema `down`).
- pg_cron postoji samo u bazi `atar`, pa se u test kopijama baze preskače (provera u SQL-u).
- Vlasnik šeme je `api/`. Python (`analysis/`, `processing/`) koristi bazu, ali je ne menja.
