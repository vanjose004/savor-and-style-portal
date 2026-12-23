-- Savor and Style Catering Services — Captain Portal
--
-- Captains currently get a client-style access_token link to see event info
-- — a bearer secret with no role boundary, meaning anyone holding it could
-- also reach client-page content, money, and client contact details. This
-- moves captains onto the same real staff-auth system every other crew role
-- (waiter/cook/driver/team_leader) already uses, with a brand-new,
-- narrowly-scoped read-only view that structurally cannot expose
-- total_amount, balance, payments, or clients — not filtered out at query
-- time, simply absent from this view's column list.
--
-- staff.role already allows 'captain' (20260101000042_staff_captain_role.sql)
-- and bookings.captain_id already exists
-- (20260101000043_bookings_captain_and_buffet_time.sql) — nothing new there.
--
-- Deliberately a FLAT view (every row visible to anyone who passes
-- is_captain()), same shape as is_driver()/driver_event_schedule
-- (20260101000041_driver_schedule.sql), NOT row-scoped by
-- "captain_id = auth.uid()" the way staff_event_bookings is for other
-- roles. This is intentional, not an oversight: in practice the 7 captains
-- share login credentials (confirmed with the business owner), so
-- auth.uid() can't distinguish which specific captain is asking — the
-- "Events ko" vs "every upcoming event" split is explicitly NOT meant to be
-- a security boundary (the owner's own words), only a client-side display
-- convenience. The real security boundary is is_captain() alone: no
-- `clients` join (no client name/phone/email/address), no
-- total_amount/balance/reservation_fee/contract_signed/access_token/notes
-- columns at all.

create or replace function is_captain()
returns boolean as $$
  select exists(
    select 1 from staff where id = auth.uid() and role = 'captain' and is_active = true
  )
$$ language sql security definer stable set search_path = public;

create view captain_event_view as
select
  b.id,
  b.booking_code,
  b.event_type,
  b.event_motif,
  b.event_date,
  b.event_time,
  b.venue,
  b.pax,
  b.status,
  b.special_requests,
  b.services,
  b.freebies,
  b.lechon_chopping,
  b.captain_id,
  s.name as captain_name
from bookings b
left join staff s on s.id = b.captain_id
where is_captain() and b.status != 'cancelled';

grant select on captain_event_view to authenticated;

-- Captains aren't in event_assignments (that's the general crew table;
-- captain_id is a separate single-FK column added later), so the existing
-- "staff can view confirmed menu for assigned events" policy
-- (20260101000004_rls_policies.sql) doesn't cover them — without this,
-- confirmed menu items would return zero rows for a captain. Same shape as
-- the existing chef policy (20260101000022_chef_portal.sql), swapping
-- is_chef() for is_captain() and matching captain_event_view's flat,
-- non-cancelled-only scope.
create policy "captain can view confirmed menu" on booking_menu_items
  for select using (
    is_captain()
    and status = 'confirmed'
    and exists (
      select 1 from bookings b
      where b.id = booking_menu_items.booking_id and b.status != 'cancelled'
    )
  );

-- The existing "staff can view own record" policy only covers
-- id = auth.uid() — a captain session can't yet see any OTHER captain's
-- name, which the "Sino ka?" picker needs. Scoped strictly to
-- role = 'captain' rows only (no visibility into waiters/cooks/drivers/
-- team leads), and only the active ones (an admin "hiding" a captain by
-- setting is_active = false removes them from this list automatically).
create policy "captains can view other captains" on staff
  for select using (is_captain() and role = 'captain' and is_active = true);

-- ─────────────────────────────────────────────────────────────────────────
-- ROLLBACK (run manually if this needs to be undone — not applied by
-- Supabase automatically):
--
-- drop policy if exists "captains can view other captains" on staff;
-- drop policy if exists "captain can view confirmed menu" on booking_menu_items;
-- revoke select on captain_event_view from authenticated;
-- drop view if exists captain_event_view;
-- drop function if exists is_captain();
-- ─────────────────────────────────────────────────────────────────────────
