# Diorama za ekran prijave (skica)

Samostalne HTML skice. Otvaraju se direktno u pregledaču i nisu deo Angular builda. Kad pravac bude gotov, prave se kao `ui/` komponenta: SVG iz podataka, boje iz `--noro-*` tokena, `@defer` posle forme, `aria-hidden`, bez animacije uz `prefers-reduced-motion`.

## Fajlovi

- `masa.html`: **pravac koji je odobren.** Šuma je jedna masa krošnji sa talasastim obodom i zidom okrenutim ka nama, a seča je rupa u masi. Prekidač „Stabla” je ostao samo za poređenje i ne ide dalje. Masa ovde još nije konačna.
- `pojas.html`: pokušaj da parcela dobije bolji oblik (pojas između puta i potoka, udubljenje) i bogatiju okolinu. Masa je ovde **lošija nego u `masa.html`**, pa ovo nije pravac. Iz nje se mogu uzeti samo pojedinačni detalji okoline.

## Odluke

- Linijski i minimalistički stil, sa Felt-ovim pristupom. Bez tile-ova koji liče na igru, bez mreže i bez hover kartice.
- Jedan slajd prikazuje jedan slučaj: šuma i seča, njiva i požar strništa, livada uz reku i poplava.
- Granice parcela su prava podela terena, bez preklapanja: svaku ivicu dele dve susedne parcele.
- Naša parcela je velika i u fokusu, a suseda je malo i izbledeli su.

## Sledeći korak (slajd 1)

Polazi se od mase iz `masa.html`, jer je to pravac, ali i nju treba doraditi do savršenstva. Treba popraviti:
- **masu**: obod krošnji, zid okrenut ka nama, stabla na ivici, znakove drveta i čistinu od seče;
- **oblik parcele**, da bude realniji i manje pravilan;
- **detalje okoline**: potok, susedne parcele.

Ostali slajdovi dolaze tek kad slajd 1 bude gotov.
