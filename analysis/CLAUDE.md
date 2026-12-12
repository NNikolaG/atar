# analysis/: faza 0, provera ideje

Cilj: na 5–10 poznatih seča u Srbiji (iz vesti i Global Forest Watch upozorenja) izračunati promenu iz Sentinel-2 (indeks vegetacije) i Sentinel-1 (radarski odziv) i pokazati da li upozorenje pogađa stvarne slučajeve uz malo lažnih. Uslov za prelazak na fazu 1 i detalji: `../docs/plan-proizvoda.md`, deo "Plan po fazama i prvi korisnici".

Standard: Python paket po PyPA src layout-u, PEP 8 kroz ruff, uv za okruženje.

## Komande

```
uv sync                     # okruženje i zavisnosti
uv run pytest
uv run ruff check . && uv run ruff format .
uv run jupyter lab          # notebook-ovi
```

Pristup Copernicus Data Space: `cp .env.example .env`, pa upiši `CDSE_CLIENT_ID` i `CDSE_CLIENT_SECRET` (gde se dobijaju piše u `.env.example`). `analysis/.env` ne ide u git. Besplatne kvote su u planu, deo "Besplatni izvori i njihove granice"; troši ih štedljivo.

## Struktura

```
analysis/
├── src/atar_analysis/   # kod koji se ponovo koristi: učitavanje slučajeva, preuzimanje, indeksi, detektor, ocena
├── notebooks/           # istraživanje i grafici; logika se iz notebook-a seli u src/ čim se ponovi
├── tests/               # pytest, bez mrežnih poziva (mali lokalni uzorci ili lažni podaci)
└── cases/               # GeoJSON poznatih slučajeva: izvor, prozor u kom se promena desila, granica
```

## Slučajevi (`cases/`)

Svaki slučaj je GeoJSON Feature sa poljima iz `atar_analysis.cases.Case`: `kind`, `expected` (`change` ili `no_change`), prozor `event_start`–`event_end`, `source`, `geometry_source`. U ocenu ulaze samo slučajevi sa granicom (`Case.ready`).

| Fajl | Šta | Kako nastaje |
| --- | --- | --- |
| `news.geojson` | Slučajevi iz vesti; granica još nije dodata | Ručno |
| `ems-emsr914.geojson` | Požari avgusta 2026. (Maglič, Deliblato, Gabrovnica, Lukovo): konačna granica i dnevni prirast izgorelog, za merenje kašnjenja | `uv run python -m atar_analysis.ems EMSR914` |
| `hansen-sample.geojson` | 40 gubitaka šume po razredima veličine (2018–2025) i 20 mirnih šuma | `uv run python -m atar_analysis.hansen` |

Granica ne sme da bude nacrtana sa Sentinel-2, jer bi ocena merila samu sebe: EMS proizvodi sa Sentinel-2 se preskaču, a Hansen je iz Landsata. Sirovi podaci za skripte su u `data/raw/` (EMS proizvodi; Hansen `lossyear` pločice i granica Srbije iz geoBoundaries). Gustina krošnje (`treecover2000`, ~800 MB) se ne preuzima; čitaju se samo isečci sa servera.

## Pravila

1. Satelitski podaci i rezultati ne idu u git (`data/`, `*.tif` su u `.gitignore`); u git idu samo kod, slučajevi i kratak izveštaj.
2. Svaki slučaj ima izvor i datum; bez izvora ne ulazi u ocenu.
3. Detektor je čista funkcija: vremenska serija ulaz, upozorenja izlaz. Tako se kasnije prenosi u SQL (`api/database/functions/alerts.sql`) ili u `processing/`.
4. Rezultat faze je izveštaj u `analysis/RESULTS.md`: pogođeno, promašeno, lažna upozorenja, pragovi, i preporuka da li se ide dalje.
