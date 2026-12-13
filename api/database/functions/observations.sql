-- Funkcije domena observations. Trenutna verzija; u bazu ulaze kopijom u migraciji (database/CLAUDE.md).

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
