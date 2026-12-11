# 0005: Nativne mobilne aplikacije

Datum: 11. 12. 2026.

**Kontekst:** Mobilna aplikacija treba dobru mapu, lokaciju na terenu i pozadinska obaveštenja.

**Odluka:** iOS u Swift i SwiftUI, Android u Kotlin i Jetpack Compose; MapLibre Native na obe. Klijent za API se generiše iz `contracts/openapi.yaml`. Push: APNs i Firebase Cloud Messaging.

**Posledice:** Dva koda za mobilne; zajednički su samo ugovor API-ja i design language (tokeni iz `web/src/styles/tokens/`).
