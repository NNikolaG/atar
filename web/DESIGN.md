# Atarov dizajn jezik

Interfejs za praćenje parcela koristi kompaktne redove, neutralne površine i jednu indigo akciju. Naslov grupe određuje hijerarhiju. Primarna akcija završava tekući zadatak. Naziv parcele i tekst promene ostaju čitljivi i kada korisnik uveća tekst.

## Ugovor tokena

| Sloj | Izvor | Kada ga koristiti |
| --- | --- | --- |
| Referentne vrednosti | `src/styles/tokens/_reference.scss` | Paleta, ritam razmaka, radijusi, tipografija i trajanje. Broj u nazivu razmaka označava broj jedinica od 0,25 rem. |
| Semantičke uloge | `src/styles/tokens/_semantic.scss` | Površina, tekst, granica kontrole, akcija, greška i fokus. Ista uloga prati sistemsku temu. |
| Ugovor kontrola | `--atar-control-*`, lokalni `--atar-button-*` | Deljena visina, unutrašnji razmak i radijus. Varijanta dugmeta menja mapiranje interaktivnih boja. |

Za novu komponentu prvo izaberi postojeću ulogu. Ako značenje može nezavisno da se promeni u drugoj temi, uvedi semantički token i proveri obe teme. Sirove boje pripadaju referentnoj paleti. Nazivi uloga čine javni ugovor. Pri preimenovanju zadrži stari naziv kao alias dok se potrošači ne prebace.

## Kontrole i ponašanje

| Element | Ugovor |
| --- | --- |
| `button.atar-button` | Navedi tip dugmeta. Primarna akcija dobija `data-variant="primary"`. Enter i razmak aktiviraju dugme. Atribut `disabled` isključuje aktiviranje i fokus. |
| `button.atar-button[data-icon-only]` | Kvadratno dugme prati visinu kontrole. Ikona koristi `--atar-icon-size` i `aria-hidden="true"`. Obavezno imenuj radnju preko `aria-label`. Za sporedne radnje uz sadržaj koristi `data-variant="ghost"`. |
| `input.atar-input` | Poveži polje sa vidljivom oznakom kroz `label.atar-field`. Koristi nativne uslove validacije. Kod aplikativne greške postavi `aria-invalid="true"` i poveži uputstvo za ispravku kroz `aria-describedby`. |
| `atar-select` | Birač jedne vrednosti koristi Angular Aria combobox i listbox. Vidljiva oznaka imenuje kontrolu. Kontura ističe aktivnu stavku, a kvačica označava potvrđenu vrednost. Escape zatvara listu. |
| `label.atar-check` | U oznaku smesti nativni checkbox i naziv izbora. Klik na tekst i razmak na fokusiranom okviru menjaju izbor. |
| `details.atar-disclosure` | Prvo dete je `summary` sa nazivom sadržaja. Enter ili razmak otvaraju i zatvaraju detalje. |

Sistemska tema bira kontrast površina. Fokus ima odvojenu konturu. Prelazi boje prate postavku smanjenog kretanja, a primarni grubi pokazivač povećava visinu kontrola na 2,75 rem. Pri izmeni proveri Tab i Shift+Tab, aktiviranje tastaturom, validaciju, čitljivost pri uvećanju i oba režima boja. Na početnom ekranu aplikacije primer koristi samo lokalno stanje.

## Pregled tema

Kartica „Tokeni” prikazuje uzorke po semantičkoj ulozi. Širina indigo trake odgovara razmaku u stvarnoj veličini. Uzorci teksta koriste ceo tipografski token, uključujući debljinu i visinu reda. Radijusi su prikazani na jednako velikim površinama radi poređenja.

Pretraga prihvata naziv, CSS izraz, opis ili grupu. Velika slova i dijakritici ne utiču na rezultate. Prazna pretraga vraća sve grupe. Nazivi promenljivih koriste `--atar-code`, font jednake širine znakova.

Dugme uz uzorak kopira izraz poput `var(--atar-surface)` koji prati temu. Fokus ostaje na dugmetu. Kvačica traje dve sekunde, a čitač ekrana dobija potvrdu kroz `role="status"`. Kada pregledač ne dozvoli kopiranje, ceo izraz je dostupan za ručno kopiranje do naredne pretrage ili pokušaja.

