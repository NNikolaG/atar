# 0009: Prijava: tokeni sa rotacijom, na vebu u HttpOnly kolačićima

Datum: 12. 12. 2026.

**Kontekst:** API koriste veb (Angular) i mobilne aplikacije (faza 2). Laravel Go ima prijavu samo uz sesije; za API predviđa sopstveni request guard. Standardi koje pratimo:

- [RFC 10017](https://www.rfc-editor.org/rfc/rfc10017.html) (OAuth za aplikacije u pregledaču): kad su veb i API na istom domenu, OAuth nije potreban; tokeni ne smeju biti dostupni JavaScript-u; kolačić `Secure`, `HttpOnly`, `SameSite=Strict`, uz CSRF zaštitu posebnim zaglavljem.
- [RFC 9700](https://www.rfc-editor.org/rfc/rfc9700.html) (OAuth Security BCP), 4.14: token za osvežavanje javnog klijenta se menja pri svakoj upotrebi; ponovna upotreba starog tokena opoziva sesiju.
- [OWASP ASVS 5.0](https://github.com/OWASP/ASVS/tree/master/5.0/en), V6 (lozinke), V7 (sesije), V3.3 (kolačići), nivo L2 gde je izvodljivo.
- [NIST SP 800-63B-4](https://pages.nist.gov/800-63-4/sp800-63b/authenticators): bez pravila sastava lozinke, provera protiv poznatih lozinaka.

**Odluka:**

1. **Sesija po uređaju** (`user_sessions`). Svaka prijava pravi sesiju sa pristupnim tokenom (15 minuta) i tokenom za osvežavanje (menja se pri svakoj upotrebi). Tokeni su nasumični (256 bita), a u bazi se čuva samo SHA-256 hash. Odjava i opoziv rade odmah, jer API proverava token u bazi.
2. **Isti endpointi, različit prenos.** Mobilne aplikacije dobijaju tokene u telu odgovora i šalju `Authorization: Bearer`. Veb ih dobija samo kao kolačiće `__Host-noro_access` i `__Host-noro_refresh` (`Secure`, `HttpOnly`, `SameSite=Strict`, `Path=/`) i nikad ih ne vidi u JavaScript-u. Zahtev sa kolačićem mora da ima zaglavlje `X-Noro-Client: web` (CSRF).
3. **Rotacija sa otkrivanjem krađe.** Token za osvežavanje važi jednom. Ako stigne već iskorišćen token, sesija se opoziva. Izuzetak je 30 sekundi posle rotacije (dva taba osvežavaju u isto vreme): tada API vraća `409 refresh-conflict` bez opoziva, a klijent samo ponovi originalni zahtev, jer pregledač već ima nove kolačiće. Drugo osvežavanje ne dobija nove tokene, jer bi poslednji upisani kolačić mogao da bude onaj koji više ne važi.
4. **Trajanje sesije:** odjava posle 60 dana neaktivnosti, ponovna prijava najkasnije posle godinu dana (odluka vlasnika proizvoda; aplikacija se otvara retko).
5. **Lozinke:** najmanje 8, najviše 128 znakova (ASVS 6.2.1, 6.2.9), bez pravila sastava (6.2.5), odbijaju se najčešće lozinke i lozinke od imena, emaila ili reči „noro" (6.2.4, 6.2.11). Heš je argon2id (OWASP), jer bcrypt iz okvira čita samo 72 bajta, a 64 ćirilična znaka su 128 bajtova.
6. **Bez otkrivanja naloga** gde je izvodljivo: prijava vraća istu grešku za nepostojeći nalog i pogrešnu lozinku, uz isto vreme odgovora; „zaboravljena lozinka" uvek odgovara isto. Registracija javlja da je email zauzet (ASVS to traži tek na L3).
7. **Ograničenje pokušaja:** prijava 5 neuspešnih u minuti po emailu i IP adresi i 20 na sat po emailu sa bilo koje adrese (napad sa mnogo adresa na jedan nalog), plus ograničenja po IP adresi za registraciju i zaboravljenu lozinku (ASVS 6.3.1), bez zaključavanja naloga. Brojači broje samo neuspehe, pa veb i telefon istog korisnika sa iste adrese ne smetaju jedan drugom dok se lozinka ne promaši.
8. **Reset lozinke i potvrda emaila** su naši (`user_tokens`): token se koristi jednom, reset važi 30 minuta, potvrda 48 sati. Reset gasi sve sesije (ASVS 7.4.3). Linkovi vode na veb aplikaciju (`WEB_URL`).
9. **Email se ne mora potvrditi** da bi nalog radio; upozorenja na email kreću tek posle potvrde, a aplikacija podseća (odluka vlasnika proizvoda).

**Posledice:**

- Veb i API moraju biti na istom sajtu (u razvoju Angular proxy, u produkciji reverse proxy), jer CORS za `/v1` nije otvoren.
- Svaki zahtev čita sesiju iz baze; `last_used_at` se upisuje najviše jednom u minuti.
- Prijava, odjava i reset su naš kod, ne okvirov; `models.User` ostaje model okvira radi `r.User` i `auth.Can`.
- Dvofaktorska prijava i promena emaila (traži ponovnu prijavu, ASVS 7.5.1) dolaze kasnije.
