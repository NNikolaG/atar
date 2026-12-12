-- Funkcije domena alerts. Trenutna verzija; u bazu ulaze kopijom u migraciji (database/CLAUDE.md).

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
