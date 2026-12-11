create extension if not exists postgis;
create extension if not exists pgmq;

-- pg_cron sme da postoji samo u bazi iz cron.database_name (atar). Testovi rade
-- nad kopijama (atar_test_1, ...), pa se tamo preskače.
do $$
begin
    if current_database() = current_setting('cron.database_name', true) then
        create extension if not exists pg_cron;
    end if;
end
$$;

-- Redovi poslova iz docs/arhitektura.md
select pgmq.create('observations');
select pgmq.create('notifications');
select pgmq.create('reports');
