# infra/: Docker i deploy

Standard: [Compose specifikacija](https://compose-spec.io/). Komande se pokreću iz korena repoa preko `Makefile`-a.

| Servis | Image | Port | Napomena |
| --- | --- | --- | --- |
| `postgres` | `postgres/Dockerfile` (PostgreSQL 18 + PostGIS + pgmq + pg_cron) | 5432 | Polazi od višearhitekturnog `postgres:18`, jer `postgis/postgis` postoji samo za amd64 |
| `migrate` | `ghcr.io/amacneil/dbmate` | — | Profil `tools`; pokreće se sa `make migrate` |
| `s3` | `rustfs/rustfs` | 9000, konzola 9001 | Vidi `docs/odluke/0007-rustfs.md` |
| `titiler` | `ghcr.io/developmentseed/titiler` | 8081 | Pločice iz COG-a sa S3 |

Pravila:

1. Svaki image ima zaključanu verziju (bez `latest`).
2. Image-i moraju da rade na `linux/arm64` i `linux/amd64`.
3. Podešavanja samo kroz promenljive okruženja; primer je `.env.example`, a pravi `.env` ne ide u git.
4. Novi servis (npr. `api` u fazi 1) dobija healthcheck i ulazi u `make up`.
5. `deploy/` (podešavanje servera, rezervne kopije) se pravi kad počne objava na server.
