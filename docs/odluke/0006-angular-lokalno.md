# 0006: Angular lokalno, Docker za produkciju

Datum: 11. 12. 2026.

**Kontekst:** Na macOS-u Docker vidi fajlove preko deljenog foldera, pa je praćenje izmena sporije i `node_modules` traži poseban volume.

**Odluka:** U razvoju `ng serve` radi direktno na računaru, sa proxy-jem ka API-ju u Dockeru. Produkcijski build ide kroz Docker (Node za build, Caddy za statičke fajlove).

**Posledice:** Lokalno je potreban Node (verzija u `web/.nvmrc`). Razlike u okruženju se vide u produkcijskom build-u pre objave.
