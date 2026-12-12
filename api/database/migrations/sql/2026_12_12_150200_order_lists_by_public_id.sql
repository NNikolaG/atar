-- Liste sa kursorom se sortiraju po public_id umesto po id-u, jer kursor nosi vrednosti
-- kolona sortiranja, a interni id ne sme da izađe iz API-ja (docs/arhitektura.md). public_id
-- je UUIDv7: jedinstven i raste sa vremenom, pa je jednako dobar drugi ključ.
drop index parcels_user_id_name_idx;
create index parcels_user_id_name_idx on parcels (user_id, name, public_id);

drop index alerts_parcel_id_created_at_idx;
create index alerts_parcel_id_created_at_idx on alerts (parcel_id, created_at desc, public_id desc);

drop index user_sessions_user_id_active_idx;
create index user_sessions_user_id_active_idx on user_sessions (user_id, created_at desc, public_id desc)
    where revoked_at is null;
