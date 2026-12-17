# 0016: Paddle kao veb procesor, IPS kasnije

Datum: 17. 12. 2026.

Dopunjuje odluku 0015 (naplata na svakoj platformi): bira procesor za veb.

**Kontekst:**

- Odluka 0015 ostavila je veb procesor neizabranim. Treba nam onaj koji prima prodavce iz Srbije i sam obnavlja pretplate.
- Kupci su u Srbiji i u dijaspori u EU. Za kupce u EU porez se duguje po stopi njihove zemlje, a za svaku prodaju fizičkom licu treba račun.
- Stripe ne prima firme iz Srbije, ni kao običan procesor ni kao Stripe Managed Payments.

**Odluka:**

- **Veb naplata ide preko Paddle-a, od prve naplate.** Paddle je zvanični prodavac (merchant of record): prodaje kupcu u svoje ime, sam obračunava i plaća PDV kupcima u EU, izdaje im račune i rešava povraćaje. Noro fakturiše samo Paddle-u.
- **Naknada:** 5% + 0,50 $ po transakciji, bez mesečne pretplate. Na 20 $ to je oko 1,50 $, pa ostaje oko 18,50 $. Isplata ide na bankovni račun ili Payoneer; za SWIFT van evrozone Paddle uzima 15 $/€, a pri konverziji valute do 1,5%.
- **U backendu:** Paddle webhook-ovi idu kroz `billing.Record` sa izvorom `paddle`, kao u 0012 i 0015 (korak 7 u 0015). Klijenti i dalje vide samo `source: web`.
- **Rezerva:** Creem (3,9% + 0,40 $, isplata 7 € ili 1%) ili Polar (5% + 0,50 $, plus 1,5% za kartice van SAD), ako Paddle odbije nalog ili naknada postane problem. Zamena procesora ne menja klijente.
- **Kasnije, ne sada: domaća naplata u dinarima preko IPS-a.** IPS Skeniraj (QR kod) i IPS Pokaži (deep link u m-banking aplikaciju) preko ugovora sa srpskom bankom, kao dodatak Paddle-u. Primer naknade jedne banke: 0,3% za njene klijente, 0,5% za ostale. IPS nema automatsko obnavljanje (svaka uplata se potvrđuje u aplikaciji banke), pa bi to bila godišnja uplata uz podsetnik mejlom. Noro je tada prodavac i izdaje fiskalni račun. Uvodi se kad domaćih plaćanja bude dovoljno da se isplati fiskalizacija.
- **Ne koristimo:** Stripe i Stripe Managed Payments (ne primaju Srbiju), Lemon Squeezy (ne prima nove prodavce i gasi se 31. 3. 2027), PayPal kao glavni procesor (Noro bi bio prodavac).
- **MVP se ne menja:** naplata nije uključena, paketi se daju preko `billing:grant`. Nalog kod Paddle-a se otvara tek kad naplata dođe na red.

**Posledice:**

- Na vebu nema posla oko PDV-a u EU i računa kupcima; to radi Paddle.
- Godišnja pretplata je isplativija od mesečne, jer fiksnih 0,50 $ na malom iznosu nosi veliki deo naknade (vidi plan proizvoda).
- Kupac iz Srbije plaća Visa ili Mastercard karticom; DinaCard ne radi preko Paddle-a. To rešava IPS kasnije.

**Otvoreno (pre prve naplate, sa knjigovođom):**

- Da li Noro ide kao preduzetnik (paušal ili knjige) ili doo, i u kojoj banci je poslovni račun.
- Da li Paddle prihvata nalog i proizvod pri proveri; pitaće i za prava na satelitske snimke (čeka se pisana potvrda od SkyWatch ili UP42).
- Kako se knjiži prihod od Paddle-a i da li za domaće IPS uplate treba elektronski fiskalni račun.
- Da li Paddle prikazuje cene u dinarima.
- Koje banke danas nude IPS Skeniraj na internetu i po kojoj ceni.

**Izvori** (pročitano 17. 12. 2026):

- [Paddle: podržane zemlje](https://www.paddle.com/help/legal/sanctions/which-countries-are-supported-by-paddle), [cene](https://paddle.com/pricing), [isplate](https://www.paddle.com/help/manage/get-paid/is-there-a-fee-taken-for-payouts)
- [Creem: cene](https://creem.io/pricing), [zemlje i isplate](https://docs.creem.io/merchant-of-record/supported-countries)
- [Polar: naknade](https://polar.sh/docs/merchant-of-record/fees), [zemlje](https://polar.sh/docs/merchant-of-record/supported-countries)
- [Stripe Managed Payments: uslovi](https://docs.stripe.com/payments/managed-payments/eligibility)
- [Lemon Squeezy: zemlje i gašenje](https://docs.lemonsqueezy.com/help/getting-started/supported-countries)
- [NBS IPS: trgovci na internetu](https://ips.nbs.rs/en/trgovci/prihvatanje-instant-placanja-na-internet-prodajnim-mestima), [troškovi](https://ips.nbs.rs/en/trgovci/koliki-su-troskovi-prihvatanja-instant-placanja-i-kolika-je-trgovacka-naknada)
