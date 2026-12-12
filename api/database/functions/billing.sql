-- Funkcije domena billing. Trenutna verzija; u bazu ulaze kopijom u migraciji (database/CLAUDE.md).

-- billing_status je paket koji korisnik sada ima i koliko ga troši. Paket je najbolji (najveći
-- rank) iz važećih pretplata; pretplate smeju da se preklapaju (kupljena na vebu i u
-- prodavnici aplikacija, probni period uz plaćenu). Bez važeće pretplate važi podrazumevani
-- paket. Od dve pretplate na isti paket važi ona koja duže traje. U potrošnju ulaze samo
-- parcele pod nadzorom; pauzirana parcela ne troši paket.
create or replace function billing_status(user_id bigint)
returns table (
    plan_code text,
    plan_name text,
    max_parcels integer,
    max_area_ha numeric,
    ends_at timestamptz,
    parcels bigint,
    area_ha numeric
)
language sql
stable
as $$
    with current_plan as (
        select p.code, p.name, p.max_parcels, p.max_area_ha, p.rank, s.ends_at
        from subscriptions s
        join plans p on p.id = s.plan_id
        where s.user_id = billing_status.user_id
          and s.starts_at <= now()
          and (s.ends_at is null or s.ends_at > now())
        union all
        select p.code, p.name, p.max_parcels, p.max_area_ha, p.rank, null
        from plans p
        where p.is_default
        order by rank desc, ends_at desc nulls first
        limit 1
    )
    select c.code, c.name, c.max_parcels, c.max_area_ha, c.ends_at, u.parcels, u.area_ha
    from current_plan c
    cross join (
        select count(*) as parcels, coalesce(sum(p.area_ha), 0) as area_ha
        from parcels p
        where p.user_id = billing_status.user_id and p.monitoring_status = 'active'
    ) u
$$;
