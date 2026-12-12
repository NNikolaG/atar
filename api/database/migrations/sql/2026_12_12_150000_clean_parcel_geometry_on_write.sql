-- Granica parcele se čisti pri svakom upisu; geometry_updated_at se ne menja kad granica ostane ista.

-- parcels_before_write je okidač tabele parcels: svaka granica, ko god je upisuje (API, probni
-- podaci, obrada), prolazi kroz parcels_clean_geometry. Vreme izmene granice upisuje onaj ko
-- šalje granicu (API, po svom satu, kao updated_at); ako je granica ista kao pre, okidač
-- vraća staro vreme (ugovor: Parcel.geometry_updated_at).
create or replace function parcels_before_write()
returns trigger
language plpgsql
as $$
begin
    new.geometry := parcels_clean_geometry(new.geometry);
    if tg_op = 'UPDATE' and st_orderingequals(new.geometry, old.geometry) then
        new.geometry_updated_at := old.geometry_updated_at;
    end if;

    return new;
end
$$;

create trigger parcels_before_write
    before insert or update of geometry on parcels
    for each row execute function parcels_before_write();
