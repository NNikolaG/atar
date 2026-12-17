# Faza 0: rezultat

Stanje 17. 12. 2026. Ponavljanje: `uv run python -m noro_analysis.parcels` (parcele veće od promene), `uv run python -m noro_analysis.s2`, `uv run python -m noro_analysis.s1`, pa `uv run python -m noro_analysis.evaluate`.

## Na čemu je provereno

96 slučajeva sa granicom koja nije nacrtana sa Sentinel-2 (`cases/`):

| Grupa | Slučajeva | Izvor granice i datuma |
| --- | --- | --- |
| Požari avgusta 2026. (Maglič, Deliblato, Gabrovnica, Lukovo) | 36 (4 konačne granice, 32 dnevna prirasta) | Copernicus EMS EMSR914, snimci visoke rezolucije sa datumom |
| Gubitak šume 2018–2025, po 10 u razredu 0,1–0,3 ha, 0,3–1 ha, 1–5 ha, 5+ ha | 40 | Hansen Global Forest Change (Landsat), poznata samo godina |
| Mirne šume bez gubitka 2001–2025 | 20 | Hansen |
| Parcele veće od promene: isti gubici sa okolnom šumom, seča je 30% ili 10% parcele, i mirne šume proširene na 36 ha | 77 (33 + 28 + 16) | Hansen, vidi "Seča na delu parcele" |

Za svaki slučaj su preuzete serije od dve godine pre događaja do godinu posle:
- **Sentinel-2:** percentili NDVI i NBR na parceli (p2–p90), sa udelom piksela bez oblaka. 34.482 snimka za prvih 96 slučajeva (~1.700 PU), još ~1.450 PU za parcele. Prvih 96 nema p2 i p5 (dodati kasnije).
- **Sentinel-1:** VV i VH u dB, sa korekcijom terena, posebno za uzlazni i silazni prolaz. 174.090 snimaka sa parcelama; ~2.500 PU za prvih 96 slučajeva i ~1.850 PU za parcele.

## Detektor

`noro_analysis.detector.detect_parcel`, čista funkcija nad serijom merenja jedne parcele. Optika i radar rade odvojeno, svako sa svojim pravilima:

| | Optika (Sentinel-2) | Radar (Sentinel-1) |
| --- | --- | --- |
| Snimak se koristi | Bar 80% piksela bez oblaka i snega | Uvek |
| Osnovica | Medijana istog indeksa iz prethodnih godina, ±30 dana od istog datuma | Isto, posebno za uzlazni i silazni prolaz |
| Sumnjiv snimak | NDVI ili NBR padne za 0,2 ili više | VH padne za 2,5 dB ili više |
| Kada | Samo maj–septembar | Cele godine |
| Upozorenje | Dva sumnjiva snimka zaredom | Tri sumnjiva snimka zaredom, iz oba prolaza |

Optika ima i drugo pravilo, za seču na delu parcele (`PARTIAL`): gleda se razlika p10 − p50 istog snimka, koliko je donjih 10% parcele ispod njene sredine. Snimak je sumnjiv kad ta razlika padne za 0,2 ili više u odnosu na osnovicu, a upozorenje ide posle tri takva snimka zaredom, u maju–septembru.

- Ako drugi senzor javi promenu u roku od pola godine, to je ista promena: ostaje jedno upozorenje sa prvim datumom i spiskom senzora koji su je videli.
- Posle upozorenja osnovica počinje iznova. Stanje posle seče postaje nova normala, pa ista seča ne stiže ponovo sledeće zime.

## Rezultat

| Grupa | Samo optika | Optika i radar | Napomena |
| --- | --- | --- | --- |
| Požar | 36 / 36 | 36 / 36 | Medijana kašnjenja 4 dana od EMS snimka, 75% za ≤ 7 dana, najviše 12; javlja ga optika |
| Gubitak 5+ ha | 9 / 10 | 9 / 10 | |
| Gubitak 1–5 ha | 10 / 10 | 10 / 10 | |
| Gubitak 0,3–1 ha | 8 / 10 | 8 / 10 | |
| Gubitak 0,1–0,3 ha | 6 / 10 | 7 / 10 | |
| Mirna šuma, lažna upozorenja | 0 u 40 godina nadzora | 0 u 40 godina nadzora | |

