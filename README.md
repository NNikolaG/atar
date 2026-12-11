# Atar

Atar prati zemljište iz satelita: vlasnik nacrta ili učita parcelu, a aplikacija mu javi kad se na njoj nešto promeni (seča, krčenje, požar, kasnije šteta i pomeranje tla). Ime dolazi od reči atar, sve zemlje jednog sela.

Projekat ima tri dela:

- **Backend:** API i obrada satelitskih podataka (Python, FastAPI, PostGIS).
- **Veb aplikacija:** Angular + MapLibre GL.
- **Mobilna aplikacija:** isti Angular kod kroz Capacitor.

## Dokumentacija

- [Plan proizvoda](docs/plan-proizvoda.md): servisi i redosled, funkcionalnosti, paketi, naplata, arhitektura, faze, pristup tržištu, licence i izvori.

## Trenutna faza

Faza 0, provera ideje: skripta koja na 5–10 poznatih seča u Srbiji računa promenu iz Sentinel-1 i Sentinel-2 i pokazuje da li upozorenja pogađaju stvarne slučajeve. Detalji su u planu, u delu "Plan po fazama i prvi korisnici".
