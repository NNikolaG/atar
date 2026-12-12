-- Poslovi API-ja idu kroz Laravel tabelu jobs (docs/odluke/0010-red-poslova.md).
-- pgmq ostaje instaliran za razmenu sa Python obradom, ali ovi redovi nisu potrebni.
select pgmq.drop_queue('observations');
select pgmq.drop_queue('notifications');
select pgmq.drop_queue('reports');
