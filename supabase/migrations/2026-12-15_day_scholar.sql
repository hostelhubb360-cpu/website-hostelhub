-- Hostelite / day scholar: day scholars ("off_campus") never keep a hostel name.
create or replace function private.living_rules()
returns trigger language plpgsql set search_path = public, private, pg_temp as $$
begin
  if new.living = 'off_campus' then
    new.hostel := null;
    new.area := 'Day scholar';
  end if;
  return new;
end $$;
drop trigger if exists living_rules on public.private_profiles;
create trigger living_rules before insert or update on public.private_profiles
  for each row execute function private.living_rules();
