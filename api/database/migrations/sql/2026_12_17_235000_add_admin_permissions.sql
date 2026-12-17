alter table users
    add column suspended boolean not null default false,
    add column read_overview boolean not null default false,
    add column read_users boolean not null default false,
    add column read_subscriptions boolean not null default false,
    add column read_audit boolean not null default false,
    add column revoke_sessions boolean not null default false,
    add constraint users_sessions_require_read check (not revoke_sessions or read_users),
    add constraint users_permissions_verified check (
        not (read_overview or read_users or read_subscriptions or read_audit or revoke_sessions)
        or (role = 'user' and email_verified_at is not null)
    );

alter table admin_access_logs
    drop constraint admin_access_logs_action_check,
    add constraint admin_access_logs_action_check check (action in (
        'overview', 'users', 'user', 'subscriptions', 'subscription', 'audit_log',
        'grant', 'revoke', 'access_update', 'sessions_revoke'
    ));

-- Snimci čuvaju tadašnje dozvole čak i kad se skup mogućih dozvola u budućnosti promeni.
alter table admin_access_logs
    add column access_before jsonb,
    add column access_after jsonb,
    add constraint admin_access_snapshots check (
        (access_before is null) = (access_after is null) and
        (action <> 'access_update' or access_before is not null)
    );

create function admin_access_state(u users) returns jsonb
language sql immutable as $$
    select jsonb_build_object(
        'role', u.role, 'suspended', u.suspended,
        'permissions', array_remove(array[
            case when u.read_overview then 'overview.read' end,
            case when u.read_users then 'users.read' end,
            case when u.read_subscriptions then 'subscriptions.read' end,
            case when u.read_audit then 'audit.read' end,
            case when u.revoke_sessions then 'sessions.revoke' end
        ], null)
    )
$$;
