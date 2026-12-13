-- Kada je preuzimanje merenja parcele stavljeno u red i kada je završeno; raspored po tome bira
-- parcele kojima su merenja zastarela. observations_geometry_at je geometry_updated_at granice
-- za koju su merenja preuzeta: kad se granica promeni, merenja se preuzimaju ispočetka.
alter table parcels
    add column observations_queued_at timestamptz,
    add column observations_fetched_at timestamptz,
    add column observations_geometry_at timestamptz;

create index parcels_observations_due_idx on parcels (observations_queued_at nulls first)
    where monitoring_status = 'active';

-- Potrošnja kvota spoljnih izvora po mesecu (CDSE: 10.000 zahteva i 10.000 PU mesečno).
create table source_usage (
    source text not null check (source in ('cdse')),
    month date not null check (month = date_trunc('month', month)),
    requests integer not null default 0 check (requests >= 0),
    processing_units numeric(12, 3) not null default 0 check (processing_units >= 0),
    updated_at timestamptz not null default now(),
    primary key (source, month)
);
