-- migrate:up
create extension if not exists postgis;
create extension if not exists pgmq;
create extension if not exists pg_cron;

-- Redovi poslova iz docs/arhitektura.md
select pgmq.create('observations');
select pgmq.create('notifications');
select pgmq.create('reports');

-- migrate:down
select pgmq.drop_queue('reports');
select pgmq.drop_queue('notifications');
select pgmq.drop_queue('observations');
drop extension if exists pg_cron;
drop extension if exists pgmq;
drop extension if exists postgis;
