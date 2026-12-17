# Noro

Noro je aplikacija za nadzor imanja. Vlasnik nacrta ili uveze granicu parcele, a Noro mu javlja kada na satelitskim snimcima uoči promenu poput seče, krčenja ili požara. U planu su i upozorenja sa kamera i senzora.

Sve je u ovom repou, podeljeno po folderima:

| Folder | Šta je | Tehnologija |
| --- | --- | --- |
| `api/` | Nalozi, parcele, paketi, naplata, obaveštenja, pozivi ka Sentinel Hub-u; šema baze u `api/database/` | Laravel Go, u Dockeru; PostgreSQL sa PostGIS, pgmq, pg_cron |
| `processing/` | Sopstvena obrada scena i InSAR, tek kad zatreba | Python, u Dockeru |
| `analysis/` | Provera ideje iz faze 0 | Python skripte i notebook-ovi |
| `web/` | Veb aplikacija | Angular 22 + MapLibre GL JS |
| `ios/` | iOS aplikacija | Swift, SwiftUI, MapLibre Native |
| `android/` | Android aplikacija | Kotlin, Jetpack Compose, MapLibre Native |
| `contracts/` | OpenAPI ugovor; iz njega se generišu klijenti | OpenAPI |
| `infra/` | Docker Compose i deploy | PostgreSQL, RustFS (S3), TiTiler |

Folderi se prave kad dođe njihova faza. Arhitektura i standardi po folderu: [docs/arhitektura.md](docs/arhitektura.md). Uputstvo za agente: [CLAUDE.md](CLAUDE.md).

Lokalno pokretanje: `make up && make migrate`, pa `make web`.

## Dokumentacija

- [Plan proizvoda](docs/plan-proizvoda.md): servisi i redosled, funkcionalnosti, paketi, naplata, arhitektura i organizacija koda, faze, pristup tržištu, licence i izvori.
- [Podaci i atribucije](NOTICE.md): izvori podataka i šta aplikacija mora da navede.
- [Pravni dokumenti](docs/pravno/README.md): nacrti politike privatnosti i uslova korišćenja, sa otvorenim pitanjima.
- [Promene](CHANGELOG.md)

## Trenutna faza

Faza 0, provera ideje: skripta koja na 5–10 poznatih seča u Srbiji računa promenu iz Sentinel-1 i Sentinel-2 i pokazuje da li upozorenja pogađaju stvarne slučajeve. Detalji su u planu, u delu "Plan po fazama i prvi korisnici".

## Doprinos i bezbednost

Projekat zasad ne prima spoljne izmene koda; greške i ideje se prijavljuju kroz issue, vidi [CONTRIBUTING.md](CONTRIBUTING.md). Ranjivosti se prijavljuju privatno, vidi [SECURITY.md](SECURITY.md).

## Licenca

Repozitorijum je javno vidljiv, ali nije otvorenog koda: sva prava su zadržana. Vidi [LICENSE](LICENSE).
