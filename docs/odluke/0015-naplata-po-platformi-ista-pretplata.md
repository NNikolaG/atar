# 0015: Naplata na svakoj platformi, jedna pretplata po nalogu

Datum: 17. 12. 2026.

Nastavlja se na odluku 0012 (paketi kao podaci).

**Kontekst:**

- Naplata samo na vebu, po uzoru na Spotify, nije moguća. Apple to dozvoljava samo "reader" aplikacijama (časopisi, novine, knjige, audio, muzika, video; pravilo 3.1.3(a)). Za ostale važi 3.1.3(b): ono što je kupljeno na vebu sme da se otključa u aplikaciji samo ako može da se kupi i u aplikaciji. Noro nije reader aplikacija.
- Korisnik koji je platio ne sme da plaća ponovo kad pređe na drugi uređaj ili platformu.
- Naplata nije deo MVP-a. Pre prvog naplaćivanja paketi se daju ručno (`billing:grant`).

**Odluka:**

- **Svaki klijent ima svoju naplatu.**
  - Veb: procesor plaćanja za veb. Izabran je Paddle (odluka 0016).
  - iOS: Apple In-App Purchase (StoreKit 2), automatski obnovljive pretplate.
  - Android: Google Play Billing, pretplate.
- **Jedna pretplata po nalogu na backendu.** Svaki izvor upisuje u postojeću tabelu `subscriptions` (izvori `paddle` ili drugi veb procesor, `app_store`, `google_play`). Važi najbolji paket po `rank`, kao u 0012. Paket kupljen bilo gde važi svuda: na vebu, na iOS-u i na Androidu.
- **Izvor istine je server, ne aplikacija.** Pretplatu upisuju obaveštenja koja server prima direktno od Applea, Googlea i veb procesora. Aplikacija samo pokreće kupovinu i posle čita `GET /me/plan`.
- **Ista cena na svim platformama**, zasad. Provizija prodavnica (vidi 0012) i da li i kako ljude usmeriti ka vebu računaju se kasnije, posle prvih plaćenih korisnika.
- **Kupovina se uvek vezuje za nalog.** Korisnik mora biti prijavljen pre kupovine u aplikaciji. Uz kupovinu se šalje javni ID naloga (Apple `appAccountToken`, Google `obfuscatedExternalAccountId`), da server zna kome pretplata pripada.
- **Otkazivanje i promena paketa rade se tamo gde je kupljeno.** `GET /me/plan` vraća izvor važeće pretplate, pa klijent pokaže gde se njome upravlja (App Store, Google Play ili veb), bez dugmeta za drugu platformu.
- **MVP se ne menja:** bez naplate, paketi preko `billing:grant`.

**Šta se pravi na backendu, ovim redom** (kad naplata dođe na red, ne pre):

1. **Zajednički upis pretplate.** Jedna funkcija servisa `billing` prima normalizovan događaj (izvor, `external_id`, nalog, šifra proizvoda, početak, kraj, stanje) i radi upsert po `(source, external_id)`. Ponovljen događaj ne pravi duplikat. Posle svakog upisa poziva se `billing_fit_monitoring`, kao i sada posle nove pretplate.
2. **Šifre proizvoda po izvoru.** Uz paket se čuva šifra proizvoda kod svakog izvora (npr. tabela `plan_products`: paket, izvor, šifra), da događaj iz prodavnice nađe paket. Cene se ne čuvaju kod nas (0012).
3. **Stanja pretplate.** Pored `starts_at` i `ends_at` čuva se stanje koje izvori šalju: aktivna, u periodu odlaganja zbog neuspelog plaćanja, otkazana do kraja perioda, istekla, vraćen novac. Vraćen novac odmah završava pretplatu.
4. **Sirovi događaji.** Svako primljeno obaveštenje čuva se neizmenjeno (tabela ili S3 `raw/billing/`), da istorija može ponovo da se obradi i da se nađe greška.
5. **Apple:** ruta za App Store Server Notifications V2. Potpis (JWS) se proverava Appleovim sertifikatima, a stanje se po potrebi dopunjuje iz App Store Server API-ja. `external_id` je `originalTransactionId`.
6. **Google:** ruta za Real-time developer notifications (Pub/Sub push). Za svako obaveštenje stanje se čita iz Play Developer API-ja (`purchases.subscriptionsv2`), a nova kupovina se potvrđuje (acknowledge) u roku koji Google traži. `external_id` je `purchaseToken`.
7. **Veb procesor:** ruta za njegove webhook-ove, sa proverom potpisa. Procesor je Paddle (odluka 0016).
8. **Vraćanje kupovina:** ruta preko koje aplikacija pošalje potvrdu kupovine (Apple transakciju, Google `purchaseToken`) kad korisnik promeni uređaj ili obaveštenje kasni. Server je proveri kod izvora i upiše kroz korak 1.
9. **`GET /me/plan`** dobija izvor važeće pretplate i da li se obnavlja. Izmena ide prvo u `contracts/openapi.yaml`.

