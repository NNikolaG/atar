# 0003: PostgreSQL radi što više posla

Datum: 11. 12. 2026.

**Kontekst:** Želimo što manje pokretnih delova i što manje Pythona na serveru.

**Odluka:** PostgreSQL 18 sa PostGIS (geometrija, vektorske pločice), pgmq (red poslova umesto Redisa) i pg_cron (raspored). Vremenske serije u particionisanim tabelama. Do 500 parcela obradu radi Sentinel Hub, pa Python na serveru ne treba.

**Posledice:** Logika nad prostorom i vremenskim serijama je u SQL funkcijama i ne zavisi od okvira API-ja. Python se uvodi tek za sopstvenu obradu celih scena i InSAR.
