-- Merenja satelitskih indeksa po parceli i snimku (domen observations), isti oblik kao Sample
-- iz analysis/ (faza 0). Iz njih detektor u alerts računa promene, pa se čuvaju svi percentili
-- i udeli SCL klasa: promena pravila detektora ne traži novo preuzimanje.
-- Godišnje particije (database/CLAUDE.md, pravilo 12).
create table observations (
    id bigint generated always as identity,
    parcel_id bigint not null references parcels (id) on delete cascade,
    sensor text not null check (sensor in ('s2', 's1-asc', 's1-desc')),
    acquired date not null,
    index text not null check (index in ('ndvi', 'nbr', 'vv', 'vh')),
    -- Statistika je null kad snimak nad parcelom nema nijedan validan piksel.
    mean double precision,
    std double precision,
    p2 double precision,
    p5 double precision,
    p10 double precision,
    p25 double precision,
    p50 double precision,
    p75 double precision,
    p90 double precision,
    pixels integer not null check (pixels >= 0),
    valid_fraction double precision not null check (valid_fraction between 0 and 1),
    resolution_m smallint not null check (resolution_m > 0),
    -- Sentinel-2 SCL klase među validnim pikselima (udeo); null za radar.
    scl_dark double precision check (scl_dark between 0 and 1),
    scl_shadow double precision check (scl_shadow between 0 and 1),
    scl_vegetation double precision check (scl_vegetation between 0 and 1),
    scl_bare double precision check (scl_bare between 0 and 1),
    scl_water double precision check (scl_water between 0 and 1),
    created_at timestamptz not null default now(),
    primary key (id, acquired),
    -- Ponovljen posao preuzimanja ne upisuje isto merenje dvaput.
    unique (parcel_id, sensor, index, acquired)
) partition by range (acquired);

-- observations_create_partitions pravi godišnje particije tabele observations za dati raspon
-- godina, ako ih još nema. Raspored je zove svakog dana za sledeću godinu.
create or replace function observations_create_partitions(from_year integer, to_year integer)
returns void
language plpgsql
as $$
begin
    for y in from_year..to_year loop
        execute format(
            'create table if not exists %I partition of observations for values from (%L) to (%L)',
            'observations_' || y, make_date(y, 1, 1), make_date(y + 1, 1, 1));
    end loop;
end
$$;

-- Sentinel-2 snima od 2015, Sentinel-1 od 2014; osnovica traži bar dve godine pre nadzora.
select observations_create_partitions(2014, 2027);
