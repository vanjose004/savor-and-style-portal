-- Operations Team Checklist — digital version of the paper
-- "Estrella Event Checklist" (Event Details / Time / Menu+Client Requests /
-- Dining, Buffet at Food, Tables at Chairs, Styling, Team, Tools, Linis at
-- Uwi groups each with Alis (taken out) / Balik (returned) checkboxes, plus
-- a free "Dagdag" group for one-off items). Final item list, 66 items,
-- confirmed against the client's "Estrella Event Checklist.pdf" (no
-- quantities, no duplicates). Supersedes the first draft of this migration,
-- which was never run — this is the one actual copy to execute.
--
-- ops_checklist_template_items: Settings-managed master item list.
-- ops_checklists: one row per booking (header fields + day-of times + the
--   one event color used by the 5 color-coded linen items), created lazily
--   the first time a booking's checklist tab is opened.
-- ops_checklist_entries: the actual Alis/Balik rows for one booking,
--   SNAPSHOTTED from the template at creation time — same pattern as
--   booking_menu_items storing dish_name as plain text instead of a live FK
--   to menu_master — so a later Settings edit never rewrites a past event's
--   already-printed/checked history. Ad-hoc "Dagdag" rows are just entries
--   with group_key = 'dagdag' and no template origin.
--
-- Access: admins (is_admin()) get full read/write on all three tables.
-- Staff assigned to a booking (event_assignments, same join already used by
-- the `checklists` table's policies) get read-only on ops_checklists and
-- read + Alis/Balik-only write on ops_checklist_entries — "makikita at
-- matsetsek lang ang naka-assign na events". Nobody else (not logged in,
-- or a client-portal session) matches any policy here, so RLS's default
-- deny covers them — no separate deny rule needed.

