-- =====================================================================
--  Hostel Hub360 — database schema for Supabase
--  Paste this whole file into Supabase → SQL Editor → New query → Run.
--  Run it once on a fresh project. (To start over, see the RESET block
--  at the very bottom.)
--
--  Security model
--  * Every table has row-level security (RLS) switched on.
--  * Students can only change their own rows, and only certain columns
--    (enforced by triggers).
--  * Every privileged action (approving, inspecting, completing deals,
--    showing phone numbers…) runs through a SECURITY DEFINER function
--    that checks who is calling before it does anything.
--  * Internal helper functions live in the "private" schema, which the
--    website's API cannot call directly.
-- =====================================================================

-- SQL helper functions below refer to tables created later in this file.
set check_function_bodies = off;

create schema if not exists private;
grant usage on schema private to anon, authenticated, service_role;

-- ---------------------------------------------------------------------
-- 1. Settings and allowed e-mail domains
-- ---------------------------------------------------------------------
create table public.settings (
  key        text primary key,
  value      jsonb not null,
  updated_at timestamptz not null default now()
);
insert into public.settings (key, value) values
  ('manual_approval', 'false'),
  ('moving_out_mode', 'false'),
  ('moving_out_message', '"Semester ends soon. List everything you are leaving behind in one go."');

create table public.email_domains (
  domain     text primary key check (domain ~ '^[a-z0-9-]+(\.[a-z0-9-]+)+$'),
  school     text check (school is null or school ~ '^[A-Za-z0-9&\- ]{2,20}$'),
  created_at timestamptz not null default now()
);
insert into public.email_domains (domain, school) values
  ('seecs.nust.edu.pk','SEECS'), ('seecs.edu.pk','SEECS'),
  ('smme.nust.edu.pk','SMME'),   ('scee.nust.edu.pk','SCEE'),
  ('scme.nust.edu.pk','SCME'),   ('s3h.nust.edu.pk','S3H'),
  ('sada.nust.edu.pk','SADA'),   ('asab.nust.edu.pk','ASAB'),
  ('sns.nust.edu.pk','SNS'),     ('sines.nust.edu.pk','SINES'),
  ('igis.nust.edu.pk','IGIS'),   ('nls.nust.edu.pk','NLS'),
  ('jsppl.nust.edu.pk','JSPPL'), ('cips.nust.edu.pk','CIPS'),
  ('nshs.nust.edu.pk','NSHS'),   ('ceme.nust.edu.pk','CEME'),
  ('nbs.nust.edu.pk','NBS'),
  ('student.nust.edu.pk', null), ('nust.edu.pk', null);

-- ---------------------------------------------------------------------
-- 2. Helper functions (private schema: not callable from the website)
-- ---------------------------------------------------------------------
create or replace function private.email_domain(p_email text)
returns text language sql immutable as $$
  select lower(split_part(trim(coalesce(p_email,'')), '@', 2))
$$;

-- Any address ending in nust.edu.pk (the domain itself or any school
-- subdomain), plus every domain the team has added (e.g. seecs.edu.pk).
create or replace function private.email_allowed(p_email text)
returns boolean language sql stable security definer set search_path = public, private as $$
  select coalesce(
    trim(p_email) ~* '^[a-z0-9._%+\-]+@[a-z0-9\-]+(\.[a-z0-9\-]+)+$'
    and (
      private.email_domain(p_email) = 'nust.edu.pk'
      or private.email_domain(p_email) like '%.nust.edu.pk'
      or exists (select 1 from public.email_domains d where d.domain = private.email_domain(p_email))
    ), false)
$$;

create or replace function private.school_for_email(p_email text)
returns text language sql stable security definer set search_path = public, private as $$
  select d.school from public.email_domains d where d.domain = private.email_domain(p_email)
$$;

create or replace function private.known_schools()
returns text[] language sql stable security definer set search_path = public as $$
  select array(select distinct s from unnest(array['SEECS','SMME','SCEE','SCME','S3H','SADA','ASAB','SNS',
    'SINES','IGIS','NLS','JSPPL','CIPS','NSHS','CEME','NBS']
    || array(select school from public.email_domains where school is not null)) s order by 1)
$$;

-- True for the database owner, the SQL editor, the service role and for
-- code running inside our own SECURITY DEFINER functions.
create or replace function private.is_backend()
returns boolean language sql stable as $$
  select current_user not in ('authenticated', 'anon')
$$;

create or replace function private.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select is_admin from public.profiles where id = auth.uid()), false)
$$;

create or replace function private.is_approved(p_uid uuid default auth.uid())
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select status = 'approved' from public.profiles where id = p_uid), false)
$$;

create or replace function private.setting(p_key text)
returns jsonb language sql stable security definer set search_path = public as $$
  select value from public.settings where key = p_key
$$;

create or replace function private.is_blocked_between(a uuid, b uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.blocks
                 where (blocker_id = a and blocked_id = b) or (blocker_id = b and blocked_id = a))
$$;

-- ---------------------------------------------------------------------
-- 3. Profiles
--    profiles          → public card (name, school, badge, rating…)
--    private_profiles  → e-mail, registration no., phone, hostel
--                        (only the student and the team can read it)
-- ---------------------------------------------------------------------
create table public.profiles (
  id                   uuid primary key references auth.users(id) on delete cascade,
  full_name            text not null check (length(trim(full_name)) between 2 and 80),
  school               text not null check (length(school) between 2 and 20),
  school_self_selected boolean not null default false,
  status               text not null default 'unconfirmed'
                       check (status in ('unconfirmed','pending','approved','rejected','suspended')),
  is_admin             boolean not null default false,
  deals_done           int not null default 0,
  donations_done       int not null default 0,
  rating_sum           int not null default 0,
  rating_count         int not null default 0,
  resp_count           int not null default 0,
  resp_minutes         bigint not null default 0,
  created_at           timestamptz not null default now(),
  approved_at          timestamptz
);

create table public.private_profiles (
  id                  uuid primary key references public.profiles(id) on delete cascade,
  email               text not null,
  reg_no              text not null check (length(trim(reg_no)) between 3 and 30),
  phone               text not null check (phone ~ '^\+?[0-9]{10,15}$'),
  living              text not null check (living in ('campus','off_campus')),
  area                text not null check (length(trim(area)) between 2 and 40),
  hostel              text check (hostel is null or length(hostel) <= 60),
  email_notifications boolean not null default true,
  status_reason       text check (status_reason is null or length(status_reason) <= 500),
  agreed_terms_at     timestamptz not null,
  created_at          timestamptz not null default now()
);

-- New sign-up: refuse non-NUST addresses, build both profile rows.
create or replace function private.handle_new_user()
returns trigger language plpgsql security definer set search_path = public, private as $$
declare
  m        jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  v_school text;
  v_self   boolean := false;
  v_status text := 'unconfirmed';
  v_living text := coalesce(m->>'living', 'campus');
begin
  if not private.email_allowed(new.email) then
    raise exception 'Only NUST university e-mail addresses can join Hostel Hub360.' using errcode = 'P0001';
  end if;
  if coalesce((m->>'agreed_terms')::boolean, false) is not true then
    raise exception 'You must agree to the terms of use, privacy policy and prohibited-items list.' using errcode = 'P0001';
  end if;

  v_school := private.school_for_email(new.email);
  if v_school is null then
    v_school := nullif(trim(m->>'school'), '');
    v_self := true;
    if v_school is null or not (v_school = any (private.known_schools())) then
      raise exception 'Please choose your school.' using errcode = 'P0001';
    end if;
  end if;

  if new.email_confirmed_at is not null then
    v_status := case when coalesce(private.setting('manual_approval')::boolean, false) then 'pending' else 'approved' end;
  end if;

  insert into public.profiles (id, full_name, school, school_self_selected, status, approved_at)
  values (new.id, trim(coalesce(m->>'full_name', '')), v_school, v_self, v_status,
          case when v_status = 'approved' then now() end);

  insert into public.private_profiles (id, email, reg_no, phone, living, area, hostel, agreed_terms_at)
  values (new.id, lower(new.email), trim(coalesce(m->>'reg_no', '')),
          regexp_replace(coalesce(m->>'phone', ''), '[\s\-()]', '', 'g'),
          v_living, trim(coalesce(m->>'area', '')), nullif(trim(coalesce(m->>'hostel', '')), ''), now());
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users for each row execute function private.handle_new_user();

-- E-mail confirmed with the 6-digit code (or the link): approve, or wait for the team.
create or replace function private.handle_user_confirmed()
returns trigger language plpgsql security definer set search_path = public, private as $$
declare v_manual boolean := coalesce(private.setting('manual_approval')::boolean, false);
begin
  update public.profiles
     set status = case when v_manual then 'pending' else 'approved' end,
         approved_at = case when v_manual then null else now() end
   where id = new.id and status = 'unconfirmed';
  if found then
    perform private.notify(new.id,
      case when v_manual then 'account_pending' else 'welcome' end,
      case when v_manual then 'E-mail confirmed. Your account is waiting for the team.'
           else 'Welcome! You are a Verified NUST Student.' end,
      case when v_manual then 'The team will review your details soon. You can browse and save items meanwhile.'
           else 'You can now list items and send requests.' end,
      '#account', false);
  end if;
  return new;
end $$;

create trigger on_auth_user_confirmed
  after update of email_confirmed_at on auth.users
  for each row when (old.email_confirmed_at is null and new.email_confirmed_at is not null)
  execute function private.handle_user_confirmed();

