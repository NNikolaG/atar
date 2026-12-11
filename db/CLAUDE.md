# db/: šema baze

PostgreSQL 18 sa PostGIS, pgmq i pg_cron (image: `infra/postgres/`). Ovo je jedino mesto gde se menja šema (`docs/odluke/0004-sql-migracije.md`).

## Komande (iz korena repoa)

```
make up                              # baza mora da radi
make migrate-new name=create_parcels # nova migracija u db/migrations/
make migrate                         # primeni sve; ažurira db/schema.sql
make psql
```

## Struktura

```
db/
├── migrations/   # dbmate: <timestamp>_<opis>.sql, sa -- migrate:up i -- migrate:down
├── functions/    # SQL funkcije i pogledi po domenu: parcels.sql, alerts.sql ...
└── schema.sql    # generiše dbmate posle migracije; ne menja se ručno, ide u git
```

Funkcije se pišu u `functions/<domen>.sql` kao `create or replace`, a u bazu ulaze kroz migraciju koja ih učita (kopija sadržaja u migraciji). Tako se u `functions/` uvek vidi trenutna verzija, a u `migrations/` istorija.

## Pravila

1. **Migracija se ne menja kad je u `main` grani.** Ispravka je nova migracija.
2. **Svaka migracija ima `migrate:down`** koji je stvarno vraća.
3. **Nazivi:** mala slova, `snake_case`, tabele u množini (`parcels`, `alert_detectors`), kolone u jednini.
4. **Ključevi:** `id bigint generated always as identity primary key`; za API `public_id uuid not null default uuidv7() unique`. Interni `id` ne izlazi iz baze.
5. **Tipovi:** `timestamptz` (nikad `timestamp`), `text` umesto `varchar(n)` uz `check` kad treba ograničenje, `numeric` za novac, `jsonb` samo za stvarno nestrukturisane podatke.
6. **Svaka tabela:** `created_at timestamptz not null default now()`, `updated_at` gde se red menja.
7. **Indeksi:** na svakom stranom ključu; GiST na svakoj geometriji; delimični indeksi za česte filtere (npr. samo aktivne parcele).
8. **Ograničenja u bazi, ne samo u kodu:** `not null`, `check`, `unique`, strani ključevi sa jasnim `on delete`.
9. **Geometrija:** `geometry(MultiPolygon, 4326)`; ulaz kroz funkciju koja radi `ST_MakeValid` i `ST_Multi`; površina preko `::geography`.
10. **Vremenske serije** (`observations`): particionisanje po mesecu, od prve migracije te tabele.
11. **Redovi poslova:** samo pgmq (`pgmq.send`, `pgmq.read`, `pgmq.archive`); poruka `{type, version, payload}`.
12. **Velike izmene na tabelama sa podacima:** `create index concurrently`, nova kolona bez `default` koji prepisuje tabelu, popunjavanje u serijama.

Prava pristupa proverava API; RLS se ne koristi dok baza ima samo jednog klijenta (API).
