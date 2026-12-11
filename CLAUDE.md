# Atar: uputstvo za agente

Atar prati parcele iz satelita i javlja vlasniku kad se na njima nešto promeni (seča, krčenje, požar). Proizvod i redosled rada: `docs/plan-proizvoda.md`. Tehnička arhitektura, domeni i pravila: `docs/arhitektura.md`; slojevi API-ja i izvori podataka: `docs/api-arhitektura.md`. Donete odluke: `docs/odluke/`.

Pre rada u nekom folderu pročitaj njegov `CLAUDE.md`. Svaki folder je zaseban projekat sa svojim alatima.

## Mapa repoa

| Folder | Šta je | Status |
| --- | --- | --- |
| `analysis/` | Faza 0: provera algoritma na poznatim sečama (Python, uv) | Aktivno |
| `web/` | Angular 22 veb aplikacija | Osnova postavljena, design language u radu |
| `infra/` | Docker Compose: PostgreSQL (PostGIS, pgmq, pg_cron), RustFS (S3), TiTiler | Radi lokalno |
| `db/` | Šema baze: SQL migracije (dbmate) i SQL funkcije | Osnova postavljena |
| `contracts/` | `openapi.yaml`, ugovor API-ja za sve klijente | Osnova postavljena |

Folderi `api/` (faza 1), `ios/` i `android/` (faza 2) i `processing/` (sopstvena obrada) još ne postoje. Prave se kad dođe njihova faza, po standardu iz `docs/arhitektura.md`, deo "Standardi po folderu".

## Pravila za sve

1. **Granice foldera.** Folderi ne uvoze kod jedni od drugih. Razgovaraju samo preko HTTP API-ja (`contracts/openapi.yaml`) i baze (`db/`).
2. **Ugovor prvo.** Nova ili izmenjena ruta API-ja počinje izmenom `contracts/openapi.yaml`, pa tek onda kod u `api/` i klijentima.
3. **Šema samo kroz `db/migrations/`.** Niko ne menja bazu ručno niti kroz ORM migracije okvira.
4. **Jezik.** Kod, identifikatori, tabele, kolone i rute su na engleskom. Dokumentacija, `CLAUDE.md` fajlovi, commit poruke i tekst koji vidi korisnik su na srpskom (latinica).
5. **Svaki folder po standardu svog ekosistema.** Angular po Angular style guide-u, Python po uv i ruff konvencijama, SQL po pravilima iz `db/CLAUDE.md`. Ne prenosi navike iz jednog foldera u drugi. Domeni iz `docs/arhitektura.md` su zajednički rečnik (isti nazivi pojmova), a kako se kod deli unutar foldera određuje standard tog foldera.
6. **Tajne.** Ništa iz `.env` ne ide u git; primeri idu u `.env.example`.
7. **Javni repo.** Repo je javno vidljiv, ali nije otvorenog koda (`LICENSE`). Ne commituj podatke korisnika, ključeve ni kupljene snimke.
8. **Commit.** Mali commitovi, poruka na srpskom u imperativu ("Dodaj ...", "Ispravi ..."). Promene koje vide korisnici beleže se u `CHANGELOG.md`.

## Komande (iz korena)

```
make up        # baza, S3, TiTiler
make migrate   # primeni db/migrations
make psql      # konzola baze
make web       # Angular dev server na http://localhost:4200
make down      # zaustavi sve
```
