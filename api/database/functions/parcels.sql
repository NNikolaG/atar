-- Funkcije domena parcels. Trenutna verzija; u bazu ulaze kopijom u migraciji (database/CLAUDE.md).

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
