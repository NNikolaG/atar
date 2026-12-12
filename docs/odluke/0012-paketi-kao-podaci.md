# 0012: Paketi kao podaci, ograničenja iz API-ja

Datum: 12. 12. 2026.

**Kontekst:**

- Paketi (koliko parcela i hektara, koji izvori, kako često) još nisu konačni. Biraće se zajedno sa cenama, posle razgovora sa prvim kupcima.
- Isti nalog radi na vebu i u mobilnim aplikacijama.
- Pretplata može da stigne iz više izvora: Paddle na vebu, App Store, Google Play, faktura za firme i opštine.
- Ako bi ograničenja bila u kodu klijenata, svaka izmena paketa tražila bi novu verziju aplikacija u prodavnicama.

**Odluka:**

- **Paket je red u tabeli `plans`.** Ima stalni kod (`free`, `cuvar`, `imanje`), naziv, `rank` i ograničenja. `null` u ograničenju znači bez ograničenja. Tačno jedan paket je podrazumevani; njega ima korisnik bez važeće pretplate.
- **Ograničenja se menjaju novom migracijom** (`update plans set ...`), bez izmene koda. Za staru cenu ili staro ograničenje postojećim kupcima pravi se novi paket sa novim kodom, a stari ostaje njihov.
- **Pretplata je red u `subscriptions`.** Ima izvor (`manual`, `trial`, `paddle`, `app_store`, `google_play`), broj kod tog izvora (`external_id`) i period važenja.
  - Pretplate smeju da se preklapaju (kupljena na vebu i u aplikaciji, probni period uz plaćenu). Važi najbolji paket po `rank`.
  - Ko naplaćuje, taj upisuje pretplatu. Svaka integracija naplate je samo novi izvor koji upisuje u istu tabelu.
- **Cene nisu u našoj bazi.** Drži ih onaj ko naplaćuje (valuta, porez, cene po prodavnici). Kad dođe integracija, uz paket se upiše šifra proizvoda kod tog izvora.
- **Klijenti ograničenja čitaju iz API-ja** (`GET /me/plan`: paket, ograničenja, potrošnja, kraj važenja) i ne pišu ih u kod.
- **API proverava ograničenje pri upisu**, u istoj transakciji, uz zaključan red korisnika:
  - nova parcela ili veća granica koja ne staje dobija 403 `/problems/plan-limit-exceeded`, sa porukom šta paket pokriva;
  - u potrošnju ulaze samo parcele pod nadzorom (pauzirane ne).
- **Kad pretplata istekne, ništa se ne briše.** Korisnik i dalje može da preimenuje, smanji i obriše parcele, ali ne i da doda novu ili poveća postojeću dok ne stane u paket.
- **Ručno davanje paketa:** `billing:grant --email=... --plan=cuvar [--until=YYYY-MM-DD]`. Služi za fakture, poklone i probne korisnike.

**Početne vrednosti** (predlog iz `docs/plan-proizvoda.md`, menjaju se migracijom):

| Kod | Naziv | Parcela | Hektara ukupno |
| --- | --- | --- | --- |
| `free` | Besplatno | 1 | 10 |
| `cuvar` | Čuvar | bez ograničenja | 50 |
| `imanje` | Imanje | bez ograničenja | 300 |

**Otvoreno (odluke o proizvodu):**

- Šta tačno daje koji paket: radar, brzina obaveštenja, istorija, izveštaji, deljenje. Svako novo pravo dodaje se kao kolona u `plans`, zajedno sa kodom koji ga proverava, a ne unapred.
- Probni period (30 dana paketa Čuvar posle prve parcele): kada se daje i da li automatski. Šema ga podržava kao izvor `trial`.
- Šta radi nadzor kad je korisnik preko paketa posle isteka: da li se prate sve parcele, samo deo, ili korisnik bira koje pauzira.
- Da li se pretplata kupuje i u mobilnim aplikacijama ili samo na vebu (pravila Apple i Google prodavnica).