-- Nobody can switch their login e-mail to a non-NUST address later.
create or replace function private.guard_auth_email()
returns trigger language plpgsql security definer set search_path = public, private as $$
begin
  if new.email is distinct from old.email and new.email is not null and not private.email_allowed(new.email) then
    raise exception 'Only NUST university e-mail addresses can be used.' using errcode = 'P0001';
  end if;
  if coalesce(new.email_change, '') <> '' and new.email_change is distinct from old.email_change
     and not private.email_allowed(new.email_change) then
    raise exception 'Only NUST university e-mail addresses can be used.' using errcode = 'P0001';
  end if;
  if new.email is distinct from old.email and new.email is not null then
    update public.private_profiles set email = lower(new.email) where id = new.id;
  end if;
  return new;
end $$;

create trigger on_auth_email_change
  before update of email, email_change on auth.users
  for each row execute function private.guard_auth_email();

-- Students may edit phone, where they live and notification settings only.
create or replace function private.guard_private_profile()
returns trigger language plpgsql as $$
begin
  if not private.is_backend() then
    if new.email is distinct from old.email or new.reg_no is distinct from old.reg_no
       or new.agreed_terms_at is distinct from old.agreed_terms_at
       or new.status_reason is distinct from old.status_reason
       or new.created_at is distinct from old.created_at or new.id is distinct from old.id then
      raise exception 'Only the team can change this detail.' using errcode = 'P0001';
    end if;
  end if;
  new.phone := regexp_replace(new.phone, '[\s\-()]', '', 'g');
  if new.living = 'campus' and coalesce(new.area, '') not in ('NUST campus', 'H-12', 'H-13', 'G-11', 'Other') then
    new.area := 'NUST campus';
  end if;
  return new;
end $$;

create trigger guard_private_profile before update on public.private_profiles
  for each row execute function private.guard_private_profile();

-- ---------------------------------------------------------------------
-- 4. Listings, inspections, saved items
-- ---------------------------------------------------------------------
create table public.listings (
  id                   bigint generated always as identity (start with 101) primary key,
  seller_id            uuid not null references public.profiles(id) on delete cascade,
  type                 text not null check (type in ('sell','exchange','donate')),
  title                text not null check (length(trim(title)) between 3 and 90),
  description          text not null default '' check (length(description) <= 2000),
  category             text not null check (category in
                         ('bedding','cooling','kitchen','books','electronics','furniture','clothes','study','sports','other')),
  condition            text not null check (condition in ('new','like_new','good','fair','needs_repair')),
  price                int check (price is null or price between 1 and 1000000),
  exchange_for         text check (exchange_for is null or length(exchange_for) <= 200),
  is_bundle            boolean not null default false,
  bundle_items         text[] not null default '{}' check (cardinality(bundle_items) <= 10),
  area                 text not null check (length(trim(area)) between 2 and 40),
  pickup_point         text not null check (length(trim(pickup_point)) between 2 and 80),
  photos               text[] not null default '{}' check (cardinality(photos) <= 4),
  inspection_requested boolean not null default false,
  status               text not null default 'pending'
                       check (status in ('pending','live','changes','rejected','removed','done')),
  admin_note           text check (admin_note is null or length(admin_note) <= 500),
  reserved             boolean not null default false,
  moving_out           boolean not null default false,
  score                numeric(3,1),
  sterilised           boolean not null default false,
  inspected_at         timestamptz,
  expires_at           timestamptz not null default now() + interval '60 days',
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),
  approved_at          timestamptz,
  constraint listing_type_rules check (
       (type = 'sell'     and price is not null)
    or (type = 'exchange' and price is null and length(trim(coalesce(exchange_for,''))) >= 2)
    or (type = 'donate'   and price is null)),
  constraint bundle_rules check (not is_bundle or cardinality(bundle_items) >= 2)
);
create index listings_live_idx on public.listings (status, expires_at, created_at desc);
create index listings_seller_idx on public.listings (seller_id);

create or replace function private.guard_listing()
returns trigger language plpgsql as $$
declare p text;
begin
  if tg_op = 'INSERT' then
    if not private.is_backend() then
      if new.seller_id is distinct from auth.uid() then
        raise exception 'You can only list items as yourself.' using errcode = 'P0001';
      end if;
      if not private.is_approved(auth.uid()) then
        raise exception 'Your account must be approved before you can list items.' using errcode = 'P0001';
      end if;
      if (select count(*) from public.listings where seller_id = auth.uid() and status = 'pending') >= 25 then
        raise exception 'You have too many listings waiting for approval.' using errcode = 'P0001';
      end if;
      new.status := 'pending'; new.admin_note := null; new.reserved := false;
      new.score := null; new.sterilised := false; new.inspected_at := null;
      new.approved_at := null; new.created_at := now(); new.updated_at := now();
      new.expires_at := now() + interval '60 days';
    end if;
  else
    if not private.is_backend() then
      if new.seller_id is distinct from old.seller_id or new.status is distinct from old.status
         or new.admin_note is distinct from old.admin_note or new.score is distinct from old.score
         or new.sterilised is distinct from old.sterilised or new.inspected_at is distinct from old.inspected_at
         or new.expires_at is distinct from old.expires_at or new.approved_at is distinct from old.approved_at
         or new.created_at is distinct from old.created_at then
        raise exception 'Only the team can change this.' using errcode = 'P0001';
      end if;
      if old.status in ('done','removed') then
        raise exception 'This listing is closed and cannot be edited.' using errcode = 'P0001';
      end if;
      if new.reserved is distinct from old.reserved and old.status <> 'live' then
        raise exception 'Only live listings can be marked as reserved.' using errcode = 'P0001';
      end if;
      if (new.type, new.title, new.description, new.category, new.condition, new.price, new.exchange_for,
          new.is_bundle, new.bundle_items, new.area, new.pickup_point, new.photos)
         is distinct from
         (old.type, old.title, old.description, old.category, old.condition, old.price, old.exchange_for,
          old.is_bundle, old.bundle_items, old.area, old.pickup_point, old.photos) then
        if not private.is_approved(auth.uid()) then
          raise exception 'Your account must be approved to edit listings.' using errcode = 'P0001';
        end if;
        new.status := 'pending';           -- edits go back to the team
        new.reserved := false;
      end if;
    end if;
    new.updated_at := now();
  end if;
  -- photos must live in the seller's own storage folder
  foreach p in array new.photos loop
    if p not like new.seller_id::text || '/%' then
      raise exception 'Invalid photo.' using errcode = 'P0001';
    end if;
  end loop;
  return new;
end $$;

create trigger guard_listing before insert or update on public.listings
  for each row execute function private.guard_listing();

create table public.inspections (
  listing_id    bigint primary key references public.listings(id) on delete cascade,
  inspector_id  uuid references public.profiles(id) on delete set null,
  functional    numeric(3,1) not null check (functional between 0 and 10),
  structure     numeric(3,1) not null check (structure between 0 and 10),
  cleanliness   numeric(3,1) not null check (cleanliness between 0 and 10),
  aesthetics    numeric(3,1) not null check (aesthetics between 0 and 10),
  completeness  numeric(3,1) not null check (completeness between 0 and 10),
  score         numeric(3,1) generated always as
                (round(functional * 0.30 + structure * 0.25 + cleanliness * 0.25
                     + aesthetics * 0.10 + completeness * 0.10, 1)) stored,
  sterilised    boolean not null default false,
  notes         text check (notes is null or length(notes) <= 1000),
  inspected_at  timestamptz not null default now()
);

create table public.saved_items (
  user_id    uuid not null references public.profiles(id) on delete cascade,
  listing_id bigint not null references public.listings(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, listing_id)
);

-- ---------------------------------------------------------------------
-- 5. Requests, messages, ratings, blocks
-- ---------------------------------------------------------------------
create table public.blocks (
  blocker_id uuid not null references public.profiles(id) on delete cascade,
  blocked_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);

create table public.requests (
  id                  bigint generated always as identity primary key,
  listing_id          bigint not null references public.listings(id) on delete cascade,
  buyer_id            uuid not null references public.profiles(id) on delete cascade,
  seller_id           uuid not null references public.profiles(id) on delete cascade,
  kind                text not null check (kind in ('offer','exchange','donation')),
  offer_price         int check (offer_price is null or offer_price between 1 and 1000000),
  exchange_listing_id bigint references public.listings(id) on delete set null,
  exchange_text       text check (exchange_text is null or length(exchange_text) <= 300),
  extra_cash          int check (extra_cash is null or extra_cash between 0 and 1000000),
  note                text check (note is null or length(note) <= 500),
  status              text not null default 'pending'
                      check (status in ('pending','accepted','declined','withdrawn','cancelled','completed')),
  status_note         text check (status_note is null or length(status_note) <= 300),
  rated               boolean not null default false,
  created_at          timestamptz not null default now(),
  responded_at        timestamptz,
  completed_at        timestamptz
);
create unique index requests_one_open on public.requests (listing_id, buyer_id)
  where status in ('pending','accepted');
create index requests_seller_idx on public.requests (seller_id);
create index requests_buyer_idx on public.requests (buyer_id);

