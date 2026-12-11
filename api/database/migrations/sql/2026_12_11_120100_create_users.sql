create table users (
    id bigint generated always as identity primary key,
    public_id uuid not null default uuidv7() unique,
    name text not null check (length(name) between 1 and 200),
    email text not null unique check (email = lower(email) and length(email) <= 320),
    email_verified_at timestamptz,
    password text not null,
    remember_token text,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);
