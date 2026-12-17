-- Upozorenje u dva nivoa (odluka 0017, ugovor: Alert.status). candidate: sumnjiv snimak koji
-- pravilo još nije potvrdilo; vidi se samo u aplikaciji. confirmed: upozorenje kao do sada, uz
-- obaveštenje. dismissed: kandidat koji sledeći snimak nije potvrdio. Postojeća upozorenja su
-- potvrđena; posle toga status uvek upisuje obrada.
alter table alerts
    add column status text not null default 'confirmed' check (status in ('candidate', 'confirmed', 'dismissed'));
alter table alerts alter column status drop default;

-- Kandidat bez poslednjeg čistog snimka vidi se samo na jednom snimku: od i do su isti dan.
alter table alerts
    drop constraint alerts_check,
    add constraint alerts_observed_check check (observed_from <= observed_to);

-- Ponovljen posao obrade ne pravi isto potvrđeno upozorenje dvaput. Kandidati su van ovog
-- pravila: odbačen kandidat ne sme da smeta kasnijem upozorenju istog dana.
alter table alerts drop constraint alerts_parcel_id_kind_observed_to_key;
create unique index alerts_confirmed_observed_to_key on alerts (parcel_id, kind, observed_to) where status = 'confirmed';

-- Parcela ima najviše jednog otvorenog kandidata.
create unique index alerts_open_candidate_key on alerts (parcel_id) where status = 'candidate';
