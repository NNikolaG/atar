-- Sirova obaveštenja izvora naplate (odluka docs/odluke/0015-naplata-po-platformi-ista-pretplata.md,
-- korak 4): svako primljeno obaveštenje čuva se onako kako je stiglo, da istorija može ponovo da
-- se obradi i da se nađe greška. Izvor šalje isti događaj više puta, pa je događaj jedan red po
-- (source, event_id) i obrađuje se jednom.
create table billing_events (
    id bigint generated always as identity primary key,
    source text not null check (source in ('paddle', 'app_store', 'google_play')),
    event_id text not null check (length(event_id) between 1 and 200),
    event_type text not null check (length(event_type) between 1 and 200),
    -- Vreme događaja kod izvora (Paddle occurred_at).
    occurred_at timestamptz not null,
    -- Telo obaveštenja; oblik određuje izvor, ne mi.
    payload jsonb not null,
    -- Kad je događaj primenjen ili kad je utvrđeno da ne može da se primeni (tada je tu i error).
    processed_at timestamptz,
    -- Zašto događaj nije primenjen: trajna greška (nepoznat proizvod ili nalog) ili poslednja
    -- prolazna, posle koje izvor šalje ponovo.
    error text,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    unique (source, event_id)
);

-- Događaji koji nisu obrađeni ili nisu mogli da se primene, za proveru.
create index billing_events_pending_idx on billing_events (created_at) where processed_at is null or error is not null;
