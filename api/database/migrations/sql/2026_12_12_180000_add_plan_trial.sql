-- Probni period (odluka docs/odluke/0012-paketi-kao-podaci.md): paket sa trial_days korisnik
-- dobija toliko dana kad potvrdi email, jednom po nalogu. Najviše jedan paket nudi probni
-- period; koji i koliko dugo menja se migracijom.
alter table plans add column trial_days smallint check (trial_days between 1 and 365);

create unique index plans_trial_days_idx on plans ((true)) where trial_days is not null;

create unique index subscriptions_trial_idx on subscriptions (user_id) where source = 'trial';

update plans set trial_days = 30, updated_at = now() where code = 'cuvar';
