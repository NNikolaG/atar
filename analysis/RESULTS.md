# Faza 0: rezultat (Sentinel-2)

Stanje 12. 12. 2026. Ocenjen je samo optički detektor (Sentinel-2); radar (Sentinel-1) još nije preuzet. Ponavljanje: `uv run python -m atar_analysis.s2`, pa `uv run python -m atar_analysis.evaluate`.

## Na čemu je provereno

96 slučajeva sa granicom koja nije nacrtana sa Sentinel-2 (`cases/`):

| Grupa | Slučajeva | Izvor granice i datuma |
| --- | --- | --- |
| Požari avgusta 2026. (Maglič, Deliblato, Gabrovnica, Lukovo) | 36 (4 konačne granice, 32 dnevna prirasta) | Copernicus EMS EMSR914, snimci visoke rezolucije sa datumom |
| Gubitak šume 2018–2025, po 10 u razredu 0,1–0,3 ha, 0,3–1 ha, 1–5 ha, 5+ ha | 40 | Hansen Global Forest Change (Landsat), poznata samo godina |
| Mirne šume bez gubitka 2001–2025 | 20 | Hansen |

Za svaki slučaj je preuzeta serija Sentinel-2 snimaka, od dve godine pre događaja do godinu posle: NDVI i NBR po poligonu, sa udelom piksela bez oblaka (34.482 snimka, ~1.700 PU).

## Detektor

`atar_analysis.detector.detect`, čista funkcija nad serijom merenja jedne parcele:

1. Snimak se koristi ako je bar 80% piksela bez oblaka i snega.
2. Osnovica za snimak je medijana istog indeksa iz prethodnih godina, ±30 dana od istog datuma (najmanje 3 snimka).
3. Snimak je sumnjiv kad medijana NDVI ili NBR na parceli padne za 0,2 ili više ispod osnovice.
4. Upozorenje ide kad su **dva upotrebljiva snimka zaredom** sumnjiva, i to samo u **maju–septembru**.
5. Posle upozorenja nema novog dok se indeksi ne vrate blizu osnovice.

## Rezultat

| Grupa | Pogođeno | Napomena |
| --- | --- | --- |
| Požar | 36 / 36 | Medijana kašnjenja 4 dana od EMS snimka; 75% za ≤ 7 dana, najviše 12 |
| Gubitak 5+ ha | 9 / 10 | Promašaj je viđen godinu ranije (vidi ispod) |
| Gubitak 1–5 ha | 10 / 10 | |
| Gubitak 0,3–1 ha | 8 / 10 | Jedan viđen godinu ranije, jedan stvarno promašen |
| Gubitak 0,1–0,3 ha | 6 / 10 | Dva viđena godinu ranije, dva stvarno promašena |
| Mirna šuma | 0 upozorenja u 38 godina nadzora | |

**Lažna upozorenja.** Na mirnim šumama nije bilo nijednog. U godinama pre gubitka na Hansen slučajevima bilo je 5 upozorenja u 36 godina nadzora. Četiri od njih su kasno leto godine pre Hansen godine, sa padom od 0,2 do 0,35 koji se ne vraća. To najverovatnije nisu greške: Hansen radi sa godišnjim Landsat kompozitom, pa seču s kraja leta upiše u sledeću godinu. Ako se ta četiri računaju kao pogoci, gubitak šume je 37 / 40, sa 3 stvarna promašaja (dva od 0,1–0,3 ha, jedan od 0,3–1 ha).

**Seča zimi stiže tek u maju.** 29 od 33 pogođena gubitka šume javljeno je u maju ili junu. Seča u Srbiji se uglavnom radi van vegetacije, pa optičko upozorenje za zimsku seču kasni i do šest meseci.

## Zašto ova podešavanja

Isprobano je 64 kombinacije (prag 0,10–0,25; cela godina ili maj–septembar; isključivanje snimaka sa senkom; 2 ili 3 potvrde; srednja vrednost ili medijana):

| Izbor | Lažnih po godini na mirnoj šumi | Šta se dobija |
| --- | --- | --- |
| Cela godina, prag 0,2 | 0,7 | Par malih seča više, ali skoro jedna lažna uzbuna godišnje po parceli, pa ni pogocima nema verovanja: listopadna šuma bez lišća, žutilo i sneg na ivicama izgledaju kao seča |
| Maj–septembar, prag 0,15 | 0,05 | Jedna mala seča više, dva požarna prirasta manje, uz lažne uzbune |
| **Maj–septembar, prag 0,2** | **0** | Izabrano |
| Maj–septembar, prag 0,25 | 0 | Gubi male seče |
| Van vegetacije poseban prag 0,4 | 0,05 | Samo 2 seče javljene u aprilu umesto u maju; ne isplati se |
| Tri potvrde umesto dve | 0 | Požar kasni 9 dana umesto 4 |
| Isključiti snimke sa senkom oblaka | isto | Ne pomaže: sveže zgarište Sentinel često označi kao senku |
| Niži percentil (p25, p10) umesto medijane | 0,05–0,1 | Više lažnih; pogoci slični (malo više malih, manje od 1–5 ha) |

Jedan snimak nije dovoljan, kao što plan pretpostavlja: na Gabrovnici senka oblaka 6. 7. 2026. spusti NDVI sa 0,87 na 0,63, i bez druge potvrde to bi bila lažna uzbuna (test `tests/test_detector.py`).

## Ograničenja

1. **Poligon je tačno granica promene.** Prava parcela je veća od seče, a medijana padne tek kad je promenjeno više od pola parcele. Niži percentili hvataju delimičnu promenu, ali na ovim podacima daju više lažnih. Delimična seča na većoj parceli još nije proverena.
2. **Pragovi su birani na istim slučajevima na kojima su ocenjeni.** Pri 96 slučajeva brojevi su procena, a ne garancija.
3. **Mirnih šuma je malo:** 20 parcela, po dve godine nadzora. Njive i livade (košenje, žetva, oranje) nisu ni proverene.
4. **Hansen daje samo godinu**, pa se kašnjenje za seču ne može izmeriti; vidi se samo da upozorenje stiže na početku sezone.
5. Slučajevi iz vesti još nemaju granicu i nisu u oceni.

## Preporuka

Optika sama ispunjava uslov faze 0 za požare i seče od 0,3 ha naviše u vegetaciji: većina poznatih promena je viđena, a lažnih upozorenja na mirnoj šumi nije bilo. Pre faze 1 ostaju dve provere:

1. **Sentinel-1 radar** za oktobar–april, jer je tada glavna sezona seče, a optika ćuti do maja. Bez toga obećanje "za nekoliko dana umesto meseci" važi samo leti.
2. **Parcela veća od promene:** isti slučajevi sa okolnom šumom (seča kao 10–50% parcele), da se vidi koliko male delimične seče se hvataju i koji percentil koristiti.
