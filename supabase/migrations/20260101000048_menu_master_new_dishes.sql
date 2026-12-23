-- Adds two dishes that were printed on the Booking Form & Contract's Menu
-- List but never existed in menu_master, so they could never actually be
-- ticked by anyone (the menu picker only offers checkboxes built from this
-- table). Now that the Menu List is generated live from menu_master instead
-- of a separate hardcoded copy, these need to exist here to keep appearing
-- on the printed document at all.
insert into menu_master (dish_name, category)
select 'Kapampangan Asadong Matua', 'Pork'
where not exists (
  select 1 from menu_master where dish_name = 'Kapampangan Asadong Matua'
);

insert into menu_master (dish_name, category)
select 'Mixed Seafood in Butter and Garlic', 'Fish'
where not exists (
  select 1 from menu_master where dish_name = 'Mixed Seafood in Butter and Garlic'
);
