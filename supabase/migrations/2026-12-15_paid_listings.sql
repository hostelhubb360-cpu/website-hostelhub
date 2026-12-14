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
