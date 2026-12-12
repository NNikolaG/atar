# 0010: Red poslova: database drajver Laravel Go-a

Datum: 12. 12. 2026.

**Kontekst:** Odluka 0003 je predvidela pgmq kao red poslova, a plan API-ja sopstveni `queue.Driver` nad pgmq-om. Pre pisanja proveren je ugovor koji okvir traži (`queuetest.TestDriver`) i pgmq 1.13:

- Drajver je izvodljiv, ali da stari radnik ne bi obrisao posao koji je u međuvremenu uzeo drugi, brisanje i produženje moraju da idu direktno u interne pgmq tabele (`pgmq.q_<red>`, kolona `read_ct`), mimo javnih funkcija.
- Laravel posao je niz bajtova, a pgmq poruka `jsonb`, pa bi se posao čuvao kao JSON tekst. Python ga ne bi čitao ništa lakše nego iz tabele `jobs`.
- pgmq ne razlikuje posao koji čeka odlaganje od posla koji radnik drži, pa `queue.Sizes` ne bi radio.
- Ugrađeni `database` drajver radi nad istim Postgresom (`FOR UPDATE SKIP LOCKED`), okvir ga testira, a tabele `jobs` i `failed_jobs` već postoje.

**Odluka:** Poslovi API-ja (mejlovi, provere scena, upozorenja, izveštaji) idu kroz `database` drajver; radnik je `queue:work`. Raspored poslova radi Laravel raspoređivač. pg_cron ostaje za zadatke koji su čist SQL (npr. nove particije). pgmq ostaje instaliran za razmenu sa Python obradom (`processing/`), kad ona nastane.

**Posledice:** Nema našeg koda za red. Neuspeli poslovi se vide i ponavljaju komandama okvira (`queue:failed`, `queue:retry`). Redovi `observations`, `notifications` i `reports` u pgmq-u su uklonjeni migracijom, jer ih niko ne koristi; postaju imena Laravel redova.
