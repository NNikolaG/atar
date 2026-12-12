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

-- Parcele korisnika (ugovor: Parcel). Površina, sredina i ograničen nadzor računaju se iz
-- granice, pa ne mogu da se raziđu sa njom.
create table parcels (
    id bigint generated always as identity primary key,
    public_id uuid not null default uuidv7() unique,
    user_id bigint not null references users (id) on delete cascade,
    -- Srpski redosled za liste: C, Č, Ć ... S, Š ... Z, Ž.
    name text collate "sr-Latn-x-icu" not null check (length(name) between 1 and 100),
    land_type text not null check (land_type in ('forest', 'orchard', 'field', 'meadow', 'plot')),
    geometry geometry(MultiPolygon, 4326) not null check (st_isvalid(geometry) and not st_isempty(geometry)),
    area_ha numeric(10, 2) generated always as (round((st_area(geometry::geography) / 10000)::numeric, 2)) stored,
    center geometry(Point, 4326) generated always as (st_pointonsurface(geometry)) stored,
    -- Ispod 0,5 ha ili uža od 30 m (tri piksela Sentinel-2): vide se samo promene na celoj parceli.
    monitoring_limited boolean generated always as (
        st_area(geometry::geography) < 5000
        or st_isempty(st_buffer(geometry::geography, -15)::geometry)
    ) stored,
    monitoring_status text not null default 'active' check (monitoring_status in ('active', 'paused')),
    place text check (length(place) between 1 and 200),
    geometry_updated_at timestamptz not null default now(),
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

-- Lista parcele po imenu sa kursorom; pokriva i strani ključ.
create index parcels_user_id_name_idx on parcels (user_id, name, id);
create index parcels_geometry_idx on parcels using gist (geometry);
