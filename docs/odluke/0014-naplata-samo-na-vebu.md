# 0014: Naplata samo na vebu, aplikacije samo čitaju paket

Datum: 17. 12. 2026.

**Status: zamenjeno odlukom 0015 istog dana.** Apple ne dozvoljava ovaj model aplikacijama koje nisu "reader" aplikacije, pa svaka platforma ima svoju naplatu.

Menja deo odluke 0012 "Mobilne aplikacije", po kome se pretplata kupuje i u aplikacijama.

**Kontekst:**

- Ne želimo tri načina plaćanja i tri implementacije naplate (veb, App Store, Google Play).
- Korisnik koji je platio ne sme da plaća ponovo kad pređe na drugi uređaj ili platformu.
- Uzor je Spotify: aplikacija ne prodaje ništa i samo zaključa ono što nalog nema, a plaća se na vebu i otključa se svuda.
- Naplata nije deo MVP-a. Pre prvog naplaćivanja paketi se daju ručno (`billing:grant`).
- Odluka 0012 već ima sve što ovaj model traži: paket je red u `plans`, pretplata je red u `subscriptions`, važi najbolji paket po `rank`, a klijenti čitaju `GET /me/plan`.

**Odluka:**

- **Plaća se samo na vebu.** Procesor plaćanja za veb još nije izabran (Paddle je bio predlog). Kad se izabere, to je samo nov izvor koji upisuje u `subscriptions`.
- **Jedno pravo na backendu.** Paket plaćen na vebu važi na vebu, na iOS-u i na Androidu, jer se vezuje za nalog, a ne za uređaj.
- **Mobilne aplikacije ne prodaju ništa.**
  - nema dugmeta za kupovinu, cene ni ekrana sa paketima za kupovinu;
  - nema linka ka vebu za plaćanje i nema teksta koji upućuje da se plati negde drugde;
  - aplikacija čita `GET /me/plan` i zaključa funkciju koju paket ne pokriva, uz neutralan tekst (npr. "Ovo nije deo tvog paketa").
- **Ograničenja i dalje proverava API** (odluka 0012). Zaključavanje u aplikaciji je samo prikaz; API odbija upis preko paketa sa 403 `/problems/plan-limit-exceeded`.
- **Izvori `app_store` i `google_play` ostaju u šemi**, ali se zasad ne implementiraju: nema App Store Server API-ja ni Play Developer API-ja.
- **Do izbora procesora** paketi se daju ručno: `billing:grant --email=... --plan=cuvar [--until=YYYY-MM-DD]`.

**Posledice:**

- Jedna implementacija naplate umesto tri, bez provizije prodavnica (Apple 15–30%, Google 15%) i bez usklađivanja kupovina između prodavnica.
- Mobilne aplikacije nemaju kod za naplatu, samo čitanje paketa i zaključavanje.
- Korisnik u aplikaciji ne može da kupi paket, pa mora sam da ode na veb. Deo ljudi će zbog toga odustati; to je cena jednostavnosti.
- U API-ju se zasad ništa ne menja: `GET /me/plan`, `subscriptions` i `billing:grant` već postoje.

**Rizik koji treba rešiti pre objave iOS aplikacije:**

- **Apple 3.1.3(b), Multiplatform Services:** aplikacija sme da pusti sadržaj ili funkcije kupljene na vebu "pod uslovom da su te stavke dostupne i kao kupovina u aplikaciji". Spotify ne mora da nudi kupovinu u aplikaciji jer je "reader" aplikacija po pravilu 3.1.3(a), a to važi samo za časopise, novine, knjige, audio, muziku i video. Noro nije u toj grupi.
- Zato je ovaj model na iOS-u u sukobu sa Appleovim pravilima kako glase 17. 12. 2026, i aplikacija može biti odbijena. Mogući izlazi, za odluku pre faze 2:
  1. iOS aplikacija nudi istu pretplatu i kroz kupovinu u aplikaciji (izvor `app_store`, isto jedno pravo). Ostaje jedna implementacija za veb i jedna za Apple.
  2. iOS aplikacija ništa ne zaključava ni ne otključava: iste funkcije za sve, a razlika u paketu je samo na serveru (koliko parcela se prati, radar, istorija). Nije provereno da li bi Apple to prihvatio.
  3. U američkoj prodavnici od 2025. sme dugme ili link ka kupovini na vebu (presuda protiv Applea). To ne rešava ostale zemlje, Srbiju ni EU.
- **Google Play:** nije provereno da li dozvoljava aplikaciju koja samo koristi pretplatu kupljenu na vebu za ovakav servis. Proveriti pre objave Android aplikacije.
- Pravila prodavnica o kupovini van aplikacije razlikuju se po zemljama i često se menjaju, pa se ova odluka ponovo proverava pre objave mobilnih aplikacija.

**Izvori:**

- [App Store Review Guidelines, 3.1.1 i 3.1.3](https://developer.apple.com/app-store/review/guidelines/), pročitano 17. 12. 2026.
