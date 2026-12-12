-- Promena emaila: link ide na novu adresu, a token čuva tu adresu u koloni email.
alter table user_tokens drop constraint user_tokens_purpose_check;
alter table user_tokens add constraint user_tokens_purpose_check
    check (purpose in ('password_reset', 'email_verification', 'email_change'));
