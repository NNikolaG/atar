# 0001: Jedan repo za sve delove

Datum: 11. 12. 2026.

**Kontekst:** API, veb, iOS, Android, baza i obrada; jedan developer koji radi sa agentima.

**Odluka:** Jedan GitHub repo, podeljen po folderima, bez git submodule-a. Folderi ne uvoze kod jedni od drugih; ugovori su `contracts/openapi.yaml` i šema u `db/`.

**Posledice:** Izmena API-ja i klijenata ide u jednom commitu. CI se filtrira po putanjama. Deo koji dobije svoj tim izdvaja se preko `git subtree split`.
