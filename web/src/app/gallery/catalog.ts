export interface CatalogPage {
  path: string;
  title: string;
  description: string;
  selector?: string;
}

export const overview: CatalogPage = {
  path: '', title: 'Kontrole i tokeni',
  description: 'Isprobaj praćenje parcele na lokalnim podacima. U katalogu možeš pregledati svaku kontrolu zasebno.',
};

export const tokens: CatalogPage = {
  path: 'tokens', title: 'Tokeni',
  description: 'Pretraži boje, tipografiju, razmake, veličine, senke, kretanje i radijuse. Kopiraj CSS izraz uz željeni uzorak.',
};

function page(id: string, title: string, selector: string, description: string): CatalogPage {
  return { path: 'components/' + id, title, selector, description };
}

export const groups = [
  { title: 'Osnove', pages: [overview, tokens] },
  { title: 'Provera', pages: [
    page('states', 'Stanja kontrola', '.atar-button · .atar-input', 'Uporedi stanja u obe teme. Koristi Tab za fokus i zadrži pritisak za aktivno stanje.'),
  ] },
  { title: 'Unos i izbor', pages: [
    page('textarea', 'Višelinijski unos', 'textarea.atar-input', 'Upiši belešku. Polje možeš proširiti po visini.'),
    page('slider', 'Klizač', 'input.atar-slider', 'Strelicama podešavaš osetljivost u koracima od pet procenata.'),
    page('file-picker', 'Izbor fajla', 'atar-file-picker', 'Izaberi ili prevuci jedan fajl sa granicama parcele. Fajl ostaje na uređaju.'),
    page('chip', 'Filter oznaka', '.atar-chip', 'Ukloni pojedinačan filter bez promene ostalih uslova.'),
    page('button', 'Dugme', '.atar-button', 'Primarna akcija završava zadatak. Sporedne akcije koriste neutralno ili nenaglašeno dugme.'),
    page('input', 'Tekstualno polje', '.atar-input', 'Oznaka ostaje vidljiva tokom unosa. Objašnjenje greške se prikazuje uz polje.'),
    page('checkbox', 'Potvrdni okvir', '.atar-check', 'Označi jednu ili više nezavisnih opcija. Klik na oznaku menja izbor.'),
    page('switch', 'Prekidač', 'input[role="switch"]', 'Postavka se primenjuje odmah. Razmak menja stanje fokusiranog prekidača.'),
    page('radio', 'Radio grupa', '.atar-radio-group', 'Jedna opcija je izabrana. Strelice pomeraju izbor unutar grupe.'),
    page('segments', 'Segmenti', '.atar-segments', 'Kratke, međusobno isključive opcije stoje jedna uz drugu.'),
    page('select', 'Birač', 'atar-select', 'Otvori listu, pomeri se strelicama i potvrdi izbor tasterom Enter. Escape zatvara listu.'),
    page('multi-select', 'Višestruki izbor', 'atar-multi-select', 'Razmak menja izbor aktivne stavke. Lista ostaje otvorena za sledeći izbor.'),
    page('date', 'Datum', 'input[type="date"]', 'Pregledač određuje kalendar i lokalni format datuma.'),
    page('date-range', 'Period', 'atar-date-range', 'Izaberi dan ili oba kraja perioda. Promena važi nakon potvrde.'),
  ] },
  { title: 'Navigacija', pages: [
    page('breadcrumbs', 'Putanja', '.atar-breadcrumbs', 'Link vodi do prethodnog nivoa. Poslednja stavka označava trenutnu stranicu.'),
    page('tabs', 'Kartice', 'ngTabs', 'Strelice menjaju karticu. Unos u skrivenom panelu ostaje sačuvan.'),
    page('accordion', 'Sklopivi odeljci', 'ngAccordionGroup', 'Strelice pomeraju fokus između naslova. Enter ili razmak otvara sadržaj.'),
    page('menu', 'Meni akcija', 'atar-action-menu', 'Dugme otvara komande za izabranu parcelu. Escape vraća fokus na dugme.'),
    page('context-menu', 'Kontekstni meni', 'openContext(event)', 'Klikni desnim tasterom na parcelu ili pritisni Shift + F10 na dugmetu za akcije.'),
    page('commands', 'Paleta komandi', 'atar-command-palette', 'Ctrl + K ili ⌘ + K otvara pretragu sa bilo koje stranice. Enter izvršava komandu.'),
  ] },
  { title: 'Poruke i slojevi', pages: [
    page('alert', 'Poruka u sadržaju', '.atar-alert', 'Poruka ostaje uz sadržaj na koji se odnosi. Naslov objašnjava stanje i bez boje.'),
    page('empty', 'Prazno stanje', '.atar-empty', 'Prikaži razlog praznog rezultata i ponudi sledeći korak.'),
    page('drawer', 'Bočni panel', 'dialog.atar-drawer', 'Otvori detalje bez napuštanja stranice. Escape zatvara panel i vraća fokus.'),
    page('dialog', 'Dijalog', 'dialog.atar-dialog', 'Fokus ostaje u dijalogu. Escape odbacuje nepotvrđene izmene.'),
    page('popover', 'Iskačuća pomoć', '.atar-popover', 'Otvori dodatno objašnjenje. Escape ili klik van sadržaja zatvara pomoć.'),
    page('tooltip', 'Opis dugmeta', 'button[atarTooltip]', 'Zadrži pokazivač iznad ikone ili dođi do nje tasterom Tab.'),
    page('toast', 'Potvrda akcije', 'atar-toast', 'Potvrda traje četiri sekunde. Sledeća poruka zamenjuje prethodnu bez preuzimanja fokusa.'),
    page('badge', 'Oznaka', '.atar-badge', 'Tekst prenosi stanje čak i kada korisnik ne razlikuje boje.'),
  ] },
  { title: 'Raspored', pages: [
    page('stack', 'Vertikalni niz', '.atar-stack', 'Jednak razmak razdvaja povezane stavke.'),
    page('inline', 'Horizontalni niz', '.atar-inline', 'Stavke prelaze u sledeći red kada nema dovoljno mesta.'),
    page('surface', 'Površina', '.atar-surface', 'Neutralna površina prati temu. Sadržaj određuje unutrašnji razmak.'),
    page('panel', 'Panel', '.atar-panel', 'Promeni gustinu prikaza i uporedi razmake unutar panela.'),
    page('toolbar', 'Traka alata', 'ngToolbar', 'Tab ulazi u traku. Strelice pomeraju fokus između komandi.'),
    page('button-group', 'Grupa dugmadi', '.atar-button-group', 'Povezane akcije dele ivicu. Svako dugme ostaje dostupno preko tastera Tab.'),
    page('separator', 'Razdelnik', '.atar-separator', 'Odvoji grupe sadržaja vodoravno ili uspravno.'),
    page('scroll', 'Oblast za pomeranje', '.atar-scroll', 'Fokusiraj oblast pa koristi strelice ili Page Down za pregled.'),
    page('split', 'Podeljeni panel', 'atar-split-panel', 'Prevuci razdelnik ili koristi strelice. Home i End pomeraju ga do granica.'),
    page('list-item', 'Stavka liste', '.atar-list-item', 'Izaberi lokacije. Fokus, pritisak i trajni izbor imaju zasebna stanja.'),
  ] },
  { title: 'Podaci', pages: [
    page('avatar', 'Avatar', 'atar-avatar', 'Inicijali imena i prezimena zamenjuju nedostupnu fotografiju.'),
    page('spinner', 'Indikator rada', '.atar-spinner', 'Tekst opisuje radnju i kada je kretanje isključeno.'),
    page('kbd', 'Prečice', 'kbd.atar-kbd', 'Svaki taster ima zasebnu oznaku. Isprobaj prečicu za komande.'),
    page('table', 'Tabela', 'atar-data-table', 'Filtriraj promene i klikni na naziv kolone za sortiranje. Ponovni klik obrće redosled.'),
    page('pagination', 'Stranice', 'atar-pagination', 'Strelice vode do susednih stranica. Na granici dugme zadržava fokus.'),
    page('progress', 'Napredak', 'progress.atar-progress', 'Za poznat obim posla prikaži udeo završenog rada. Za nepoznato trajanje izostavi vrednost.'),
    page('skeleton', 'Učitavanje', '.atar-skeleton', 'Privremeni redovi čuvaju mesto dok se sadržaj učitava.'),
  ] },
];

export const pages = groups.flatMap(group => group.pages);
