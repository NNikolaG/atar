-- alerts_position kaže gde je zona promene na parceli (ugovor: Alert.position): jedna od osam
-- strana sveta, gledano od sredine parcele, ili center kad je zona blizu sredine (bliže od
-- četvrtine stranice kvadrata iste površine kao parcela).
create or replace function alerts_position(parcel geometry, zone geometry)
returns text
language sql
immutable strict parallel safe
as $$
    with p as (
        select st_pointonsurface(parcel)::geography as from_point,
               st_pointonsurface(zone)::geography as to_point,
               st_area(parcel::geography) as area_m2
    )
    select case
        when st_distance(from_point, to_point) < 0.25 * sqrt(area_m2) then 'center'
        else (array['north', 'north_east', 'east', 'south_east', 'south', 'south_west', 'west', 'north_west'])
            [(floor((degrees(st_azimuth(from_point, to_point)) + 22.5) / 45)::int % 8) + 1]
    end
    from p
$$;

-- Otkrivene promene na parcelama (ugovor: Alert). Zona promene i položaj se čuvaju kakvi su
-- bili pri otkrivanju, i kad se granica parcele kasnije promeni.
create table alerts (
    id bigint generated always as identity primary key,
    public_id uuid not null default uuidv7() unique,
    parcel_id bigint not null references parcels (id) on delete cascade,
    kind text not null check (kind in ('vegetation_loss')),
    confidence text not null check (confidence in ('low', 'medium', 'high')),
    evidence text[] not null check (cardinality(evidence) between 1 and 2 and evidence <@ array['optical', 'radar']),
    geometry geometry(MultiPolygon, 4326) not null check (st_isvalid(geometry) and not st_isempty(geometry)),
    area_ha numeric(10, 2) generated always as (round((st_area(geometry::geography) / 10000)::numeric, 2)) stored,
    center geometry(Point, 4326) generated always as (st_pointonsurface(geometry)) stored,
    position text not null check (position in ('north', 'north_east', 'east', 'south_east', 'south', 'south_west', 'west', 'north_west', 'center')),
    observed_from timestamptz not null,
    observed_to timestamptz not null,
    feedback text check (feedback in ('confirmed', 'false_alarm', 'own_activity')),
    feedback_at timestamptz,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    check (observed_from < observed_to),
    check ((feedback is null) = (feedback_at is null)),
    -- Ponovljen posao obrade ne pravi isto upozorenje dvaput.
    unique (parcel_id, kind, observed_to)
);

-- Lista upozorenja, najnovija prvo; pokriva i strani ključ.
create index alerts_parcel_id_created_at_idx on alerts (parcel_id, created_at desc, id desc);
