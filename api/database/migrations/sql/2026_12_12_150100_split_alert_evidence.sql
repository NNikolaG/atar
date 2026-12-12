-- Izvori upozorenja kao dve logičke kolone umesto text[]: okvir ne čita Postgres nizove, a
-- dve kolone su i jednostavnije za upite (npr. „samo radar”). Ugovor i dalje vraća niz evidence.
alter table alerts
    drop column evidence,
    add column optical boolean not null default false,
    add column radar boolean not null default false,
    add constraint alerts_evidence_check check (optical or radar);
