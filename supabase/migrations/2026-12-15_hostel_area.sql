-- Hostelites can live in a private hostel in H-12 / H-13 / G-11: keep that area.
-- (guard_private_profile in schema.sql now keeps a known area for hostelites)
update public.private_profiles set living = 'campus' where living = 'off_campus' and area in ('H-13', 'G-11');
