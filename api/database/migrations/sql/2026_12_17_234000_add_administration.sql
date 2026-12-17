alter table users add column role text not null default 'user' check (role in ('user','superadmin'));
alter table users add constraint users_superadmin_verified check (role <> 'superadmin' or email_verified_at is not null);
alter table subscriptions add column public_id uuid not null default uuidv7() unique;
create index subscriptions_created_idx on subscriptions (created_at, public_id);
create index subscriptions_end_idx on subscriptions (ends_at, public_id);

-- Bez tokena, upita pretrage ili kopije podataka korisnika.
create table admin_access_logs (
    id bigint generated always as identity primary key,
    public_id uuid not null default uuidv7() unique,
    actor_id bigint references users (id) on delete set null,
    action text not null check (action in ('overview','users','user','subscriptions','subscription','audit_log','grant','revoke')),
    target_id uuid,
    created_at timestamptz not null default now()
);
create index admin_access_logs_actor_idx on admin_access_logs (actor_id);
