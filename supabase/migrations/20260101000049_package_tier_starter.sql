-- Estrella Catering Services rebrand — add 'Starter' to the package_tier
-- check constraint (migration 47), replacing 'Custom' as the fourth
-- client-facing checkbox on the Booking Form & Contract (Page 1).
--
-- Additive, not a replace: the constraint is widened to allow both the new
-- 'Starter' value AND the old 'Custom' value, so any booking already saved
-- with package_tier = 'Custom' stays valid. The app's own PACKAGE_TIERS
-- list (src/lib/constants.js) only *offers* Starter/Bronze/Silver/Gold going
-- forward — 'Custom' simply isn't selectable in new UI, but old rows are
-- never touched or orphaned by this migration.
--
-- Safe to run more than once: the old constraint is dropped and recreated
-- only if its definition doesn't already match.

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'bookings_package_tier_check'
      and pg_get_constraintdef(oid) = $def$CHECK ((package_tier = ANY (ARRAY['Starter'::text, 'Bronze'::text, 'Silver'::text, 'Gold'::text, 'Custom'::text])))$def$
  ) then
    alter table bookings drop constraint if exists bookings_package_tier_check;
    alter table bookings
      add constraint bookings_package_tier_check
      check (package_tier in ('Starter', 'Bronze', 'Silver', 'Gold', 'Custom'));
  end if;
end $$;
