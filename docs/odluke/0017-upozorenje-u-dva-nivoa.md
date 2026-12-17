# 0017: Upozorenje u dva nivoa: moguća promena, pa potvrda

Datum: 18. 12. 2026.

Dopunjuje odluku 0013 (detektor u Go-u): šta korisnik vidi pre nego što pravilo potvrdi promenu.

**Kontekst:**

- Detektor javlja promenu tek posle više sumnjivih snimaka zaredom: 2 za optiku, 4 za deo parcele (PARTIAL), 3 za radar. To drži lažne uzbune niskim, ali vlasnik saznaje kasnije. Kod požara potvrđeno upozorenje stiže medijanom 4 dana posle požara.
- Faza 0 (`analysis/`, keš, bez novih preuzimanja) na mirnim šumama:
  - kad bi upozorenje išlo već posle prvog sumnjivog snimka, bilo bi 67 lažnih u 72 godine posmatranja, oko jednog godišnje po parceli;
  - potvrđeno upozorenje daje 2 lažna u 72 godine;
  - kod požara prvi sumnjiv snimak dolazi medijanom 1 dan posle požara.

**Odluka** (korisnik je odobrio 18. 12. 2026):

- **Moguća promena (kandidat):** prvi sumnjiv snimak po bilo kom pravilu, dok pravilo još nema potreban broj potvrda.
  - Vidi se samo u aplikaciji, bez push poruke i mejla, i ne ulazi u broj neodgovorenih upozorenja.
  - Kad sledeći upotrebljiv snimak istog pravila nije sumnjiv, kandidat je odbačen.
- **Upozorenje:** isto kao do sada, posle 2, 4 ili 3 sumnjiva snimka zaredom. Tek ono ide kao obaveštenje.
- **U API-ju** je to isti red u `alerts` sa kolonom `status` (`candidate`, `confirmed`, `dismissed`), u ugovoru `Alert.status`.
  - Kad se kandidat potvrdi, isti red (isti `id`) postaje potvrđen, pa klijent ne vidi dve stavke za jednu promenu.
  - Parcela ima najviše jednog kandidata; nepotvrđeni nizovi svih pravila spajaju se u jedan.
  - Niz koji počne u roku od pola godine posle potvrđene promene je ta ista promena, pa nije kandidat (isto pravilo kao kad dva senzora vide istu promenu).
  - Odbačen kandidat ostaje u listi sa statusom `dismissed`; klijent bira da li ga prikazuje kao „nije potvrđeno” ili ga sakriva.

**Posledice:**

- Vlasnik vidi požar ili seču u aplikaciji dan-dva posle snimka, a obaveštenje i dalje stiže samo za potvrđenu promenu.
- Oko jedna lažna moguća promena godišnje po parceli. Zato je tiha i jasno označena kao nepotvrđena.
- Pravila i pragovi se ne menjaju. Go detektor i dalje daje ista potvrđena upozorenja kao `analysis/` (`TestDetectorMatchesAnalysis`).
