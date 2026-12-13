# api/database/: šema baze

PostgreSQL 18 sa PostGIS, pgmq i pg_cron (image: `../../infra/postgres/`). Ovo je jedino mesto gde se menja šema (`../../docs/odluke/0008-laravel-migracije.md`). Laravel pokreće i beleži migracije, a mi ih pišemo kao čist SQL.

## Komande (iz korena repoa)

```
make up                              # baza mora da radi
make migrate-new name=create_parcels # prazan fajl u migrations/sql/
make migrate                         # primeni nove migracije
make migrate-fresh                   # samo lokalno: obriši sve i primeni ispočetka
make psql
```

## Struktura

```
database/
├── migrations/
│   ├── sql/              # naše migracije: <yyyy_mm_dd_hhmmss>_<opis>.sql, učitavaju se same
│   ├── sql.go            # učitava sql/ i predaje ih Laravel-u
│   ├── migrations.go     # All: tabele okvira + sql/
│   └── 0001_01_01_*.go   # tabele okvira (users, sessions, cache, jobs), iz šablona
├── functions/            # SQL funkcije i pogledi po domenu: parcels.sql, alerts.sql ...
├── schema/               # mesto za schema:dump (još se ne koristi)
├── factories/, seeders/
```

Funkcije se pišu u `functions/<domen>.sql` kao `create or replace`, a u bazu ulaze kroz migraciju (kopija sadržaja u novom fajlu u `sql/`). Tako se u `functions/` uvek vidi trenutna verzija, a u `sql/` istorija.

## Zašto SQL, a ne graditelj šeme okvira

Graditelj šeme u Laravel Go v0.3.0 za PostgreSQL pravi `bigserial`, `varchar(n)`, `timestamp without time zone` i `geometry` bez tipa i SRID-a. Sve to krši pravila ispod. Graditelj ostaje samo za tabele koje okvir sam isporučuje.

## Pravila

1. **Migracije idu samo unapred.** Laravel nema `down` ni rollback. Ispravka je nova migracija; migracija koja je u `main` grani se ne menja i ne preimenuje (ime je ključ u tabeli `migrations`).
2. **Prazan fajl se odbija** pri `migrate`, da se ne bi upisao kao izvršen pre nego što je napisan.
3. **Svaka migracija je u transakciji.** Za `create index concurrently` i slično, prvi red fajla je `-- no-transaction`, a SQL mora biti bezbedan za ponovno pokretanje (`if not exists`).
4. **pg_cron postoji samo u bazi `noro`** (`cron.database_name`). Testovi rade nad kopijama (`noro_test_1`, ...), pa sve što dira pg_cron ide u `do` blok sa proverom `current_database() = current_setting('cron.database_name', true)`.
5. **Nazivi:** mala slova, `snake_case`, tabele u množini (`parcels`, `alert_detectors`), kolone u jednini.
6. **Ključevi:** `id bigint generated always as identity primary key`; za API `public_id uuid not null default uuidv7() unique`. Interni `id` ne izlazi iz baze.
7. **Tipovi:** `timestamptz` (nikad `timestamp`), `text` umesto `varchar(n)` uz `check` kad treba ograničenje, `numeric` za novac, `jsonb` samo za stvarno nestrukturisane podatke.
8. **Svaka tabela:** `created_at timestamptz not null default now()`, `updated_at` gde se red menja.
9. **Indeksi:** na svakom stranom ključu; GiST na svakoj geometriji; delimični indeksi za česte filtere (npr. samo aktivne parcele).
10. **Ograničenja u bazi, ne samo u kodu:** `not null`, `check`, `unique`, strani ključevi sa jasnim `on delete`.
11. **Geometrija:** `geometry(MultiPolygon, 4326)`; ulaz kroz funkciju koja radi `ST_MakeValid` i `ST_Multi`; površina preko `::geography`.
12. **Vremenske serije** (`observations`): particionisanje po godini, od prve migracije te tabele (odluka `../../docs/odluke/0013-detektor-u-go.md`). Particiju za sledeću godinu pravi raspored.
13. **Redovi poslova:** poslovi API-ja su u Laravel tabeli `jobs` (odluka `../../docs/odluke/0010-red-poslova.md`) i SQL ih ne dira. pgmq (`pgmq.send`, `pgmq.read`, `pgmq.archive`, poruka `{type, version, payload}`) je samo za razmenu sa Python obradom.
14. **Velike izmene na tabelama sa podacima:** `create index concurrently`, nova kolona bez `default` koji prepisuje tabelu, popunjavanje u serijama.
15. **`migrate:fresh` samo lokalno.** Briše sve tabele u bazi, i one koje nije napravila migracija.
16. **`?` u SQL-u.** Migracije se šalju bazi tačno kako su napisane (`ExecContext`), pa `?` u komentaru ili jsonb operatoru ne smeta. U upitima iz Go-a (`db.Select`, `db.Exec`, modeli) Laravel svaki `?` van navodnika pretvara u parametar, pa jsonb `?` tamo mora da se piše `??`. SQL funkcije iz `functions/` nemaju taj problem, jer ulaze kroz migraciju.

Prava pristupa proverava API; RLS se ne koristi dok baza ima samo jednog klijenta (API). Python (`analysis/`, kasnije `processing/`) čita i piše u istu bazu, ali šemu ne menja.
