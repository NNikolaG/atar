# Diorama za ekran prijave (skica)

Skica i Angular prijava koriste istu geometriju iz `scenes.js`. Posle izmene crteža iz ovog foldera pokreni `node export.mjs` i sačuvaj i generisane fajlove iz `web/public/dioramas/`. Komponenta `noro-parcel-diorama` učitava samo izabrani SVG. Uvodna animacija pojedinačnih slojeva ostaje u skici.

## Fajlovi

- `masa.html`: **pravac koji je odobren.** Šuma je jedna masa krošnji sa talasastim obodom i zidom okrenutim ka nama, a seča je rupa u masi. Prostorna verzija je podrazumevana.

## Odluke

- Linijski i minimalistički stil, sa Felt-ovim pristupom. Bez tile-ova koji liče na igru, bez mreže i bez hover kartice.
- Jedan slajd prikazuje jedan slučaj: šuma i seča, njiva i požar strništa, livada uz reku i poplava.
- Granice parcela su prava podela terena, bez preklapanja: svaku ivicu dele dve susedne parcele.
- Naša parcela je velika i u fokusu, a suseda je malo i izbledeli su.

## Pregled slajdova

- [Šuma i seča](masa.html#suma) prikazuje krošnje, čistinu sa panjevima i potok.
- [Njiva i požar](masa.html#njiva) prikazuje pšenicu uz dve međe i požnjeveni deo sa balama. Trag požara je na strništu.
- [Livada i poplava](masa.html#reka) prikazuje izlivanje reke preko donje međe.

## Poređenje šume

[Otvori obe verzije](masa.html?compare). Prva koristi odobrenu masu. Druga projektuje krošnje, panjeve i debla iz prostornih koordinata. Kadar, potok, granice i zona seče su zajednički. Na uskom ekranu verzije su jedna ispod druge.
