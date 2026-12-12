-- Funkcije za opštine (granice iz OpenStreetMap-a, komanda municipalities:import). Trenutna
-- verzija; u bazu ulaze kopijom u migraciji (database/CLAUDE.md).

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
