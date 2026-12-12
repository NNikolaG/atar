-- Ko je pauzirao nadzor parcele (odluka docs/odluke/0012-paketi-kao-podaci.md): korisnik ili
-- paket koji je postao manji. Paket nastavlja samo parcele koje je sam pauzirao.
alter table parcels add column monitoring_paused_by text check (monitoring_paused_by in ('user', 'plan'));

update parcels set monitoring_paused_by = 'user' where monitoring_status = 'paused';

alter table parcels add constraint parcels_monitoring_paused_by_status_check
    check ((monitoring_status = 'paused') = (monitoring_paused_by is not null));

-- Raspored traži korisnike sa parcelama koje je pauzirao paket.
create index parcels_paused_by_plan_idx on parcels (user_id) where monitoring_paused_by = 'plan';

-- Kopija iz database/functions/billing.sql.
-- billing_fit_monitoring usklađuje nadzor korisnika sa paketom: prate se parcele koje staju u
-- paket, prvo one koje se već prate, pa najstarije. Prateća parcela koja ne staje pauzira se
-- (monitoring_paused_by = 'plan'), a parcela koju je pauzirao paket nastavlja se kad stane.
-- Parcele koje je pauzirao korisnik se ne diraju. Vraća parcele kojima je promenjen nadzor.
-- Pozivalac prvo zaključava red korisnika (billing.Lock), kao i upis parcele.
create or replace function billing_fit_monitoring(user_id bigint)
returns table (parcel_id bigint, parcel_name text, new_status text)
language plpgsql
as $$
declare
    s record;
    p record;
    used_parcels integer := 0;
    used_area numeric := 0;
begin
    select * into s from billing_status(billing_fit_monitoring.user_id);
    for p in
        select x.id, x.name, x.area_ha, x.monitoring_status
        from parcels x
        where x.user_id = billing_fit_monitoring.user_id
          and (x.monitoring_status = 'active' or x.monitoring_paused_by = 'plan')
        order by x.monitoring_status = 'active' desc, x.created_at, x.id
    loop
        if (s.max_parcels is null or used_parcels < s.max_parcels)
           and (s.max_area_ha is null or used_area + p.area_ha <= s.max_area_ha) then
            used_parcels := used_parcels + 1;
            used_area := used_area + p.area_ha;
            if p.monitoring_status = 'paused' then
                update parcels set monitoring_status = 'active', monitoring_paused_by = null, updated_at = now()
                where id = p.id;
                parcel_id := p.id; parcel_name := p.name; new_status := 'active';
                return next;
            end if;
        elsif p.monitoring_status = 'active' then
            update parcels set monitoring_status = 'paused', monitoring_paused_by = 'plan', updated_at = now()
            where id = p.id;
            parcel_id := p.id; parcel_name := p.name; new_status := 'paused';
            return next;
        end if;
    end loop;
end
$$;
