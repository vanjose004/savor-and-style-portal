-- Savor and Style Catering Services — Booking service types
--
-- A booking can combine catering, styling, and rentals instead of being
-- strictly one kind of event. Every booking before this migration was
-- implicitly catering (that was the only service this app tracked), so
-- the column default of '{catering}' already backfills every existing
-- row correctly on its own — including the ones with confirmed
-- booking_menu_items, which is the specific case called out below.

alter table bookings
  add column if not exists services text[] not null default '{catering}';

comment on column bookings.services is
  'Which services this booking includes: catering, styling, rentals (at least one). Backfilled to {catering} for all pre-existing bookings.';