Izbor „Sistemska” prati promene izgleda operativnog sistema dok je stranica otvorena. „Svetla” i „Tamna” važe za trenutni prikaz i uključuju nativne kontrole. Povratak na „Sistemska” odmah vraća sistemsku postavku. Pregled semantičkih boja koristi iste promenljive kao kontrole. Razdelnik odvaja grupe sadržaja, dok izraženija ivica označava interaktivno polje.

Pritisak pokazivačem blago smanjuje dugme do 97% veličine bez pomeranja okolnih kontrola. Fokus tastature ostaje stabilan. Postavka smanjenog kretanja uklanja skaliranje.

## Izbor i potvrda

Radio grupa koristi `fieldset.atar-radio-group` sa vidljivim nazivom u elementu `legend`. Opcije imaju zajednički atribut `name`. Tab ulazi na izabranu opciju, strelice menjaju izbor unutar grupe, a cela oznaka služi kao meta pokazivača.

Modalni dijalog koristi `dialog.atar-dialog`, naslov povezan preko `aria-labelledby` i `showModal()`. U primeru sloja karte fokus pri otvaranju dobija primenjena opcija. Izbor u dijalogu je privremen do potvrde. Escape i „Otkaži” odbacuju izmenu. Zatvaranje vraća fokus na „Promeni sloj”. Na uskom ekranu dijalog zadržava spoljašnju marginu, a višak sadržaja može da se skroluje.

## Greška u polju

Primer naziva parcele proverava nativne uslove `required` i `pattern` po izlasku iz polja i pri pokušaju primene. Poruka u elementu `.atar-field-error` kaže kako ispraviti unos. Polje dobija `aria-invalid="true"` i vezu sa porukom kroz `aria-describedby`. Pri neuspešnoj primeni fokus se vraća na polje. Ispravan unos odmah uklanja prikazanu grešku. „Poništi” vraća početno stanje.

## Filtriranje liste

„Vrsta promene” primenjuje izbor odmah. Fokus ostaje na biraču, pa korisnik može strelicama da prođe kroz više opcija. Angular Signal Forms povezuje vrednost komponente `atar-select` sa prikazanom listom. Ista statusna poruka (`role="status"`) čitaču ekrana najavljuje broj rezultata ili da je lista prazna. Izbor „Sve vrste” vraća ceo spisak. Primer koristi lokalne podatke.

## Kartice

Grupa koristi Angular Aria direktive `ngTabs`, `ngTabList`, `ngTab` i `ngTabPanel`. Isto polje `value` povezuje dugme sa panelom. U pregledu dizajn sistema sadržaj je lokalni, pa strelice odmah prikazuju odgovarajući panel. Izabrana kartica ima podvučenu ivicu, a fokus tastature zasebnu konturu. Neaktivni panel ostaje u dokumentu da sačuva unete vrednosti i izbor filtera.

## Meni akcija

`atar-action-menu` prima pristupačan naziv kroz `label` i niz komandi kroz `actions`. Svaka komanda ima jedinstven, neprazan `value` i vidljiv `label`. Događaj `selected` vraća identifikator komande. Roditelj upravlja stanjem i tekstom sledeće radnje.

Angular Aria povezuje `ngMenuTrigger`, `ngMenu` i `ngMenuItem`. Enter otvara meni, strelice pomeraju fokus, a Enter potvrđuje komandu. Escape zatvara meni i vraća fokus na okidač. Klik van menija ga zatvara. U pregledačima sa podrškom za CSS pozicioniranje uz sidro meni može promeniti stranu uz ivicu ekrana.

## Nazivi dugmadi sa ikonicom

`button[atarTooltip]` koristi isti kratak tekst za pristupačno ime i vizuelni opis. Fokus tastature prikazuje opis odmah. Pokazivač ga prikazuje posle 400 ms, a prelazak na susednu ikonicu u roku od 300 ms preskače čekanje. Pokazivač može preći na sam opis. Escape ga zatvara bez pomeranja fokusa. Na dodir dugme odmah izvršava radnju.

Za kontrast opisa služe `--atar-tooltip-surface` i `--atar-tooltip-text`. Meni i opis koriste zajedničku senku `--atar-popup-shadow`. Širinu menija određuje `--atar-menu-width`.
