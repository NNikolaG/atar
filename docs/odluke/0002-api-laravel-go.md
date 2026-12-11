# 0002: API na Laravel Go

Datum: 11. 12. 2026.

**Kontekst:** Laravel je 1. i 2. 12. 2026. izbacio beta okvire za Rust i Go. API je uglavnom nalozi, naplata, obaveštenja i pozivi ka Sentinel Hub-u.

**Odluka:** Laravel Go. Brzo kompajliranje (brz krug rada sa agentima), mali image za besplatan ARM server.

**Posledice:**
- Beta: verzija se zaključava, a dokumentacija okvira se drži u kontekstu agenta (`api/CLAUDE.md`).
- PostGIS nije podržan u ORM-u; prostorni upiti su SQL funkcije u `db/functions/`.
- Plan B: Goravel ili čist Go (pgx); baza i ugovor ostaju isti.