create table if not exists ops_checklist_template_items (
  id uuid primary key default gen_random_uuid(),
  group_key text not null check (
    group_key in ('dining', 'buffet_food', 'tables_chairs', 'styling', 'team', 'tools', 'linis_uwi')
  ),
  label text not null,
  is_highlighted boolean not null default false,
  is_color_coded boolean not null default false,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists idx_ops_checklist_template_items_group on ops_checklist_template_items (group_key, sort_order);

create table if not exists ops_checklists (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null unique references bookings(id) on delete cascade,
  landmark text,
  driver_name text,
  team_name text,
  color text,
  call_time time,
  loading_time time,
  food_out_time time,
  team_out_time time,
  arrival_time time,
  all_set_time time,
  event_start_time time,
  event_end_time time,
  pack_up_time time,
  closed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on column ops_checklists.color is 'One color per event for the 5 color-coded linen items (seat cover, table cloth, table topper, table napkin, ribbon). Defaults from bookings.event_motif when the checklist is first created, editable after.';

create table if not exists ops_checklist_entries (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references bookings(id) on delete cascade,
  group_key text not null check (
    group_key in ('dining', 'buffet_food', 'tables_chairs', 'styling', 'team', 'tools', 'linis_uwi', 'dagdag')
  ),
  label text not null,
  is_highlighted boolean not null default false,
  is_color_coded boolean not null default false,
  sort_order integer not null default 0,
  alis boolean not null default false,
  alis_at timestamptz,
  balik boolean not null default false,
  balik_at timestamptz
);

create index if not exists idx_ops_checklist_entries_booking_id on ops_checklist_entries (booking_id);

alter table ops_checklist_template_items enable row level security;
alter table ops_checklists enable row level security;
alter table ops_checklist_entries enable row level security;

drop policy if exists "admins manage ops_checklist_template_items" on ops_checklist_template_items;
create policy "admins manage ops_checklist_template_items" on ops_checklist_template_items
  for all using (is_admin()) with check (is_admin());

drop policy if exists "admins manage ops_checklists" on ops_checklists;
create policy "admins manage ops_checklists" on ops_checklists
  for all using (is_admin()) with check (is_admin());

drop policy if exists "admins manage ops_checklist_entries" on ops_checklist_entries;
create policy "admins manage ops_checklist_entries" on ops_checklist_entries
  for all using (is_admin()) with check (is_admin());

-- Staff assigned to the booking: read-only header/time, read + check-off
-- (Alis/Balik only) on entries. Same event_assignments join as the
-- existing "staff can view/mark checklist for assigned events" policies.
drop policy if exists "staff can view ops_checklists for assigned events" on ops_checklists;
create policy "staff can view ops_checklists for assigned events" on ops_checklists
  for select using (
    exists (
      select 1 from event_assignments ea
      where ea.booking_id = ops_checklists.booking_id
        and ea.staff_id = auth.uid()
    )
  );

drop policy if exists "staff can view ops_checklist_entries for assigned events" on ops_checklist_entries;
create policy "staff can view ops_checklist_entries for assigned events" on ops_checklist_entries
  for select using (
    exists (
      select 1 from event_assignments ea
      where ea.booking_id = ops_checklist_entries.booking_id
        and ea.staff_id = auth.uid()
    )
  );

drop policy if exists "staff can mark ops_checklist_entries for assigned events" on ops_checklist_entries;
create policy "staff can mark ops_checklist_entries for assigned events" on ops_checklist_entries
  for update using (
    exists (
      select 1 from event_assignments ea
      where ea.booking_id = ops_checklist_entries.booking_id
        and ea.staff_id = auth.uid()
    )
  ) with check (
    exists (
      select 1 from event_assignments ea
      where ea.booking_id = ops_checklist_entries.booking_id
        and ea.staff_id = auth.uid()
    )
  );

-- Column-level lock, same mechanism as the existing `checklists` table:
-- no UPDATE policy (admin's included) ever needs to touch anything but the
-- check-off columns — the admin app only ever updates alis/alis_at/
-- balik/balik_at too, never label/group_key/sort_order after creation.
-- (Bug fix: the target table was missing from the GRANT below, which made
-- Postgres parse it as a ROLE grant and reject the column list with 0LP01.)
revoke update on ops_checklist_entries from authenticated, anon;
grant update (alis, alis_at, balik, balik_at) on ops_checklist_entries to authenticated;

-- Seed the master list with the final 66-item checklist (no quantities, no
-- duplicates), confirmed against the client's reference PDF. Pitsel is the
-- one highlighted item; Seat cover/Table cloth/Table topper/Table napkin/
-- Ribbon are the 5 color-coded items. Guarded so re-running this script
-- never duplicates the seed if it already ran.
do $$
begin
  if not exists (select 1 from ops_checklist_template_items) then
    insert into ops_checklist_template_items (group_key, label, is_highlighted, is_color_coded, sort_order) values
  ('dining', 'Pitsel', true, false, 1),
  ('dining', 'Baso', false, false, 2),
  ('dining', 'Goblet', false, false, 3),
  ('dining', 'Plato', false, false, 4),
  ('dining', 'Kutsara at tinidor', false, false, 5),
  ('dining', 'Dessert cups', false, false, 6),
  ('dining', 'Kutsarita', false, false, 7),
  ('dining', 'Tissue', false, false, 8),
  ('dining', 'Toothpick', false, false, 9),
  ('dining', 'Serving tray', false, false, 10),

  ('buffet_food', 'Chafing dish', false, false, 1),
  ('buffet_food', 'Fuel / solid alcohol', false, false, 2),
  ('buffet_food', 'Lighter', false, false, 3),
  ('buffet_food', 'Food pan / platter', false, false, 4),
  ('buffet_food', 'Serving spoons', false, false, 5),
  ('buffet_food', 'Tongs', false, false, 6),
  ('buffet_food', 'Sandok sa kanin', false, false, 7),
  ('buffet_food', 'Cake knife', false, false, 8),
  ('buffet_food', 'Juice dispenser', false, false, 9),
  ('buffet_food', 'Water container', false, false, 10),
  ('buffet_food', 'Drinking water', false, false, 11),
  ('buffet_food', 'Ice box at yelo', false, false, 12),
  ('buffet_food', 'Ulam, kanin, dessert', false, false, 13),
  ('buffet_food', 'Juice', false, false, 14),

  ('tables_chairs', 'Buffet table', false, false, 1),
  ('tables_chairs', 'Round tables', false, false, 2),
  ('tables_chairs', 'VIP table', false, false, 3),
  ('tables_chairs', 'Cake table', false, false, 4),
  ('tables_chairs', 'Souvenir table', false, false, 5),
  ('tables_chairs', 'Monoblock chairs', false, false, 6),
  ('tables_chairs', 'Seat cover', false, true, 7),
  ('tables_chairs', 'Table cloth', false, true, 8),
  ('tables_chairs', 'Table topper', false, true, 9),
  ('tables_chairs', 'Table napkin', false, true, 10),
  ('tables_chairs', 'Ribbon', false, true, 11),
  ('tables_chairs', 'Chair accent', false, false, 12),
  ('tables_chairs', 'Skirting', false, false, 13),
  ('tables_chairs', 'Centerpieces', false, false, 14),
  ('tables_chairs', 'Table number', false, false, 15),

  ('styling', 'Backdrop at stand', false, false, 1),
  ('styling', 'Entrance arch', false, false, 2),
  ('styling', 'Flowers / leaves', false, false, 3),
  ('styling', 'Couch', false, false, 4),
  ('styling', 'Red carpet', false, false, 5),
  ('styling', 'Floral foam', false, false, 6),
  ('styling', 'Tacker', false, false, 7),
  ('styling', 'Straw / tali', false, false, 8),
  ('styling', 'Lobo at pump', false, false, 9),

  ('team', 'Uniform', false, false, 1),
  ('team', 'Apron, hairnet, gloves', false, false, 2),
  ('team', 'Alcohol / sanitizer', false, false, 3),
  ('team', 'First aid kit', false, false, 4),
  ('team', 'Extension cord', false, false, 5),
  ('team', 'Ilaw', false, false, 6),
  ('team', 'Gas / kalan (kung malayo)', false, false, 7),

  ('tools', 'Tool box', false, false, 1),
  ('tools', 'Tape, cutter, tali', false, false, 2),
  ('tools', 'Gunting', false, false, 3),
  ('tools', 'Glue gun at stick', false, false, 4),
  ('tools', 'Pins / cable ties', false, false, 5),

  ('linis_uwi', 'Trash bags', false, false, 1),
  ('linis_uwi', 'Basahan', false, false, 2),
  ('linis_uwi', 'Sabon at sponge', false, false, 3),
  ('linis_uwi', 'Batya / crate ng hugasin', false, false, 4),
  ('linis_uwi', 'Walis at dustpan', false, false, 5),
  ('linis_uwi', 'Lalagyan ng tira', false, false, 6);
  end if;
end $$;
