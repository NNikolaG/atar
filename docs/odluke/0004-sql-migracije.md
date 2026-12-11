# 0004: Šema kroz SQL migracije (dbmate)

Datum: 11. 12. 2026.

**Status:** Zamenjeno odlukom [0008](0008-laravel-migracije.md). Pretpostavka da migracije okvira ne podržavaju PostGIS nije tačna.

**Kontekst:** Šemu koriste API (Laravel Go, beta) i kasnije Python obrada. PostGIS tipovi i funkcije nisu podržani u ORM migracijama okvira.

**Odluka:** Sve izmene šeme su čisti SQL fajlovi u `db/migrations/`, primenjuju se alatom dbmate (jedan binarni fajl, radi u Dockeru). Laravel Go migracije se ne koriste; modeli samo mapiraju postojeće tabele.

**Posledice:** Šema ne zavisi od okvira, pa promena okvira ne dira bazu. Tabele koje okvir očekuje (npr. sesije, poslovi) pišu se ručno u SQL-u.