create or replace function private.guard_request()
returns trigger language plpgsql as $$
declare l public.listings; x public.listings;
begin
  if private.is_backend() then return new; end if;
  if new.buyer_id is distinct from auth.uid() then
    raise exception 'You can only send requests as yourself.' using errcode = 'P0001';
  end if;
  if not private.is_approved(auth.uid()) then
    raise exception 'Your account must be approved before you can send requests.' using errcode = 'P0001';
  end if;
  select * into l from public.listings where id = new.listing_id;   -- RLS: only visible listings
  if l.id is null or l.status <> 'live' or l.expires_at < now() then
    raise exception 'This item is no longer available.' using errcode = 'P0001';
  end if;
  if l.reserved then
    raise exception 'This item is reserved for another deal right now.' using errcode = 'P0001';
  end if;
  if l.seller_id = auth.uid() then
    raise exception 'You cannot send a request on your own item.' using errcode = 'P0001';
  end if;
  if private.is_blocked_between(l.seller_id, auth.uid()) then
    raise exception 'You cannot send a request to this student.' using errcode = 'P0001';
  end if;
  if (select count(*) from public.requests where buyer_id = auth.uid() and status = 'pending') >= 30 then
    raise exception 'You have too many open requests. Wait for some replies first.' using errcode = 'P0001';
  end if;

  if l.type = 'sell' then
    if new.kind <> 'offer' or new.offer_price is null then
      raise exception 'Please enter your offer price.' using errcode = 'P0001';
    end if;
    new.exchange_listing_id := null; new.exchange_text := null; new.extra_cash := null;
  elsif l.type = 'exchange' then
    if new.kind <> 'exchange' then
      raise exception 'Please offer something in exchange.' using errcode = 'P0001';
    end if;
    if new.exchange_listing_id is not null then
      select * into x from public.listings where id = new.exchange_listing_id;
      if x.id is null or x.seller_id <> auth.uid() or x.status not in ('live','pending') then
        raise exception 'You can only offer one of your own active items.' using errcode = 'P0001';
      end if;
    elsif length(trim(coalesce(new.exchange_text, ''))) < 2 then
      raise exception 'Describe what you offer in exchange.' using errcode = 'P0001';
    end if;
    new.offer_price := null;
  else
    new.kind := 'donation'; new.offer_price := null;
    new.exchange_listing_id := null; new.exchange_text := null; new.extra_cash := null;
  end if;

  new.seller_id := l.seller_id;
  new.status := 'pending'; new.status_note := null; new.rated := false;
  new.created_at := now(); new.responded_at := null; new.completed_at := null;
  return new;
end $$;

create trigger guard_request before insert on public.requests
  for each row execute function private.guard_request();

create table public.messages (
  id         bigint generated always as identity primary key,
  request_id bigint not null references public.requests(id) on delete cascade,
  sender_id  uuid not null references public.profiles(id) on delete cascade,
  body       text not null check (length(trim(body)) between 1 and 1000),
  created_at timestamptz not null default now(),
  read_at    timestamptz
);
create index messages_request_idx on public.messages (request_id, created_at);

create or replace function private.can_message(p_request bigint)
returns boolean language sql stable security definer set search_path = public, private as $$
  select exists (select 1 from public.requests r
                 where r.id = p_request and r.status in ('accepted','completed')
                   and auth.uid() in (r.buyer_id, r.seller_id)
                   and not private.is_blocked_between(r.buyer_id, r.seller_id))
$$;

