-- Savor and Style Catering Services — Bookings: captain & buffet ready time
--
-- Powers the new Bookings Table/Pipeline/Dashboard views (Phase 2A): each
-- booking can have one assigned event Captain (a staff member, separate
-- from the general event_assignments crew list) and a "buffet ready" time
-- distinct from event_time (when guests arrive) for kitchen/service prep.

alter table bookings
  add column captain_id uuid references staff(id) on delete set null,
  add column buffet_time time;

create index idx_bookings_captain_id on bookings (captain_id);