**Radar donosi raniju zimsku seču.** Sa samo optikom 29 od 33 pogođena gubitka šume javljeno je u maju ili junu. Seča u Srbiji se uglavnom radi van vegetacije, pa bi ostale čekale proleće.
- Sa radarom je 12 gubitaka javljeno između oktobra i aprila.
- Za 11 slučajeva radar je stigao 52 do 166 dana pre optike (medijana 81 dan), a optika je istu promenu potvrdila u maju ili junu.
- Sam radar slabo vidi požar: polovinu ili manje požarnih slučajeva, sa oko 19 dana kašnjenja. Zato požar ostaje na optici.

**Upozorenja pre prozora događaja** (9 u ~98 godina nadzora pre događaja). Uglavnom nisu greške:
- **Pet je verovatno prava seča koju Hansen upiše u sledeću godinu**, jer radi sa godišnjim Landsat kompozitom:
  - četiri iz kasnog leta prethodne godine, sa padom koji se ne vraća; za dve od njih radar i optika su videli istu promenu nezavisno;
  - jedno samo radarsko iz decembra pred Hansen godinu.
- **Tri su samo radarska upozorenja u decembru ili januaru**, koja optika kasnije nije potvrdila. Jedno je na zgarištu Deliblato iz decembra 2025, osam meseci pre požara. To su verovatno smrznuto tlo ili sneg, dakle lažna.
- **Jedno je samo optičko**, iz juna godinu pre Hansen godine. Ista parcela ima i pravi pogodak godinu kasnije, pa je to možda proredna seča pre čiste.

Lažni su dakle uglavnom zimski radarski snimci: 3 u ~100 godina nadzora, dok na mirnim šumama nema nijednog.

**Strogo brojano**, sa upozorenjem u prozoru Hansen godine, gubitak šume je 34 / 40 (optika sama 33 / 40). Pet od šest promašenih ima upozorenje pre prozora, opisano gore; sa njima je 39 / 40. Stvarno promašen je jedan slučaj od 0,3–1 ha.

## Seča na delu parcele

Hansen poligon je tačno granica gubitka. Vlasnik prati celu parcelu, a seča često zauzme samo deo nje. Zato je oko svakog gubitka napravljena parcela u kojoj on zauzima 30% ili 10% površine (`noro_analysis.parcels`, `cases/hansen-parcels.geojson`):
- Parcela je krug oko gubitka, bez gubitka iz drugih godina koje se mere. Tako je jedina promena na parceli ona iz slučaja.
- Ne pravi se ako bi bila veća od 60 ha, ako okolina nije šuma, ili ako je gubitak okružen gubitkom iz susednih godina. Ostale su zato češće usamljene seče usred šume.
- Mirne šume su proširene sa 4 ha na kvadrat od 36 ha. Četiri su otpale, jer veći kvadrat zahvata gubitak.

Rezultat:

| Grupa | Optika, samo medijana | Optika + deo parcele (`PARTIAL`) | + radar (ceo detektor) |
| --- | --- | --- | --- |
| Seča na 30% parcele | 9 / 33 | 22 / 33 | 22 / 33 |
| Seča na 10% parcele | 3 / 28 | 9 / 28 | 11 / 28 |
| Upozorenja pre prozora na parcelama sa sečom | | 4 | 6 |
| Mirna šuma 36 ha, lažna upozorenja | 0 u 32 godine | 2 u 32 godine | 2 u 32 godine |
| Prvih 96 slučajeva | vidi gore | Isti pogoci; 4 upozorenja pre prozora više | |

