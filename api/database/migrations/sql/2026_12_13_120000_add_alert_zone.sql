-- Da li je zona upozorenja izračunata sa snimka (detected) ili je to cela parcela, jer se zna
-- samo da se parcela promenila (parcel; ugovor: Alert.zone). Postojeća upozorenja imaju
-- izračunate zone.
alter table alerts
    add column zone text not null default 'detected' check (zone in ('parcel', 'detected'));