create table public.ratings (
  request_id bigint primary key references public.requests(id) on delete cascade,
  rater_id   uuid references public.profiles(id) on delete set null,
  seller_id  uuid not null references public.profiles(id) on delete cascade,
  stars      int not null check (stars between 1 and 5),
  comment    text check (comment is null or length(comment) <= 300),
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- 6. Reports, wanted posts, saved searches, notifications, admin log
-- ---------------------------------------------------------------------
create table public.reports (
  id               bigint generated always as identity primary key,
  reporter_id      uuid references public.profiles(id) on delete set null,
  listing_id       bigint references public.listings(id) on delete set null,
  reported_user_id uuid references public.profiles(id) on delete set null,
  reason           text not null check (reason in ('scam','prohibited','offensive','wrong_info','harassment','spam','other')),
  details          text check (details is null or length(details) <= 1000),
  status           text not null default 'open' check (status in ('open','resolved','dismissed')),
  admin_note       text check (admin_note is null or length(admin_note) <= 500),
  created_at       timestamptz not null default now(),
  resolved_at      timestamptz,
  resolved_by      uuid references public.profiles(id) on delete set null,
  check (listing_id is not null or reported_user_id is not null)
);

create or replace function private.guard_report()
returns trigger language plpgsql as $$
begin
  if not private.is_backend() then
    if new.reporter_id is distinct from auth.uid() then
      raise exception 'Reports are sent as yourself.' using errcode = 'P0001';
    end if;
    if new.reported_user_id = auth.uid() then
      raise exception 'You cannot report yourself.' using errcode = 'P0001';
    end if;
    if (select count(*) from public.reports where reporter_id = auth.uid() and created_at > now() - interval '1 day') >= 10 then
      raise exception 'Too many reports today. Please contact a help desk.' using errcode = 'P0001';
    end if;
    new.status := 'open'; new.admin_note := null; new.resolved_at := null; new.resolved_by := null;
    new.created_at := now();
  end if;
  return new;
end $$;
create trigger guard_report before insert on public.reports
  for each row execute function private.guard_report();

create table public.wanted_posts (
  id         bigint generated always as identity primary key,
  user_id    uuid not null references public.profiles(id) on delete cascade,
  title      text not null check (length(trim(title)) between 3 and 90),
  details    text check (details is null or length(details) <= 500),
  category   text not null check (category in
               ('bedding','cooling','kitchen','books','electronics','furniture','clothes','study','sports','other')),
  max_price  int check (max_price is null or max_price between 0 and 1000000),
  status     text not null default 'open' check (status in ('open','closed','removed')),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '60 days'
);

create or replace function private.guard_wanted()
returns trigger language plpgsql as $$
begin
  if private.is_backend() then return new; end if;
  if tg_op = 'INSERT' then
    if new.user_id is distinct from auth.uid() or not private.is_approved(auth.uid()) then
      raise exception 'Your account must be approved to post a wanted item.' using errcode = 'P0001';
    end if;
    if (select count(*) from public.wanted_posts where user_id = auth.uid() and status = 'open') >= 10 then
      raise exception 'You can have up to 10 open wanted posts.' using errcode = 'P0001';
    end if;
    new.status := 'open'; new.created_at := now(); new.expires_at := now() + interval '60 days';
  else
    if new.user_id is distinct from old.user_id or new.created_at is distinct from old.created_at
       or new.expires_at is distinct from old.expires_at or old.status = 'removed' or new.status = 'removed' then
      raise exception 'Only the team can change this.' using errcode = 'P0001';
    end if;
  end if;
  return new;
end $$;
create trigger guard_wanted before insert or update on public.wanted_posts
  for each row execute function private.guard_wanted();

create table public.wanted_replies (
  wanted_id  bigint not null references public.wanted_posts(id) on delete cascade,
  listing_id bigint not null references public.listings(id) on delete cascade,
  user_id    uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (wanted_id, listing_id)
);

create table public.saved_searches (
  id            bigint generated always as identity primary key,
  user_id       uuid not null references public.profiles(id) on delete cascade,
  name          text not null check (length(trim(name)) between 1 and 60),
  q             text check (q is null or length(q) <= 60),
  type          text check (type is null or type in ('sell','exchange','donate')),
  category      text,
  area          text,
  max_price     int check (max_price is null or max_price >= 0),
  verified_only boolean not null default false,
  created_at    timestamptz not null default now()
);

create or replace function private.guard_saved_search()
returns trigger language plpgsql as $$
begin
  if not private.is_backend()
     and (select count(*) from public.saved_searches where user_id = auth.uid()) >= 10 then
    raise exception 'You can save up to 10 searches.' using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger guard_saved_search before insert on public.saved_searches
  for each row execute function private.guard_saved_search();

create table public.notifications (
  id         bigint generated always as identity primary key,
  user_id    uuid not null references public.profiles(id) on delete cascade,
  kind       text not null,
  title      text not null,
  body       text,
  link       text,
  send_email boolean not null default false,
  emailed_at timestamptz,
  read_at    timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_user_idx on public.notifications (user_id, created_at desc);

create or replace function private.notify(p_user uuid, p_kind text, p_title text, p_body text,
                                          p_link text, p_email boolean)
returns void language sql security definer set search_path = public as $$
  insert into public.notifications (user_id, kind, title, body, link, send_email)
  values (p_user, p_kind, left(p_title, 200), left(p_body, 1000), p_link, p_email)
$$;

create table public.admin_log (
  id          bigint generated always as identity primary key,
  admin_id    uuid references public.profiles(id) on delete set null,
  admin_name  text,
  action      text not null,
  target_type text not null,
  target_id   text,
  details     text,
  created_at  timestamptz not null default now()
);

create or replace function private.log_admin(p_action text, p_type text, p_target text, p_details text)
returns void language sql security definer set search_path = public as $$
  insert into public.admin_log (admin_id, admin_name, action, target_type, target_id, details)
  values (auth.uid(), (select full_name from public.profiles where id = auth.uid()),
          p_action, p_type, p_target, left(p_details, 1000))
$$;

create or replace function private.require_admin()
returns void language plpgsql stable security definer set search_path = public, private as $$
begin
  if not private.is_admin() then
    raise exception 'Team members only.' using errcode = '42501';
  end if;
end $$;

-- After-insert notifications
create or replace function private.after_request_insert()
returns trigger language plpgsql security definer set search_path = public, private as $$
declare v_title text; v_name text;
begin
  select title into v_title from public.listings where id = new.listing_id;
  select full_name into v_name from public.profiles where id = new.buyer_id;
  perform private.notify(new.seller_id, 'request_new', 'New request on "' || v_title || '"',
    coalesce(v_name, 'A student') || ' sent you a request. Open your account to accept or decline.',
    '#account/received', true);
  return new;
end $$;
create trigger after_request_insert after insert on public.requests
  for each row execute function private.after_request_insert();

create or replace function private.after_message_insert()
returns trigger language plpgsql security definer set search_path = public, private as $$
declare r public.requests; v_to uuid; v_link text;
begin
  select * into r from public.requests where id = new.request_id;
  v_to := case when new.sender_id = r.buyer_id then r.seller_id else r.buyer_id end;
  v_link := '#chat-' || r.id;
  if not exists (select 1 from public.notifications where user_id = v_to and link = v_link and read_at is null) then
    perform private.notify(v_to, 'message', 'New message',
      (select full_name from public.profiles where id = new.sender_id) || ' sent you a message.', v_link, false);
  end if;
  return new;
end $$;
create trigger after_message_insert after insert on public.messages
  for each row execute function private.after_message_insert();

-- Saved-search alerts when a listing goes live
create or replace function private.match_saved_searches(p_listing bigint)
returns void language plpgsql security definer set search_path = public, private as $$
declare l public.listings;
begin
  select * into l from public.listings where id = p_listing;
  insert into public.notifications (user_id, kind, title, body, link, send_email)
  select distinct on (s.user_id) s.user_id, 'saved_search', 'New match for "' || s.name || '"',
         l.title || case when l.type = 'sell' then ' — PKR ' || l.price
                         when l.type = 'donate' then ' — Free' else ' — Exchange' end,
         '#item-' || l.id, true
    from public.saved_searches s
   where s.user_id <> l.seller_id
     and (s.type is null or s.type = l.type)
     and (s.category is null or s.category = l.category)
     and (s.area is null or s.area = l.area)
     and (s.max_price is null or l.type <> 'sell' or l.price <= s.max_price)
     and (not s.verified_only or l.score is not null)
     and (s.q is null or l.title ilike '%' || s.q || '%' or l.description ilike '%' || s.q || '%')
     and not private.is_blocked_between(s.user_id, l.seller_id);
end $$;

-- ---------------------------------------------------------------------
-- 7. Row-level security policies
-- ---------------------------------------------------------------------
alter table public.settings          enable row level security;
alter table public.email_domains     enable row level security;
alter table public.profiles          enable row level security;
alter table public.private_profiles  enable row level security;
alter table public.listings          enable row level security;
alter table public.inspections       enable row level security;
alter table public.saved_items       enable row level security;
alter table public.blocks            enable row level security;
alter table public.requests          enable row level security;
alter table public.messages          enable row level security;
alter table public.ratings           enable row level security;
alter table public.reports           enable row level security;
alter table public.wanted_posts      enable row level security;
alter table public.wanted_replies    enable row level security;
alter table public.saved_searches    enable row level security;
alter table public.notifications     enable row level security;
alter table public.admin_log         enable row level security;

create policy "settings readable" on public.settings for select using (true);
create policy "domains readable"  on public.email_domains for select using (true);

create policy "approved profiles are public" on public.profiles for select
  using (status = 'approved' or id = auth.uid() or private.is_admin());

create policy "own private profile" on public.private_profiles for select
  using (id = auth.uid() or private.is_admin());
create policy "edit own private profile" on public.private_profiles for update
  using (id = auth.uid()) with check (id = auth.uid());

create policy "live listings are public" on public.listings for select
  using ((status = 'live' and expires_at > now())
         or seller_id = auth.uid()
         or private.is_admin()
         or exists (select 1 from public.requests r
                    where r.listing_id = listings.id and r.buyer_id = auth.uid()));
create policy "create own listings" on public.listings for insert
  with check (seller_id = auth.uid());
create policy "edit own listings" on public.listings for update
  using (seller_id = auth.uid()) with check (seller_id = auth.uid());
create policy "delete own open listings" on public.listings for delete
  using (seller_id = auth.uid() and status <> 'done');

create policy "inspections follow listing" on public.inspections for select
  using (exists (select 1 from public.listings l where l.id = inspections.listing_id));

create policy "own saved items" on public.saved_items for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy "own blocks" on public.blocks for all
  using (blocker_id = auth.uid()) with check (blocker_id = auth.uid());

create policy "request parties" on public.requests for select
  using (buyer_id = auth.uid() or seller_id = auth.uid() or private.is_admin());
create policy "send requests" on public.requests for insert
  with check (buyer_id = auth.uid());

create policy "chat parties read" on public.messages for select
  using (exists (select 1 from public.requests r where r.id = messages.request_id
                 and auth.uid() in (r.buyer_id, r.seller_id)));
create policy "chat parties write" on public.messages for insert
  with check (sender_id = auth.uid() and private.can_message(request_id));

create policy "ratings are public" on public.ratings for select using (true);

create policy "own reports" on public.reports for select
  using (reporter_id = auth.uid() or private.is_admin());
create policy "send reports" on public.reports for insert
  with check (reporter_id = auth.uid());

create policy "open wanted posts are public" on public.wanted_posts for select
  using ((status = 'open' and expires_at > now()) or user_id = auth.uid() or private.is_admin());
create policy "create wanted posts" on public.wanted_posts for insert with check (user_id = auth.uid());
create policy "edit own wanted posts" on public.wanted_posts for update
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "delete own wanted posts" on public.wanted_posts for delete using (user_id = auth.uid());

create policy "wanted replies visible to both" on public.wanted_replies for select
  using (user_id = auth.uid() or private.is_admin()
         or exists (select 1 from public.wanted_posts w where w.id = wanted_replies.wanted_id and w.user_id = auth.uid()));

create policy "own saved searches" on public.saved_searches for all
  using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy "own notifications" on public.notifications for select using (user_id = auth.uid());

create policy "team reads log" on public.admin_log for select using (private.is_admin());

-- Table privileges (RLS above decides which rows)
grant select on all tables in schema public to anon;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant all on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to authenticated, service_role;
revoke insert, update, delete on public.settings, public.email_domains, public.profiles,
  public.inspections, public.ratings, public.notifications, public.admin_log, public.wanted_replies
  from authenticated;
revoke update, delete on public.requests, public.messages, public.reports from authenticated;
revoke insert, delete on public.private_profiles from authenticated;

grant execute on all functions in schema private to anon, authenticated, service_role;

-- ---------------------------------------------------------------------
-- 8. Functions the website calls (RPC). Each checks the caller itself.
-- ---------------------------------------------------------------------

-- Sign-up page: is this address allowed, and which school does it map to?
create or replace function public.check_email(p_email text)
returns jsonb language sql stable security definer set search_path = public, private as $$
  select jsonb_build_object(
    'allowed', private.email_allowed(p_email),
    'school',  private.school_for_email(p_email),
    'schools', to_jsonb(private.known_schools()))
$$;

-- Browse: search, filter, sort, paginate. Runs with the caller's rights (RLS applies).
create or replace function public.search_listings(
  p_q text default null, p_type text default null, p_category text default null,
  p_area text default null, p_max_price int default null, p_verified_only boolean default false,
  p_sort text default 'newest', p_limit int default 12, p_offset int default 0,
  p_moving_out boolean default false)
returns setof public.listings language sql stable set search_path = public as $$
  select l.* from public.listings l
   where l.status = 'live' and l.expires_at > now()
     and (p_type is null or l.type = p_type)
     and (p_category is null or l.category = p_category)
     and (p_area is null or l.area = p_area)
     and (p_max_price is null or l.type <> 'sell' or l.price <= p_max_price)
     and (not coalesce(p_verified_only, false) or l.score is not null)
     and (not coalesce(p_moving_out, false) or l.moving_out)
     and (p_q is null or p_q = '' or l.title ilike '%' || p_q || '%' or l.description ilike '%' || p_q || '%'
          or array_to_string(l.bundle_items, ' ') ilike '%' || p_q || '%')
   order by
     case when p_sort = 'price_asc'  then coalesce(l.price, 0) end asc nulls last,
     case when p_sort = 'price_desc' then coalesce(l.price, 0) end desc nulls last,
     case when p_sort = 'score'      then l.score end desc nulls last,
     l.approved_at desc nulls last, l.id desc
   limit least(greatest(coalesce(p_limit, 12), 1), 60) offset greatest(coalesce(p_offset, 0), 0)
$$;

-- Price suggestion from items that actually sold
create or replace function public.price_suggestion(p_category text, p_title text default '')
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v_words text[]; r jsonb;
begin
  v_words := array(select w from regexp_split_to_table(lower(coalesce(p_title,'')), '[^a-z0-9]+') w where length(w) >= 4);
  with sold as (
    select price, (exists (select 1 from unnest(v_words) w where lower(title) like '%' || w || '%')) as is_similar
      from public.listings where status = 'done' and type = 'sell' and category = p_category and price is not null
  ), pick as (
    select price from sold where is_similar
    union all
    select price from sold where not exists (select 1 from sold where is_similar)
  )
  select jsonb_build_object(
    'count', count(*),
    'median', round(percentile_cont(0.5) within group (order by price)),
    'low', min(price), 'high', max(price)) into r from pick;
  return r;
end $$;

create or replace function public.public_stats()
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'donated',  (select count(*) from public.listings where status = 'done' and type = 'donate'),
    'free_live',(select count(*) from public.listings where status = 'live' and type = 'donate' and expires_at > now()),
    'live',     (select count(*) from public.listings where status = 'live' and expires_at > now()),
    'deals',    (select count(*) from public.listings where status = 'done'))
$$;

-- Phone number and hostel: only for the two students in an accepted deal.
create or replace function public.get_contact(p_request bigint)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare r public.requests; v_other uuid;
begin
  select * into r from public.requests where id = p_request;
  if r.id is null or auth.uid() is null or auth.uid() not in (r.buyer_id, r.seller_id) then
    raise exception 'Not your deal.' using errcode = '42501';
  end if;
  if r.status not in ('accepted','completed') then
    raise exception 'Contact details appear after the request is accepted.' using errcode = 'P0001';
  end if;
  v_other := case when auth.uid() = r.buyer_id then r.seller_id else r.buyer_id end;
  return (select jsonb_build_object('full_name', p.full_name, 'school', p.school, 'phone', pp.phone,
                                    'living', pp.living, 'area', pp.area, 'hostel', pp.hostel)
            from public.profiles p join public.private_profiles pp on pp.id = p.id where p.id = v_other);
end $$;

create or replace function public.respond_request(p_request bigint, p_accept boolean, p_note text default null)
returns void language plpgsql security definer set search_path = public, private as $$
declare r public.requests; v_title text;
begin
  select * into r from public.requests where id = p_request for update;
  if r.id is null or r.seller_id <> auth.uid() then
    raise exception 'Not your request.' using errcode = '42501';
  end if;
  if r.status <> 'pending' then
    raise exception 'This request was already answered.' using errcode = 'P0001';
  end if;
  if p_accept and exists (select 1 from public.listings where id = r.listing_id and (status <> 'live' or expires_at < now())) then
    raise exception 'This listing is not live any more.' using errcode = 'P0001';
  end if;
  update public.requests set status = case when p_accept then 'accepted' else 'declined' end,
         status_note = left(p_note, 300), responded_at = now() where id = r.id;
  update public.profiles set resp_count = resp_count + 1,
         resp_minutes = resp_minutes + greatest(0, extract(epoch from now() - r.created_at)::bigint / 60)
   where id = r.seller_id;
  select title into v_title from public.listings where id = r.listing_id;
  if p_accept then
    update public.listings set reserved = true where id = r.listing_id;
    perform private.notify(r.buyer_id, 'request_accepted', 'Request accepted: "' || v_title || '"',
      'The seller accepted. You can now see each other''s phone number and chat in the app.', '#chat-' || r.id, true);
  else
    perform private.notify(r.buyer_id, 'request_declined', 'Request declined: "' || v_title || '"',
      coalesce(p_note, 'The seller declined this request.'), '#account/sent', false);
  end if;
end $$;

create or replace function public.withdraw_request(p_request bigint)
returns void language plpgsql security definer set search_path = public, private as $$
declare r public.requests;
begin
  select * into r from public.requests where id = p_request for update;
  if r.id is null or r.buyer_id <> auth.uid() then
    raise exception 'Not your request.' using errcode = '42501';
  end if;
  if r.status not in ('pending','accepted') then
    raise exception 'This request is already closed.' using errcode = 'P0001';
  end if;
  update public.requests set status = 'withdrawn', responded_at = coalesce(responded_at, now()) where id = r.id;
  if r.status = 'accepted' and not exists (select 1 from public.requests
       where listing_id = r.listing_id and status = 'accepted') then
    update public.listings set reserved = false where id = r.listing_id and status = 'live';
  end if;
  perform private.notify(r.seller_id, 'request_withdrawn', 'A request was withdrawn', null, '#account/received', false);
end $$;

create or replace function public.complete_request(p_request bigint)
returns void language plpgsql security definer set search_path = public, private as $$
declare r public.requests; l public.listings;
begin
  select * into r from public.requests where id = p_request for update;
  if r.id is null or r.seller_id <> auth.uid() then
    raise exception 'Only the seller can mark a deal complete.' using errcode = '42501';
  end if;
  if r.status <> 'accepted' then
    raise exception 'Only accepted requests can be completed.' using errcode = 'P0001';
  end if;
  select * into l from public.listings where id = r.listing_id for update;
  update public.requests set status = 'completed', completed_at = now() where id = r.id;
  update public.listings set status = 'done', reserved = false where id = r.listing_id;
  update public.requests set status = 'declined', status_note = 'The item went to someone else.', responded_at = now()
   where listing_id = r.listing_id and id <> r.id and status in ('pending','accepted');
  -- an item offered in exchange is gone too
  if r.exchange_listing_id is not null then
    update public.listings set status = 'done', reserved = false
     where id = r.exchange_listing_id and seller_id = r.buyer_id and status in ('live','pending');
    update public.requests set status = 'declined', status_note = 'The item went to someone else.', responded_at = now()
     where listing_id = r.exchange_listing_id and status in ('pending','accepted');
  end if;
  update public.profiles set deals_done = deals_done + 1,
         donations_done = donations_done + case when l.type = 'donate' then 1 else 0 end
   where id = r.seller_id;
  update public.profiles set deals_done = deals_done + 1 where id = r.buyer_id;
  perform private.notify(r.buyer_id, 'rate_seller', 'Deal complete: "' || l.title || '"',
    'How did it go? Rate the seller.', '#account/sent', false);
end $$;

create or replace function public.rate_seller(p_request bigint, p_stars int, p_comment text default null)
returns void language plpgsql security definer set search_path = public as $$
declare r public.requests;
begin
  select * into r from public.requests where id = p_request for update;
  if r.id is null or r.buyer_id <> auth.uid() then
    raise exception 'Only the buyer can rate this deal.' using errcode = '42501';
  end if;
  if r.status <> 'completed' then
    raise exception 'You can rate after the deal is complete.' using errcode = 'P0001';
  end if;
  if r.rated then
    raise exception 'You already rated this deal.' using errcode = 'P0001';
  end if;
  if p_stars is null or p_stars not between 1 and 5 then
    raise exception 'Choose 1 to 5 stars.' using errcode = 'P0001';
  end if;
  insert into public.ratings (request_id, rater_id, seller_id, stars, comment)
  values (r.id, auth.uid(), r.seller_id, p_stars, nullif(left(trim(coalesce(p_comment,'')), 300), ''));
  update public.requests set rated = true where id = r.id;
  update public.profiles set rating_sum = rating_sum + p_stars, rating_count = rating_count + 1 where id = r.seller_id;
end $$;

create or replace function public.renew_listing(p_listing bigint)
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.listings set expires_at = now() + interval '60 days'
   where id = p_listing and seller_id = auth.uid() and status = 'live';
  if not found then
    raise exception 'Only your live listings can be renewed.' using errcode = 'P0001';
  end if;
end $$;

create or replace function public.mark_messages_read(p_request bigint)
returns void language sql security definer set search_path = public as $$
  update public.messages m set read_at = now()
    from public.requests r
   where m.request_id = p_request and r.id = m.request_id and m.read_at is null
     and m.sender_id <> auth.uid() and auth.uid() in (r.buyer_id, r.seller_id);
  update public.notifications set read_at = now()
   where user_id = auth.uid() and link = '#chat-' || p_request and read_at is null;
$$;

create or replace function public.mark_notifications_read()
returns void language sql security definer set search_path = public as $$
  update public.notifications set read_at = now() where user_id = auth.uid() and read_at is null
$$;

create or replace function public.reply_wanted(p_wanted bigint, p_listing bigint)
returns void language plpgsql security definer set search_path = public, private as $$
declare w public.wanted_posts; l public.listings;
begin
  select * into w from public.wanted_posts where id = p_wanted;
  select * into l from public.listings where id = p_listing;
  if not private.is_approved(auth.uid()) then
    raise exception 'Your account must be approved first.' using errcode = 'P0001';
  end if;
  if w.id is null or w.status <> 'open' or w.expires_at < now() then
    raise exception 'This wanted post is closed.' using errcode = 'P0001';
  end if;
  if l.id is null or l.seller_id <> auth.uid() or l.status not in ('live','pending') then
    raise exception 'Choose one of your own active listings.' using errcode = 'P0001';
  end if;
  if w.user_id = auth.uid() then
    raise exception 'That is your own wanted post.' using errcode = 'P0001';
  end if;
  if private.is_blocked_between(w.user_id, auth.uid()) then
    raise exception 'You cannot reply to this student.' using errcode = 'P0001';
  end if;
  insert into public.wanted_replies (wanted_id, listing_id, user_id) values (w.id, l.id, auth.uid())
  on conflict do nothing;
  perform private.notify(w.user_id, 'wanted_reply', 'Someone has what you want: "' || w.title || '"',
    l.title, '#wanted', false);
end $$;

-- Delete my account. The page removes the photos from storage first,
-- then calls this. Everything else is removed by ON DELETE CASCADE.
create or replace function public.delete_my_account()
returns void language plpgsql security definer set search_path = public, auth as $$
begin
  if auth.uid() is null then
    raise exception 'Not signed in.' using errcode = '42501';
  end if;
  delete from auth.users where id = auth.uid();
end $$;

-- ------------------------- Team (admin) functions --------------------
create or replace function public.admin_overview()
returns jsonb language plpgsql stable security definer set search_path = public, private as $$
begin
  perform private.require_admin();
  return jsonb_build_object(
    'pending_students', (select count(*) from public.profiles where status = 'pending'),
    'pending_listings', (select count(*) from public.listings where status = 'pending'),
    'inspections',      (select count(*) from public.listings where inspection_requested and inspected_at is null
                                                               and status in ('pending','live')),
    'open_requests',    (select count(*) from public.requests where status in ('pending','accepted')),
    'open_reports',     (select count(*) from public.reports where status = 'open'),
    'students',         (select count(*) from public.profiles where status = 'approved'),
    'live_listings',    (select count(*) from public.listings where status = 'live' and expires_at > now()));
end $$;

create or replace function public.admin_stats()
returns jsonb language plpgsql stable security definer set search_path = public, private as $$
begin
  perform private.require_admin();
  return jsonb_build_object(
    'signups_weekly', (select coalesce(jsonb_agg(jsonb_build_object('week', w, 'count', c) order by w), '[]')
       from (select gs::date as w,
                    (select count(*) from public.profiles p
                      where p.created_at >= gs and p.created_at < gs + interval '7 days') as c
               from generate_series(date_trunc('week', now()) - interval '7 weeks',
                                    date_trunc('week', now()), interval '1 week') gs) t),
    'sold',      (select count(*) from public.listings where status = 'done' and type = 'sell'),
    'donated',   (select count(*) from public.listings where status = 'done' and type = 'donate'),
    'exchanged', (select count(*) from public.listings where status = 'done' and type = 'exchange'),
    'top_categories', (select coalesce(jsonb_agg(jsonb_build_object('category', category, 'count', c) order by c desc), '[]')
       from (select category, count(*) c from public.listings where status in ('live','done')
             group by category order by c desc limit 6) t));
end $$;

create or replace function public.admin_set_student_status(p_ids uuid[], p_status text, p_reason text default null)
returns int language plpgsql security definer set search_path = public, private as $$
declare v_id uuid; v_old text; n int := 0;
begin
  perform private.require_admin();
  if p_status not in ('approved','rejected','suspended','pending') then
    raise exception 'Unknown status.' using errcode = 'P0001';
  end if;
  if p_status in ('rejected','suspended') and length(trim(coalesce(p_reason,''))) < 3 then
    raise exception 'Please give a reason the student will see.' using errcode = 'P0001';
  end if;
  foreach v_id in array p_ids loop
    if v_id = auth.uid() then
      raise exception 'You cannot change your own status.' using errcode = 'P0001';
    end if;
    select status into v_old from public.profiles where id = v_id for update;
    if v_old is null or v_old = p_status then continue; end if;
    if v_old = 'unconfirmed' and p_status = 'approved' then
      raise exception 'This student has not entered their e-mail code yet.' using errcode = 'P0001';
    end if;
    update public.profiles set status = p_status,
           approved_at = case when p_status = 'approved' then now() else approved_at end where id = v_id;
    update public.private_profiles set status_reason = case when p_status = 'approved' then null else left(p_reason, 500) end
     where id = v_id;
    if p_status = 'suspended' then
      update public.listings set status = 'removed', reserved = false, admin_note = 'Account suspended.'
       where seller_id = v_id and status in ('live','pending','changes');
      update public.requests set status = 'cancelled', status_note = 'Account suspended.'
       where (buyer_id = v_id or seller_id = v_id) and status in ('pending','accepted');
    end if;
    perform private.notify(v_id,
      case p_status when 'approved' then 'account_approved' when 'rejected' then 'account_rejected'
                    when 'suspended' then 'account_suspended' else 'account_pending' end,
      case p_status when 'approved' then 'Your account is approved'
                    when 'rejected' then 'Your account was not approved'
                    when 'suspended' then 'Your account is suspended'
                    else 'Your account is waiting for review' end,
      case when p_status = 'approved' then 'You are now a Verified NUST Student. You can list items and send requests.'
           else p_reason end,
      '#account', p_status in ('approved','rejected'));
    perform private.log_admin('student_' || p_status, 'student', v_id::text,
      (select full_name from public.profiles where id = v_id) || coalesce(' — ' || p_reason, ''));
    n := n + 1;
  end loop;
  return n;
end $$;

create or replace function public.admin_set_school(p_user uuid, p_school text)
returns void language plpgsql security definer set search_path = public, private as $$
begin
  perform private.require_admin();
  if p_school is null or length(trim(p_school)) < 2 then
    raise exception 'Choose a school.' using errcode = 'P0001';
  end if;
  update public.profiles set school = trim(p_school), school_self_selected = false where id = p_user;
  perform private.log_admin('school_changed', 'student', p_user::text, p_school);
end $$;

create or replace function public.admin_set_listing_status(p_ids bigint[], p_status text, p_note text default null)
returns int language plpgsql security definer set search_path = public, private as $$
declare v_id bigint; l public.listings; n int := 0;
begin
  perform private.require_admin();
  if p_status not in ('live','changes','rejected','removed') then
    raise exception 'Unknown status.' using errcode = 'P0001';
  end if;
  if p_status in ('changes','rejected','removed') and length(trim(coalesce(p_note,''))) < 3 then
    raise exception 'Please add a note for the student.' using errcode = 'P0001';
  end if;
  foreach v_id in array p_ids loop
    select * into l from public.listings where id = v_id for update;
    if l.id is null or l.status = p_status or l.status = 'done' then continue; end if;
    update public.listings
       set status = p_status,
           admin_note = case when p_status = 'live' then null else left(p_note, 500) end,
           approved_at = case when p_status = 'live' then now() else approved_at end,
           expires_at = case when p_status = 'live' then now() + interval '60 days' else expires_at end,
           reserved = case when p_status = 'live' then reserved else false end
     where id = v_id;
    if p_status <> 'live' then
      update public.requests set status = 'cancelled', status_note = 'The listing was taken down.'
       where listing_id = v_id and status in ('pending','accepted');
    end if;
    perform private.notify(l.seller_id,
      case p_status when 'live' then 'listing_approved' when 'changes' then 'listing_changes'
                    when 'rejected' then 'listing_rejected' else 'listing_removed' end,
      case p_status when 'live' then 'Your listing is live: "' || l.title || '"'
                    when 'changes' then 'Changes needed: "' || l.title || '"'
                    when 'rejected' then 'Listing not approved: "' || l.title || '"'
                    else 'Listing removed: "' || l.title || '"' end,
      coalesce(p_note, 'Students can now see it and send requests.'),
      case when p_status = 'live' then '#item-' || v_id else '#account/listings' end,
      p_status in ('live','changes','rejected'));
    if p_status = 'live' then perform private.match_saved_searches(v_id); end if;
    perform private.log_admin('listing_' || p_status, 'listing', v_id::text, l.title || coalesce(' — ' || p_note, ''));
    n := n + 1;
  end loop;
  return n;
end $$;

create or replace function public.admin_save_inspection(p_listing bigint, p_functional numeric, p_structure numeric,
  p_cleanliness numeric, p_aesthetics numeric, p_completeness numeric, p_sterilised boolean, p_notes text default null)
returns numeric language plpgsql security definer set search_path = public, private as $$
declare v_score numeric; l public.listings;
begin
  perform private.require_admin();
  select * into l from public.listings where id = p_listing;
  if l.id is null then raise exception 'Listing not found.' using errcode = 'P0001'; end if;
  insert into public.inspections (listing_id, inspector_id, functional, structure, cleanliness, aesthetics,
                                  completeness, sterilised, notes, inspected_at)
  values (p_listing, auth.uid(), p_functional, p_structure, p_cleanliness, p_aesthetics, p_completeness,
          coalesce(p_sterilised, false), nullif(trim(coalesce(p_notes,'')), ''), now())
  on conflict (listing_id) do update set inspector_id = excluded.inspector_id, functional = excluded.functional,
    structure = excluded.structure, cleanliness = excluded.cleanliness, aesthetics = excluded.aesthetics,
    completeness = excluded.completeness, sterilised = excluded.sterilised, notes = excluded.notes,
    inspected_at = now()
  returning score into v_score;
  update public.listings set score = v_score, sterilised = coalesce(p_sterilised, false), inspected_at = now()
   where id = p_listing;
  perform private.notify(l.seller_id, 'inspected', 'Verified & Rated: ' || v_score || '/10',
    '"' || l.title || '" was inspected by the team.', '#item-' || p_listing, false);
  perform private.log_admin('inspection_saved', 'listing', p_listing::text, l.title || ' — ' || v_score || '/10');
  return v_score;
end $$;

create or replace function public.admin_cancel_request(p_request bigint, p_reason text default null)
returns void language plpgsql security definer set search_path = public, private as $$
declare r public.requests;
begin
  perform private.require_admin();
  select * into r from public.requests where id = p_request for update;
  if r.id is null or r.status not in ('pending','accepted') then
    raise exception 'Only open requests can be cancelled.' using errcode = 'P0001';
  end if;
  update public.requests set status = 'cancelled', status_note = left(coalesce(p_reason, 'Cancelled by the team.'), 300)
   where id = r.id;
  if r.status = 'accepted' and not exists (select 1 from public.requests where listing_id = r.listing_id and status = 'accepted') then
    update public.listings set reserved = false where id = r.listing_id;
  end if;
  perform private.notify(r.buyer_id, 'request_cancelled', 'A request was cancelled by the team', p_reason, '#account/sent', false);
  perform private.notify(r.seller_id, 'request_cancelled', 'A request was cancelled by the team', p_reason, '#account/received', false);
  perform private.log_admin('request_cancelled', 'request', r.id::text, p_reason);
end $$;

create or replace function public.admin_add_domain(p_domain text, p_school text default null)
returns void language plpgsql security definer set search_path = public, private as $$
begin
  perform private.require_admin();
  insert into public.email_domains (domain, school) values (lower(trim(p_domain)), nullif(trim(coalesce(p_school,'')), ''))
  on conflict (domain) do update set school = excluded.school;
  perform private.log_admin('domain_saved', 'domain', lower(trim(p_domain)), coalesce(p_school, '(student picks)'));
end $$;

create or replace function public.admin_remove_domain(p_domain text)
returns void language plpgsql security definer set search_path = public, private as $$
begin
  perform private.require_admin();
  delete from public.email_domains where domain = lower(trim(p_domain));
  perform private.log_admin('domain_removed', 'domain', lower(trim(p_domain)), null);
end $$;

create or replace function public.admin_set_setting(p_key text, p_value jsonb)
returns void language plpgsql security definer set search_path = public, private as $$
begin
  perform private.require_admin();
  if p_key not in ('manual_approval','moving_out_mode','moving_out_message') then
    raise exception 'Unknown setting.' using errcode = 'P0001';
  end if;
  insert into public.settings (key, value, updated_at) values (p_key, p_value, now())
  on conflict (key) do update set value = excluded.value, updated_at = now();
  perform private.log_admin('setting_changed', 'setting', p_key, p_value::text);
end $$;

create or replace function public.admin_resolve_report(p_report bigint, p_status text, p_note text default null)
returns void language plpgsql security definer set search_path = public, private as $$
begin
  perform private.require_admin();
  if p_status not in ('resolved','dismissed','open') then
    raise exception 'Unknown status.' using errcode = 'P0001';
  end if;
  update public.reports set status = p_status, admin_note = left(p_note, 500),
         resolved_at = case when p_status = 'open' then null else now() end,
         resolved_by = case when p_status = 'open' then null else auth.uid() end
   where id = p_report;
  perform private.log_admin('report_' || p_status, 'report', p_report::text, p_note);
end $$;

create or replace function public.admin_remove_wanted(p_wanted bigint, p_note text default null)
returns void language plpgsql security definer set search_path = public, private as $$
begin
  perform private.require_admin();
  update public.wanted_posts set status = 'removed' where id = p_wanted;
  perform private.log_admin('wanted_removed', 'wanted', p_wanted::text, p_note);
end $$;

-- Only signed-in users may call the RPCs that change data.
revoke execute on function public.respond_request(bigint, boolean, text), public.withdraw_request(bigint),
  public.complete_request(bigint), public.rate_seller(bigint, int, text), public.renew_listing(bigint),
  public.mark_messages_read(bigint), public.mark_notifications_read(), public.reply_wanted(bigint, bigint),
  public.delete_my_account(), public.get_contact(bigint), public.admin_overview(), public.admin_stats(),
  public.admin_set_student_status(uuid[], text, text), public.admin_set_school(uuid, text),
  public.admin_set_listing_status(bigint[], text, text),
  public.admin_save_inspection(bigint, numeric, numeric, numeric, numeric, numeric, boolean, text),
  public.admin_cancel_request(bigint, text), public.admin_add_domain(text, text), public.admin_remove_domain(text),
  public.admin_set_setting(text, jsonb), public.admin_resolve_report(bigint, text, text),
  public.admin_remove_wanted(bigint, text)
  from public, anon;
grant execute on all functions in schema public to authenticated, service_role;

-- ---------------------------------------------------------------------
-- 9. Photo storage: public bucket, students write only to their own folder
-- ---------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('listing-photos', 'listing-photos', true, 3145728, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = true, file_size_limit = 3145728,
  allowed_mime_types = array['image/jpeg','image/png','image/webp'];

create policy "listing photos are public" on storage.objects for select
  using (bucket_id = 'listing-photos');
create policy "upload to own folder" on storage.objects for insert to authenticated
  with check (bucket_id = 'listing-photos' and (storage.foldername(name))[1] = auth.uid()::text
              and private.is_approved(auth.uid()));
create policy "update own photos" on storage.objects for update to authenticated
  using (bucket_id = 'listing-photos' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "delete own photos" on storage.objects for delete to authenticated
  using (bucket_id = 'listing-photos' and (storage.foldername(name))[1] = auth.uid()::text);


-- =====================================================================
-- Paid listings (Sell and Exchange): Rs 150 for 7 days, Rs 250 for 14 days.
-- Flow: student submits (free) -> team checks content -> "payment" status ->
--       student pays by bank/SadaPay and uploads a screenshot -> team confirms ->
--       listing goes live for the paid number of days.
-- Safe to run more than once. Also appended to schema.sql for new installs.
-- =====================================================================

-- 1. settings: plans and where to pay (readable by everyone, changed only by the team)
insert into public.settings (key, value) values
  ('listing_plans', '[{"days":7,"price":150},{"days":14,"price":250}]'),
  ('payment_account', '{"method":"SadaPay","number":"03008727444","name":"Umar Alvi"}')
on conflict (key) do nothing;

-- 2. listings: new "payment" status and the date the paid time ends
alter table public.listings drop constraint if exists listings_status_check;
alter table public.listings add constraint listings_status_check
  check (status in ('pending','payment','live','changes','rejected','removed','done'));
alter table public.listings add column if not exists paid_until timestamptz;

-- listings that were already approved before payments existed keep their time
update public.listings set paid_until = expires_at
 where type in ('sell','exchange') and status = 'live' and paid_until is null;

-- the owner can never change paid_until
create or replace function private.guard_listing_paid()
returns trigger language plpgsql set search_path = public, private, pg_temp as $$
begin
  if tg_op = 'INSERT' and not private.is_backend() then new.paid_until := null; end if;
  if tg_op = 'UPDATE' and not private.is_backend() and new.paid_until is distinct from old.paid_until then
    raise exception 'Only the team can change this.' using errcode = 'P0001';
  end if;
  return new;
end $$;
drop trigger if exists guard_listing_paid on public.listings;
create trigger guard_listing_paid before insert or update on public.listings
  for each row execute function private.guard_listing_paid();

-- 3. payments
create table if not exists public.payments (
  id          bigint generated always as identity primary key,
  listing_id  bigint not null references public.listings(id) on delete cascade,
  user_id     uuid not null references public.profiles(id) on delete cascade,
  days        int not null check (days in (7, 14)),
  amount      int not null check (amount between 1 and 100000),
  proof_path  text not null check (length(proof_path) between 5 and 300),
  txn_id      text check (txn_id is null or length(txn_id) <= 64),
  status      text not null default 'submitted' check (status in ('submitted','confirmed','rejected','refunded')),
  admin_note  text check (admin_note is null or length(admin_note) <= 500),
  created_at  timestamptz not null default now(),
  decided_at  timestamptz,
  decided_by  uuid references public.profiles(id) on delete set null
);
create index if not exists payments_listing_idx on public.payments (listing_id);
create index if not exists payments_status_idx on public.payments (status, created_at desc);
create unique index if not exists payments_one_open on public.payments (listing_id) where status = 'submitted';

alter table public.payments enable row level security;
drop policy if exists "own payments or team" on public.payments;
create policy "own payments or team" on public.payments for select
  using (user_id = auth.uid() or private.is_admin());
revoke insert, update, delete on public.payments from anon, authenticated;
grant select on public.payments to authenticated;

-- 4. private storage for payment screenshots: only the student and the team can see them
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('payment-proofs', 'payment-proofs', false, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = false, file_size_limit = 5242880,
  allowed_mime_types = array['image/jpeg','image/png','image/webp'];
drop policy if exists "payment proofs: own or team can view" on storage.objects;
create policy "payment proofs: own or team can view" on storage.objects for select to authenticated
  using (bucket_id = 'payment-proofs' and ((storage.foldername(name))[1] = auth.uid()::text or private.is_admin()));
drop policy if exists "payment proofs: upload to own folder" on storage.objects;
create policy "payment proofs: upload to own folder" on storage.objects for insert to authenticated
  with check (bucket_id = 'payment-proofs' and (storage.foldername(name))[1] = auth.uid()::text
              and private.is_approved(auth.uid()));
drop policy if exists "payment proofs: delete own" on storage.objects;
create policy "payment proofs: delete own" on storage.objects for delete to authenticated
  using (bucket_id = 'payment-proofs' and (storage.foldername(name))[1] = auth.uid()::text);

create or replace function private.plan_price(p_days int)
returns int language sql stable set search_path = public, private, pg_temp as $$
  select (p->>'price')::int
    from public.settings s, jsonb_array_elements(s.value) p
   where s.key = 'listing_plans' and (p->>'days')::int = p_days
   limit 1 $$;

-- 5. team approval: Sell/Exchange go to "payment" unless they still have paid time
create or replace function public.admin_set_listing_status(p_ids bigint[], p_status text, p_note text default null)
returns int language plpgsql security definer set search_path = public, private as $$
declare v_id bigint; l public.listings; n int := 0; v_new text; v_paid boolean;
begin
  perform private.require_admin();
  if p_status not in ('live','changes','rejected','removed') then
    raise exception 'Unknown status.' using errcode = 'P0001';
  end if;
  if p_status in ('changes','rejected','removed') and length(trim(coalesce(p_note,''))) < 3 then
    raise exception 'Please add a note for the student.' using errcode = 'P0001';
  end if;
  foreach v_id in array p_ids loop
    select * into l from public.listings where id = v_id for update;
    if l.id is null or l.status = p_status or l.status = 'done' then continue; end if;
    v_paid := l.type in ('sell','exchange');
    v_new := p_status;
    if p_status = 'live' and v_paid and (l.paid_until is null or l.paid_until <= now()) then
      v_new := 'payment';
      if l.status = 'payment' then continue; end if;
    end if;
    update public.listings
       set status = v_new,
           admin_note = case when p_status = 'live' then null else left(p_note, 500) end,
           approved_at = case when p_status = 'live' then now() else approved_at end,
           expires_at = case when v_new = 'live' and v_paid then l.paid_until
                             when v_new = 'live' then now() + interval '60 days'
                             else expires_at end,
           reserved = case when v_new = 'live' then reserved else false end
     where id = v_id;
    if v_new <> 'live' then
      update public.requests set status = 'cancelled', status_note = 'The listing was taken down.'
       where listing_id = v_id and status in ('pending','accepted');
    end if;
    if v_new = 'payment' then
      perform private.notify(l.seller_id, 'listing_payment', 'Approved — pay to publish: "' || l.title || '"',
        'Your listing passed the team check. Pay to put it online for 7 or 14 days.', '#pay-' || v_id, true);
      perform private.log_admin('listing_payment_requested', 'listing', v_id::text, l.title);
    else
      perform private.notify(l.seller_id,
        case v_new when 'live' then 'listing_approved' when 'changes' then 'listing_changes'
                   when 'rejected' then 'listing_rejected' else 'listing_removed' end,
        case v_new when 'live' then 'Your listing is live: "' || l.title || '"'
                   when 'changes' then 'Changes needed: "' || l.title || '"'
                   when 'rejected' then 'Listing not approved: "' || l.title || '"'
                   else 'Listing removed: "' || l.title || '"' end,
        coalesce(p_note, 'Students can now see it and send requests.'),
        case when v_new = 'live' then '#item-' || v_id else '#account/listings' end,
        v_new in ('live','changes','rejected'));
      if v_new = 'live' then perform private.match_saved_searches(v_id); end if;
      perform private.log_admin('listing_' || v_new, 'listing', v_id::text, l.title || coalesce(' — ' || p_note, ''));
    end if;
    n := n + 1;
  end loop;
  return n;
end $$;

-- 6. paid listings are extended by paying again, not by the free 60-day renewal
create or replace function public.renew_listing(p_listing bigint)
returns void language plpgsql security definer set search_path = public as $$
declare l public.listings;
begin
  select * into l from public.listings where id = p_listing and seller_id = auth.uid();
  if l.id is not null and l.type in ('sell','exchange') then
    raise exception 'Sell and Exchange listings are extended by paying for 7 or 14 more days.' using errcode = 'P0001';
  end if;
  update public.listings set expires_at = now() + interval '60 days'
   where id = p_listing and seller_id = auth.uid() and status = 'live';
  if not found then
    raise exception 'Only your live listings can be renewed.' using errcode = 'P0001';
  end if;
end $$;

-- 7. student: send proof of payment
create or replace function public.submit_payment(p_listing bigint, p_days int, p_proof text, p_txn text default null)
returns bigint language plpgsql security definer set search_path = public, private as $$
declare l public.listings; v_price int; v_id bigint; a record;
begin
  if auth.uid() is null then raise exception 'Please sign in.' using errcode = 'P0001'; end if;
  if not private.is_approved(auth.uid()) then
    raise exception 'Your account must be approved first.' using errcode = 'P0001';
  end if;
  select * into l from public.listings where id = p_listing and seller_id = auth.uid() for update;
  if l.id is null then raise exception 'Listing not found.' using errcode = 'P0001'; end if;
  if l.type not in ('sell','exchange') then raise exception 'This listing is free.' using errcode = 'P0001'; end if;
  if l.status not in ('payment','live') then
    raise exception 'You can pay once the team has approved the listing.' using errcode = 'P0001';
  end if;
  v_price := private.plan_price(p_days);
  if v_price is null then raise exception 'Choose 7 or 14 days.' using errcode = 'P0001'; end if;
  if p_proof is null or p_proof not like auth.uid()::text || '/%' then
    raise exception 'Please upload a screenshot of your payment.' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.payments where listing_id = p_listing and status = 'submitted') then
    raise exception 'You already sent a payment for this listing. The team will check it soon.' using errcode = 'P0001';
  end if;
  insert into public.payments (listing_id, user_id, days, amount, proof_path, txn_id)
  values (p_listing, auth.uid(), p_days, v_price, p_proof, nullif(left(trim(coalesce(p_txn,'')), 64), ''))
  returning id into v_id;
  for a in select id from public.profiles where is_admin loop
    perform private.notify(a.id, 'payment_submitted', 'Payment to check: Rs ' || v_price || ' for "' || l.title || '"',
      p_days || ' days', '#team/payments', false);
  end loop;
  return v_id;
end $$;

-- 8. team: confirm / reject / refund
create or replace function public.admin_decide_payment(p_payment bigint, p_action text, p_note text default null)
returns void language plpgsql security definer set search_path = public, private as $$
declare p public.payments; l public.listings; v_until timestamptz;
begin
  perform private.require_admin();
  select * into p from public.payments where id = p_payment for update;
  if p.id is null then raise exception 'Payment not found.' using errcode = 'P0001'; end if;
  select * into l from public.listings where id = p.listing_id for update;

  if p_action = 'confirm' then
    if p.status <> 'submitted' then raise exception 'This payment was already handled.' using errcode = 'P0001'; end if;
    if l.status not in ('payment','live') then
      raise exception 'The listing is no longer waiting for payment (it is %).', l.status using errcode = 'P0001';
    end if;
    v_until := greatest(now(), coalesce(l.paid_until, now())) + make_interval(days => p.days);
    update public.payments set status = 'confirmed', decided_at = now(), decided_by = auth.uid(), admin_note = p_note
     where id = p.id;
    update public.listings set status = 'live', paid_until = v_until, expires_at = v_until,
           approved_at = coalesce(approved_at, now()), admin_note = null
     where id = l.id;
    perform private.notify(l.seller_id, 'payment_confirmed', 'Payment confirmed — your listing is live: "' || l.title || '"',
      'It shows until ' || to_char(v_until at time zone 'Asia/Karachi', 'DD Mon, HH24:MI') || '.', '#item-' || l.id, true);
    if l.status = 'payment' then perform private.match_saved_searches(l.id); end if;
    perform private.log_admin('payment_confirmed', 'payment', p.id::text, 'Rs ' || p.amount || ' · ' || p.days || ' days · ' || l.title);

  elsif p_action = 'reject' then
    if p.status <> 'submitted' then raise exception 'This payment was already handled.' using errcode = 'P0001'; end if;
    if length(trim(coalesce(p_note,''))) < 3 then raise exception 'Please add a note for the student.' using errcode = 'P0001'; end if;
    update public.payments set status = 'rejected', decided_at = now(), decided_by = auth.uid(), admin_note = left(p_note, 500)
     where id = p.id;
    perform private.notify(l.seller_id, 'payment_rejected', 'Payment not confirmed: "' || l.title || '"',
      p_note, '#pay-' || l.id, true);
    perform private.log_admin('payment_rejected', 'payment', p.id::text, l.title || ' — ' || p_note);

  elsif p_action = 'refund' then
    if p.status <> 'confirmed' then raise exception 'Only confirmed payments can be refunded.' using errcode = 'P0001'; end if;
    if length(trim(coalesce(p_note,''))) < 3 then raise exception 'Please add a note (e.g. why and how it was refunded).' using errcode = 'P0001'; end if;
    update public.payments set status = 'refunded', decided_at = now(), decided_by = auth.uid(), admin_note = left(p_note, 500)
     where id = p.id;
    -- take away the paid time; a live listing without paid time comes down
    update public.listings set paid_until = null,
           status = case when status = 'live' then 'removed' else status end,
           admin_note = case when status = 'live' then left('Payment refunded: ' || p_note, 500) else admin_note end,
           reserved = false
     where id = l.id;
    if l.status = 'live' then
      update public.requests set status = 'cancelled', status_note = 'The listing was taken down.'
       where listing_id = l.id and status in ('pending','accepted');
    end if;
    perform private.notify(l.seller_id, 'payment_refunded', 'Payment refunded: "' || l.title || '"',
      p_note, '#account/listings', true);
    perform private.log_admin('payment_refunded', 'payment', p.id::text, 'Rs ' || p.amount || ' · ' || l.title || ' — ' || p_note);
  else
    raise exception 'Unknown action.' using errcode = 'P0001';
  end if;
end $$;

-- 9. team overview gets a payments count; team can edit prices and the account
create or replace function public.admin_overview()
returns jsonb language plpgsql stable security definer set search_path = public, private as $$
begin
  perform private.require_admin();
  return jsonb_build_object(
    'pending_students', (select count(*) from public.profiles where status = 'pending'),
    'pending_listings', (select count(*) from public.listings where status = 'pending'),
    'pending_payments', (select count(*) from public.payments where status = 'submitted'),
    'inspections',      (select count(*) from public.listings where inspection_requested and inspected_at is null
                                                               and status in ('pending','live')),
    'open_requests',    (select count(*) from public.requests where status in ('pending','accepted')),
    'open_reports',     (select count(*) from public.reports where status = 'open'),
    'students',         (select count(*) from public.profiles where status = 'approved'),
    'live_listings',    (select count(*) from public.listings where status = 'live' and expires_at > now()));
end $$;

create or replace function public.admin_set_setting(p_key text, p_value jsonb)
returns void language plpgsql security definer set search_path = public, private as $$
begin
  perform private.require_admin();
  if p_key not in ('manual_approval','moving_out_mode','moving_out_message','listing_plans','payment_account') then
    raise exception 'Unknown setting.' using errcode = 'P0001';
  end if;
  insert into public.settings (key, value, updated_at) values (p_key, p_value, now())
  on conflict (key) do update set value = excluded.value, updated_at = now();
  perform private.log_admin('setting_changed', 'setting', p_key, p_value::text);
end $$;

revoke execute on function public.submit_payment(bigint, int, text, text) from anon;
revoke execute on function public.admin_decide_payment(bigint, text, text) from anon;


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

-- Hardening: pin search_path on helper functions (Supabase security advisor)
alter function private.email_domain(text)       set search_path = public, private, pg_temp;
alter function private.guard_listing()          set search_path = public, private, pg_temp;
alter function private.guard_private_profile()  set search_path = public, private, pg_temp;
alter function private.guard_report()           set search_path = public, private, pg_temp;
alter function private.guard_request()          set search_path = public, private, pg_temp;
alter function private.guard_saved_search()     set search_path = public, private, pg_temp;
alter function private.guard_wanted()           set search_path = public, private, pg_temp;
alter function private.is_backend()             set search_path = public, private, pg_temp;

-- =====================================================================
--  MAKE YOURSELF AN ADMIN (run after you have signed up on the website):
--
--  update public.profiles set is_admin = true, status = 'approved'
--   where id = (select id from auth.users where email = 'your.name@seecs.edu.pk');
-- =====================================================================

-- =====================================================================
--  RESET (only if you want to wipe everything and run this file again)
--
--  drop schema private cascade;
--  drop table if exists public.admin_log, public.notifications, public.saved_searches,
--    public.wanted_replies, public.wanted_posts, public.reports, public.ratings, public.messages,
--    public.requests, public.blocks, public.saved_items, public.inspections, public.listings,
--    public.private_profiles, public.profiles, public.email_domains, public.settings cascade;
--  drop function if exists public.check_email, public.search_listings, public.price_suggestion,
--    public.public_stats, public.get_contact, public.respond_request, public.withdraw_request,
--    public.complete_request, public.rate_seller, public.renew_listing, public.mark_messages_read,
--    public.mark_notifications_read, public.reply_wanted, public.delete_my_account,
--    public.admin_overview, public.admin_stats, public.admin_set_student_status, public.admin_set_school,
--    public.admin_set_listing_status, public.admin_save_inspection, public.admin_cancel_request,
--    public.admin_add_domain, public.admin_remove_domain, public.admin_set_setting,
--    public.admin_resolve_report, public.admin_remove_wanted;
--  drop policy if exists "listing photos are public" on storage.objects;
--  drop policy if exists "upload to own folder" on storage.objects;
--  drop policy if exists "update own photos" on storage.objects;
--  drop policy if exists "delete own photos" on storage.objects;
--  delete from auth.users;   -- also removes every account!
-- =====================================================================