- **Medijana ne vidi seču na delu parcele.** Sa 30% parcele pogođeno je 9 od 33, sa 10% samo 3 od 28.
- **Zašto razlika, a ne sam niži percentil.** Sam p10 (tri potvrde) hvata više: 27 od 33 i 17 od 28. Ali diže i lažna upozorenja: 5 na mirnim šumama (3 na velikim, 2 na malim, gde razlika nema nijedno) i 3 više pred požarima. Lažna su u sušnom avgustu i septembru 2024. i u proleće, kad cela parcela posmeđi ili još nije olistala. Seča spusti samo donji deo parcele, a suša i doba godine pomere celu parcelu, pa se razlika p10 − p50 ne menja. Razlika p25 − p50 vidi manje seča na 10% parcele (8 od 28), a p5 − p50 je opisana dole.
- **Dva lažna na mirnoj šumi od 36 ha.**
  - Jedno (`stable-forest-05-600m`, jun 2025) je verovatno prava promena koju Hansen nema: donji deo parcele ostaje nizak od juna do septembra.
  - Drugo (`stable-forest-19-600m`, maj 2025) se do jula oporavi, pa je verovatno kasno listanje ili mraz.
- **Četiri nova upozorenja pre prozora** na prvih 96 slučajeva su sva u letu godine pre Hansen godine, na samom gubitku. Mogu biti početak seče, ali i suša na delu parcele; ne zna se.
- **Seča na 10% parcele se ne vidi pouzdano** (9 od 28), a na parceli manjoj od 2 ha nijednom. Razlika p5 − p50 vidi 18 od 28, sa isto lažnih na mirnim šumama, ali sa 8 upozorenja pre prozora na parcelama sa sečom umesto 3. Osim toga prvih 96 slučajeva nema p5, pa nije provereno da ne diže lažna upozorenja na malim parcelama. Za to treba ponovo preuzeti Sentinel-2 za njih (~1.700 PU).
- **Radar na parcelama malo dodaje.** Zimsku seču na 10% parcele vidi u dva slučaja koje optika promaši (`loss-2018-0_1-0_3ha-01-p10` u martu 2019, `loss-2020-0_3-1ha-06-p10` u februaru 2020). Kod `loss-2018-0_3-1ha-01` (30% i 10%) javi seču u februaru 2018, šest meseci pre optike, ali na obe parcele doda i po jedno upozorenje pre prozora, isto kao na samom gubitku. Na mirnim šumama od 36 ha radar ne dodaje lažna upozorenja.
- **Radarsko pravilo za deo parcele ne pomaže.** VH p10 − p50 i p25 − p50 (prag 2–4 dB, tri ili četiri potvrde) ne vide nijednu seču više od medijane VH, osim p10 − p50 sa 2 dB i tri potvrde: jedna seča na 30% parcele više i dve seče od 0,1–0,3 ha više (9 od 10), ali i po jedno upozorenje pre prozora više na 10% parcele i na sečama od 0,1–0,3 ha. Sa četiri potvrde ta dobit nestaje, pa je to šum na granici praga, a ne signal; `RADAR` ostaje isti.

## Zašto ova podešavanja

Za optiku je isprobano 64 kombinacije: prag 0,10–0,25; cela godina ili maj–septembar; isključivanje snimaka sa senkom; 2 ili 3 potvrde; srednja vrednost ili medijana.

| Izbor | Lažnih po godini na mirnoj šumi | Šta se dobija |
| --- | --- | --- |
| Cela godina, prag 0,2 | 0,7 | Par malih seča više, ali skoro jedna lažna uzbuna godišnje po parceli, pa ni pogocima nema verovanja. Listopadna šuma bez lišća, žutilo i sneg na ivicama izgledaju kao seča |
| Maj–septembar, prag 0,15 | 0,05 | Jedna mala seča više, dva požarna prirasta manje, uz lažne uzbune |
| **Maj–septembar, prag 0,2** | **0** | Izabrano |
| Maj–septembar, prag 0,25 | 0 | Gubi male seče |
| Van vegetacije poseban prag 0,4 | 0,05 | Samo 2 seče javljene u aprilu umesto u maju; ne isplati se |
| Tri potvrde umesto dve | 0 | Požar kasni 9 dana umesto 4 |
| Isključiti snimke sa senkom oblaka | isto | Ne pomaže: sveže zgarište Sentinel često označi kao senku |
| Niži percentil (p25, p10) umesto medijane | 0,05–0,1 | Više lažnih; pogoci slični |