Ključevi i sertifikati (App Store Connect API ključ, Google servisni nalog, tajna veb procesora) idu samo u `.env`, nikad u git.

**Urađeno (17. 12. 2026): koraci 1, 2, 3 i 9.** Pri tome je odlučeno:

- **Kupovina ostaje nalogu koji ju je kupio.** Ista kupovina (isti `originalTransactionId` ili `purchaseToken`) stigla za drugi nalog se odbija (`billing.ErrOwnedByOther`), na primer kad se neko na istom telefonu prijavi drugim nalogom i vrati kupovine. Prenos na drugi nalog može se dodati kasnije.
- **Redosled događaja određuje vreme kod izvora**, ne vreme prijema (`subscriptions.source_event_at`). Paddle ne garantuje redosled i šalje isti događaj više puta, a Apple ponavlja neuspelo obaveštenje do 72 sata kasnije sa istim `signedDate`. Stariji ili ponovljen događaj ne menja pretplatu.
- **Pretplata važi** u svom periodu dok je stanje `active`, `grace_period` ili `canceled`; `expired` i `refunded` je završavaju odmah, ma kakav bio `ends_at`. Stanje u kojem izvor uskraćuje pristup, a pretplata se može vratiti (Google "on hold"), upisuje se kao `expired`; kad se plaćanje sredi, noviji događaj je ponovo aktivira.
- **Klijenti ne vide ime veb procesora.** `GET /me/plan` vraća `source: web` za veb procesor, pa promena procesora ne traži nove verzije aplikacija.

**Urađeno (17. 12. 2026): koraci 4 i 7, za Paddle** (odluka 0016). Ruta je `POST /v1/webhooks/paddle`. Pri tome je odlučeno:

- **Sirova obaveštenja su u tabeli `billing_events`**, jedan red po `(source, event_id)`, sa vremenom obrade i greškom. Ponovljeno obaveštenje se ne obrađuje ponovo.
- **Obaveštenje koje ne može da se primeni ni kad stigne ponovo** (nepoznat proizvod, nepoznat nalog, kupovina drugog naloga) dobija odgovor 200 i beleži se uz grešku. Ostale greške vraćaju 5xx, pa izvor šalje ponovo; tako i povraćaj novca koji stigne pre pretplate na koju se odnosi.
- **Vraćen novac važi dok izvor ne javi novi, kasniji period.** Događaj koji samo ponavlja plaćeni period ne vraća pretplatu (Paddle povraćajem ne otkazuje pretplatu). Pun povraćaj i chargeback se računaju, delimičan ne.
- **Paddle stanja:** `active` i `trialing` su aktivna, a sa zakazanim otkazivanjem ili pauzom otkazana do kraja perioda; `past_due` je period odlaganja (Paddle preporučuje da pristup ostane dok ponovo naplaćuje); `paused` i `canceled` su istekla. Nalog se prepoznaje po `custom_data.user_id`, javnom ID-u naloga koji veb šalje pri otvaranju checkout-a.
- **Potpis sme da kasni do 5 minuta**, više od Paddle-ovih 5 sekundi, zbog razlike satova; ponovljen događaj se svakako prepoznaje po `event_id`.

**Posledice:**

- Tri integracije naplate umesto jedne, ali na jednom backendu i u jednoj tabeli. Aplikacije prolaze pravila prodavnica.
- Prodavnice uzimaju proviziju, pa je zarada po korisniku manja u aplikacijama nego na vebu, dok je cena ista.
- Korisnik sa pretplatom iz dve prodavnice ima dve pretplate; važi bolja, a otkazuje svaku tamo gde je kupio.

**Otvoreno:**

- ~~Izbor veb procesora.~~ Rešeno odlukom 0016: Paddle.
- Cene i provizije: da li cena u aplikacijama ostaje ista i kako usmeravati ka vebu tamo gde je dozvoljeno (u američkoj prodavnici link ka vebu sme od 2025).
- Pravila prodavnica se menjaju i razlikuju po zemljama; proveriti pre objave mobilnih aplikacija.

**Izvori:**

- [App Store Review Guidelines, 3.1.1 i 3.1.3](https://developer.apple.com/app-store/review/guidelines/), pročitano 17. 12. 2026.
