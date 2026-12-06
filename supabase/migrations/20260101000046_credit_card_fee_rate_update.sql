-- Savor and Style Catering Services — Credit card fee rate: 5% -> 3.5%
--
-- Matches the new Booking Form & Contract document (and the synced
-- CREDIT_CARD_FEE_RATE constant in src/lib/constants.js). This redefines the
-- same trigger function from migration 2 — safe to run more than once since
-- CREATE OR REPLACE is idempotent by nature, and the trigger itself (created
-- in migration 2) doesn't need to change, only the rate inside the function.

create or replace function trg_payments_before_save()
returns trigger as $$
begin
  if new.payment_method = 'Credit Card' then
    new.credit_card_fee := round(new.amount * 0.035, 2);
  else
    new.credit_card_fee := 0;
  end if;

  if tg_op = 'INSERT' and (new.ar_number is null or new.ar_number = '') then
    new.ar_number := generate_ar_number();
  end if;

  return new;
end;
$$ language plpgsql security definer set search_path = public;