Jedan optički snimak nije dovoljan, kao što plan pretpostavlja. Na Gabrovnici je senka oblaka 6. 7. 2026. spustila NDVI sa 0,87 na 0,63, i bez druge potvrde to bi bila lažna uzbuna (test u `tests/test_detector.py`).

Za radar je isprobano 30 kombinacija: VH prag 2–3,5 dB, uz VV ili bez njega, 2–4 potvrde, sam ili u istom nizu sa optikom.
- **Šum mirne šume.** Na pojedinačnom snimku VH mirne šume odstupa leti do oko 1,3 dB, a zimi do 3 dB: 2% najnižih odstupanja, po mesecima. Seča spusti VH za 3–5 dB i drži ga dole.
- **Dve potvrde nisu dovoljne.** Daju lažna upozorenja: 0,25 godišnje na mirnoj šumi, pri pragu 2 dB.
- **Četiri potvrde kasne.** Gube polovinu zimskih pogodaka.
- **VV ne pomaže.** Dodaje lažna upozorenja.
- **Optika i radar idu odvojeno.** U istom nizu radarski pad pred požar prekida optičku potvrdu, pa se gube pogoci na požarima (31–33 od 36).

## Ograničenja

1. **Parcele veće od promene su napravljene, a ne prave.** Okolina je šuma bez drugih seča, a parcela je krug. Prava parcela je često uska traka i ima i druge promene, pa će biti lošije. Radar za njih još nije proveren.
2. **Pragovi su birani na istim slučajevima na kojima su ocenjeni.** Pri 96 slučajeva brojevi su procena, a ne garancija.
3. **Mirnih šuma je malo:** 20 parcela, po dve godine nadzora, i to u godinama kad je radio samo jedan Sentinel-1 satelit (2024–2025). Njive i livade (košenje, žetva, oranje) nisu ni proverene.
4. **Hansen daje samo godinu**, pa se kašnjenje za seču ne može izmeriti. Vidi se samo kada stiže upozorenje i da li ga drugi senzor potvrđuje.
5. **API računa i piksele koje granica samo dodiruje.** Statistika uključuje 0–8% piksela van Hansen poligona i do 25% van razuđenih granica požara, pa se signal malo razblaži.
6. Slučajevi iz vesti još nemaju granicu i nisu u oceni.

## Preporuka

Uslov faze 0 je ispunjen za požare i seče od 0,3 ha naviše. Većina poznatih promena je viđena, a na mirnoj šumi nije bilo lažnih upozorenja. Optika i radar zajedno pokrivaju i zimu: kad radar vidi zimsku seču, javi je medijanom 81 dan pre optike.

Za fazu 1 to znači:
1. **Upozorenje samo iz radara zimi** šalje se kao "moguća promena", a optika ga u proleće potvrdi ili obori. Lažni su uglavnom baš takvi zimski radarski signali.
2. **Seča ispod 0,3 ha** je u prozoru viđena u 7 od 10 slučajeva, ostale ranije, ali sa najslabijim signalom. Korisniku zato ostaje "moguća promena, proverite na terenu", kao u planu.
3. **Seča na trećini parcele** se vidi u dve trećine slučajeva (22 od 33), uz pravilo za deo parcele. **Seča na desetini parcele** se vidi u trećini (11 od 28 sa radarom), pa korisniku ne treba obećavati da vidimo malu seču na velikoj parceli. Poštena poruka je ona iz plana: koliko je seča velika, a ne koliko je parcela velika.
4. **Radar ne rešava seču na delu parcele.** Uz radar se seča na desetini parcele vidi u 11 od 28 slučajeva, a radarsko pravilo za deo parcele nije bolje od šuma.
5. **Sledeće:** p5 za prvih 96 slučajeva (da li p5 − p50 sme da zameni p10 − p50, ~1.700 PU, sledećeg meseca).
