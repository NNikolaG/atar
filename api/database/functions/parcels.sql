-- Funkcije domena parcels. Trenutna verzija; u bazu ulaze kopijom u migraciji (database/CLAUDE.md).

-- parcels_clean_geometry pravi ispravan MultiPolygon od granice koju je korisnik nacrtao ili
-- uvezao: ispravlja samopresecanja, odbacuje linije i tačke koje ST_MakeValid ume da
-- napravi od izrođenih delova i uklanja visinu. Prazan rezultat znači da od granice nije
-- ostala nijedna površina; tabela parcels ga odbija.
create or replace function parcels_clean_geometry(g geometry)
returns geometry
language sql
immutable strict parallel safe
as $$
    select st_multi(st_collectionextract(st_makevalid(st_force2d(g)), 3))
$$;

-- parcels_before_write je okidač tabele parcels: svaka granica, ko god je upisuje (API, probni
-- podaci, obrada), prolazi kroz parcels_clean_geometry, a mesto se izvodi iz granica opština.
-- Vreme izmene granice upisuje onaj ko šalje granicu (API, po svom satu, kao updated_at); ako
-- je granica ista kao pre, okidač vraća staro vreme (ugovor: Parcel.geometry_updated_at).
create or replace function parcels_before_write()
returns trigger
language plpgsql
as $$
begin
    new.geometry := parcels_clean_geometry(new.geometry);
    new.place := municipalities_place(new.geometry);
    if tg_op = 'UPDATE' and st_orderingequals(new.geometry, old.geometry) then
        new.geometry_updated_at := old.geometry_updated_at;
    end if;

    return new;
end
$$;
