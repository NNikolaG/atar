-- Sesija po uređaju (odluka 0009). Tokeni se čuvaju samo kao SHA-256 hash.
create table user_sessions (
    id bigint generated always as identity primary key,
    public_id uuid not null default uuidv7() unique,
    user_id bigint not null references users (id) on delete cascade,
    client_type text not null check (client_type in ('web', 'ios', 'android')),
    device_name text check (length(device_name) <= 100),
    access_token_hash bytea not null unique check (length(access_token_hash) = 32),
    access_expires_at timestamptz not null,
    refresh_token_hash bytea not null unique check (length(refresh_token_hash) = 32),
    -- Prethodni token za osvežavanje: služi za otkrivanje krađe i za 30 sekundi tolerancije.
    previous_refresh_token_hash bytea unique check (length(previous_refresh_token_hash) = 32),
    rotated_at timestamptz,
    last_used_at timestamptz not null default now(),
    expires_at timestamptz not null,
    revoked_at timestamptz,
    revoked_reason text check (revoked_reason in ('logout', 'revoked', 'password_changed', 'password_reset', 'refresh_reuse')),
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    check ((revoked_at is null) = (revoked_reason is null))
);

create index user_sessions_user_id_active_idx on user_sessions (user_id, created_at desc, id desc)
    where revoked_at is null;
