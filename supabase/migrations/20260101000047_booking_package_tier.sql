-- Savor and Style Catering Services — Package tier (Bronze/Silver/Gold/Custom)
--
-- A separate field from menu_package ("Package 1".."Package 4", the admin
-- quoting label used in calculateBookingQuote) — confirmed in this codebase
-- that the two naming schemes are unrelated, so guessing a mapping between
-- them would risk mislabeling a real contract. This is its own nullable
-- field, set explicitly per booking, used only to tick the Package box on
-- the Booking Form (Page 1 of the Booking Form & Contract document). No
-- selection means no tick — left blank for hand-writing, same as every
-- other field without reliable data.
--
-- Safe to run more than once: the column uses IF NOT EXISTS, and the check
-- constraint is only added if it doesn't already exist.

alter table bookings add column if not exists package_tier text;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'bookings_package_tier_check'
  ) then
    alter table bookings
      add constraint bookings_package_tier_check
      check (package_tier in ('Bronze', 'Silver', 'Gold', 'Custom'));
  end if;
end $$;

-- Also expose it on get_booking_by_token (same reasoning as migration 45's
-- `services` addition) so the client portal's copy of the document can tick
-- the same Package box the admin set.
drop function if exists get_booking_by_token(text);

create function get_booking_by_token(p_access_token text)
returns table (
  id uuid,
  booking_code text,
  event_type text,
  event_date date,
  event_time time,
  venue text,
  venue_pin_location text,
  venue_access_time text,
  venue_contact_number text,
  pax integer,
  num_adults integer,
  num_kids integer,
  kids_menu jsonb,
  status booking_status,
  menu_confirmed boolean,
  special_requests text,
  total_amount numeric,
  reservation_fee numeric,
  balance numeric,
  contract_signed boolean,
  contract_signed_at timestamptz,
  service_hours integer,
  lechon_chopping boolean,
  event_motif text,
  freebies jsonb,
  services text[],
  package_tier text,
  client_name text,
  client_first_name text,
  client_phone text,
  client_address text
) as $$
  select
    b.id,
    b.booking_code,
    b.event_type,
    b.event_date,
    b.event_time,
    b.venue,
    b.venue_pin_location,
    b.venue_access_time,
    b.venue_contact_number,
    b.pax,
    b.num_adults,
    b.num_kids,
    b.kids_menu,
    b.status,
    b.menu_confirmed,
    b.special_requests,
    b.total_amount,
    b.reservation_fee,
    b.balance,
    b.contract_signed,
    b.contract_signed_at,
    b.service_hours,
    b.lechon_chopping,
    b.event_motif,
    b.freebies,
    b.services,
    b.package_tier,
    c.name,
    split_part(c.name, ' ', 1),
    c.phone,
    c.address
  from bookings b
  join clients c on c.id = b.client_id
  where b.access_token = p_access_token;
$$ language sql security definer stable set search_path = public;

grant execute on function get_booking_by_token(text) to anon, authenticated;
