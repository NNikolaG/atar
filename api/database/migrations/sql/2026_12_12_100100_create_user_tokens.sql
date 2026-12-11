-- Jednokratni tokeni iz emaila: reset lozinke i potvrda emaila (odluka 0009).
create table user_tokens (
    id bigint generated always as identity primary key,
    user_id bigint not null references users (id) on delete cascade,
    purpose text not null check (purpose in ('password_reset', 'email_verification')),
    token_hash bytea not null unique check (length(token_hash) = 32),
    -- Za potvrdu emaila: adresa za koju je link poslat.
    email text not null,
    expires_at timestamptz not null,
    used_at timestamptz,
    created_at timestamptz not null default now()
);

create index user_tokens_user_id_purpose_idx on user_tokens (user_id, purpose);
