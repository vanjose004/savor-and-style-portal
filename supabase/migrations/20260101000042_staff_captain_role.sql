-- Savor and Style Catering Services — Captain staff role
--
-- Admin's Team Accounts tab can now assign "Captain" (event lead, one level
-- above Team Leader) alongside the existing waiter/team_leader/cook/driver
-- roles. The staff.role check constraint (unnamed in migration 1, so
-- Postgres defaulted to staff_role_check) needs 'captain' added to its
-- allowed values.

alter table staff drop constraint if exists staff_role_check;

alter table staff
  add constraint staff_role_check
  check (role in ('captain', 'team_leader', 'cook', 'waiter', 'driver'));
