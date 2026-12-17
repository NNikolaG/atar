# Diorama za ekran prijave (skica)

Samostalne HTML skice. Otvaraju se direktno u pregledaču i nisu deo Angular builda. Kad pravac bude gotov, prave se kao `ui/` komponenta: SVG iz podataka, boje iz `--noro-*` tokena, `@defer` posle forme, `aria-hidden`, bez animacije uz `prefers-reduced-motion`.

## Fajlovi

- `masa.html`: **pravac koji je odobren.** Šuma je jedna masa krošnji sa talasastim obodom i zidom okrenutim ka nama, a seča je rupa u masi. Prekidač „Stabla” je ostao samo za poređenje i ne ide dalje.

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
