-- Paketi i pretplate (odluka docs/odluke/0012-paketi-kao-podaci.md). Ograničenja paketa su
-- podaci: menjaju se novom migracijom, bez izmene koda i bez nove verzije aplikacija, jer ih
-- klijenti čitaju iz API-ja (getMyPlan). Cene ovde ne postoje: drži ih onaj ko naplaćuje
-- (Paddle, App Store, Google Play, faktura).
create table plans (
    id bigint generated always as identity primary key,
    -- Stalni kod paketa; po njemu ga prepoznaju klijenti i naplata.
    code text not null unique check (code ~ '^[a-z][a-z0-9_]{0,39}$'),
    name text not null check (length(name) between 1 and 100),
    -- Veći je bolji paket; od preklopljenih pretplata važi najbolja.
    rank smallint not null unique,
    -- Paket korisnika bez važeće pretplate; tačno jedan.
    is_default boolean not null default false,
    -- null znači bez ograničenja.
    max_parcels integer check (max_parcels > 0),
    max_area_ha numeric(10, 2) check (max_area_ha > 0),
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

create unique index plans_is_default_idx on plans (is_default) where is_default;

-- Pretplata daje korisniku paket od starts_at do ends_at (null: dok se ne otkaže). Izvor je
-- onaj ko je naplatio; external_id je njegov broj pretplate, da se obaveštenja o plaćanju
-- (webhook) upišu tačno jednom.
create table subscriptions (
    id bigint generated always as identity primary key,
    user_id bigint not null references users (id) on delete cascade,
    plan_id bigint not null references plans (id) on delete restrict,
    source text not null check (source in ('manual', 'trial', 'paddle', 'app_store', 'google_play')),
    external_id text check (length(external_id) between 1 and 200),
    starts_at timestamptz not null default now(),
    ends_at timestamptz check (ends_at > starts_at),
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    unique (source, external_id)
);

create index subscriptions_user_id_idx on subscriptions (user_id);
create index subscriptions_plan_id_idx on subscriptions (plan_id);

-- Početne vrednosti iz docs/plan-proizvoda.md (Paketi); predlog dok se ne usklade cene.
insert into plans (code, name, rank, is_default, max_parcels, max_area_ha) values
    ('free', 'Besplatno', 0, true, 1, 10),
    ('cuvar', 'Čuvar', 10, false, null, 50),
    ('imanje', 'Imanje', 20, false, null, 300);

-- Kopija iz database/functions/billing.sql.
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
