-- Pretplate iz naplate na svakoj platformi (odluka docs/odluke/0015-naplata-po-platformi-ista-pretplata.md):
-- veb procesor, App Store i Google Play upisuju u subscriptions kroz isti upsert po
-- (source, external_id).

-- Stanje pretplate kako ga javlja izvor. Pretplata važi u svom periodu dok je aktivna, u periodu
-- odlaganja posle neuspelog plaćanja (grace_period) ili otkazana do kraja perioda (canceled);
-- istekla (expired) i ona sa vraćenim novcem (refunded) ne važe, ma kakav bio ends_at.
alter table subscriptions add column status text not null default 'active'
    check (status in ('active', 'grace_period', 'canceled', 'expired', 'refunded'));

-- Vreme događaja kod izvora (Paddle occurred_at, Apple signedDate, vreme čitanja stanja iz Google
-- Play-a). Obaveštenja stižu i ponovo i van redosleda, pa upis menja red samo kad je događaj
-- noviji od upisanog. Ručne i probne pretplate ga nemaju.
alter table subscriptions add column source_event_at timestamptz;

alter table subscriptions add constraint subscriptions_external_check
    check ((source in ('manual', 'trial')) = (external_id is null and source_event_at is null));

-- Šifra proizvoda kod izvora naplate, da događaj iz prodavnice nađe paket. Jedan paket može imati
-- više proizvoda kod istog izvora (mesečni i godišnji). Cene ne držimo (odluka 0012).
create table plan_products (
    id bigint generated always as identity primary key,
    plan_id bigint not null references plans (id) on delete restrict,
    source text not null check (source in ('paddle', 'app_store', 'google_play')),
    product_id text not null check (length(product_id) between 1 and 200),
    created_at timestamptz not null default now(),
    unique (source, product_id)
);

create index plan_products_plan_id_idx on plan_products (plan_id);

-- Kopija iz database/functions/billing.sql. Menja se oblik rezultata, pa create or replace nije
-- dovoljan.
drop function billing_status(bigint);

-- billing_status je paket koji korisnik sada ima i koliko ga troši. Paket je najbolji (najveći
-- rank) iz važećih pretplata; pretplate smeju da se preklapaju (kupljena na vebu i u
-- prodavnici aplikacija, probni period uz plaćenu). Bez važeće pretplate važi podrazumevani
-- paket. Od dve pretplate na isti paket važi ona koja duže traje. Pretplata važi u svom
-- periodu, osim kad je izvor javio da je istekla ili da je novac vraćen. U potrošnju ulaze
-- samo parcele pod nadzorom; pauzirana parcela ne troši paket. source i status su od važeće
-- pretplate; za podrazumevani paket su null.
create or replace function billing_status(user_id bigint)
returns table (
    plan_code text,
    plan_name text,
    max_parcels integer,
    max_area_ha numeric,
    ends_at timestamptz,
    source text,
    status text,
    parcels bigint,
    area_ha numeric
)
language sql
stable
as $$
    with current_plan as (
        select p.code, p.name, p.max_parcels, p.max_area_ha, p.rank, s.ends_at, s.source, s.status
        from subscriptions s
        join plans p on p.id = s.plan_id
        where s.user_id = billing_status.user_id
          and s.status in ('active', 'grace_period', 'canceled')
          and s.starts_at <= now()
          and (s.ends_at is null or s.ends_at > now())
        union all
        select p.code, p.name, p.max_parcels, p.max_area_ha, p.rank, null, null, null
        from plans p
        where p.is_default
        order by rank desc, ends_at desc nulls first
        limit 1
    )
    select c.code, c.name, c.max_parcels, c.max_area_ha, c.ends_at, c.source, c.status, u.parcels, u.area_ha
    from current_plan c
    cross join (
        select count(*) as parcels, coalesce(sum(p.area_ha), 0) as area_ha
        from parcels p
        where p.user_id = billing_status.user_id and p.monitoring_status = 'active'
    ) u
$$;
