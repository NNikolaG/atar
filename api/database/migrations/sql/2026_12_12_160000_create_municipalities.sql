-- Opštine i gradovi Srbije iz OpenStreetMap-a (ODbL), za mesto parcele (ugovor: Parcel.place).
-- Puni ih komanda municipalities:import; odluka docs/odluke/0011-opstine-iz-osm.md.
create table municipalities (
    id bigint generated always as identity primary key,
    osm_id bigint not null unique,
    name text not null check (length(name) between 1 and 200),
    -- OSM admin_level: 7 grad, 8 opština ili gradska opština.
    admin_level smallint not null check (admin_level between 2 and 11),
    geometry geometry(MultiPolygon, 4326) not null check (st_isvalid(geometry) and not st_isempty(geometry)),
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);

create index municipalities_geometry_idx on municipalities using gist (geometry);


-- municipalities_area pravi granicu opštine od linija njenih OSM puteva (uloge outer i inner).
-- Putevi se seku u zajedničkim tačkama (ST_Node), a ST_BuildArea od njih sklapa površinu sa
-- rupama, bez obzira na redosled i smer puteva.
create or replace function municipalities_area(lines geometry)
returns geometry
language sql
immutable strict parallel safe
as $$
    select st_multi(st_collectionextract(st_makevalid(st_buildarea(st_node(lines))), 3))
$$;

-- municipalities_place je ime opštine u kojoj je granica (njena tačka sigurno unutar nje).
-- Opština ili gradska opština (OSM admin_level 8) ima prednost nad gradom (7); van Srbije,
-- ili dok opštine nisu uvezene, rezultat je null.
create or replace function municipalities_place(g geometry)
returns text
language sql
stable strict parallel safe
as $$
    select name
    from municipalities
    where st_intersects(geometry, st_pointonsurface(g))
    order by admin_level desc, osm_id
    limit 1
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
