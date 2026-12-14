-- Security tests for schema.sql. Each block prints "ok: ..." or stops with an error.
\set QUIET on
set client_min_messages = notice;

create schema test;
create function test.uid(p_email text) returns uuid language sql stable security definer as $$
  select id from auth.users where email = p_email $$;
create function test.as_user(p_email text) returns void language sql security definer as $$
  select set_config('request.jwt.claim.sub', coalesce(test.uid(p_email)::text, ''), false) $$;
create function test.lid(p_title text) returns bigint language sql stable security definer as $$
  select id from public.listings where title ilike p_title || '%' order by id limit 1 $$;
grant usage on schema test to anon, authenticated;
grant execute on all functions in schema test to anon, authenticated;

-- ---------- sign-up rules (run as the auth service would) ----------
do $$ begin
  insert into auth.users (email, raw_user_meta_data) values ('evil@gmail.com',
    '{"full_name":"Evil","reg_no":"123","phone":"03001234567","living":"campus","area":"NUST campus","agreed_terms":true}');
  raise exception 'TEST FAIL: gmail accepted';
exception when others then
  if sqlerrm like 'TEST FAIL%' then raise; end if; raise notice 'ok: gmail refused (%)', sqlerrm;
end $$;

do $$ begin
  insert into auth.users (email, raw_user_meta_data) values ('x@fakenust.edu.pk',
    '{"full_name":"Fake","reg_no":"123","phone":"03001234567","living":"campus","area":"NUST campus","agreed_terms":true}');
  raise exception 'TEST FAIL: fakenust accepted';
exception when others then
  if sqlerrm like 'TEST FAIL%' then raise; end if; raise notice 'ok: lookalike domain refused';
end $$;

do $$ begin
  insert into auth.users (email, raw_user_meta_data) values ('noterms@seecs.edu.pk',
    '{"full_name":"No Terms","reg_no":"123","phone":"03001234567","living":"campus","area":"NUST campus"}');
  raise exception 'TEST FAIL: no terms accepted';
exception when others then
  if sqlerrm like 'TEST FAIL%' then raise; end if; raise notice 'ok: terms required';
end $$;

do $$ begin
  insert into auth.users (email, raw_user_meta_data) values ('noschool@nust.edu.pk',
    '{"full_name":"No School","reg_no":"123","phone":"03001234567","living":"campus","area":"NUST campus","agreed_terms":true}');
  raise exception 'TEST FAIL: generic domain without school accepted';
exception when others then
  if sqlerrm like 'TEST FAIL%' then raise; end if; raise notice 'ok: school required for generic nust.edu.pk';
end $$;

insert into auth.users (email, raw_user_meta_data) values
 ('alice@seecs.edu.pk', '{"full_name":"Alice Khan","reg_no":"SEECS-001","phone":"0300 123 4567","living":"campus","area":"NUST campus","hostel":"Rumi","agreed_terms":true}'),
 ('bob@smme.nust.edu.pk', '{"full_name":"Bob Ali","reg_no":"SMME-002","phone":"03011112222","living":"off_campus","area":"H-13","hostel":"Hope Hostel","agreed_terms":true}'),
 ('carol@nust.edu.pk', '{"full_name":"Carol Shah","school":"NBS","reg_no":"NBS-003","phone":"03022223333","living":"campus","area":"NUST campus","agreed_terms":true}'),
 ('dave@student.nust.edu.pk', '{"full_name":"Dave Raza","school":"SNS","reg_no":"SNS-004","phone":"03033334444","living":"campus","area":"NUST campus","agreed_terms":true}'),
 ('admin@seecs.nust.edu.pk', '{"full_name":"Team Admin","reg_no":"ADM-1","phone":"03044445555","living":"campus","area":"NUST campus","agreed_terms":true}');

do $$ declare r record; begin
  select school, school_self_selected, status into r from public.profiles p join auth.users u using (id) where u.email = 'carol@nust.edu.pk';
  if r.school <> 'NBS' or not r.school_self_selected or r.status <> 'unconfirmed' then raise exception 'TEST FAIL carol %', r; end if;
  select school, school_self_selected into r from public.profiles p join auth.users u using (id) where u.email = 'bob@smme.nust.edu.pk';
  if r.school <> 'SMME' or r.school_self_selected then raise exception 'TEST FAIL bob %', r; end if;
  if (select phone from public.private_profiles p join auth.users u using (id) where u.email='alice@seecs.edu.pk') <> '03001234567' then
    raise exception 'TEST FAIL phone not normalised'; end if;
  raise notice 'ok: schools mapped / self-selected, status unconfirmed, phone normalised';
end $$;

-- confirm codes: alice, bob, carol, admin confirm; dave does not
update auth.users set email_confirmed_at = now() where email in ('alice@seecs.edu.pk','bob@smme.nust.edu.pk','admin@seecs.nust.edu.pk');
do $$ begin
  if (select count(*) from public.profiles where status = 'approved') <> 3 then raise exception 'TEST FAIL auto approve'; end if;
  if not exists (select 1 from public.notifications where kind = 'welcome') then raise exception 'TEST FAIL welcome'; end if;
  raise notice 'ok: confirmed students auto-approved';
end $$;

-- manual approval switch
update public.settings set value = 'true' where key = 'manual_approval';
update auth.users set email_confirmed_at = now() where email = 'carol@nust.edu.pk';
do $$ begin
  if (select status from public.profiles p join auth.users u using (id) where u.email='carol@nust.edu.pk') <> 'pending' then
    raise exception 'TEST FAIL manual approval'; end if;
  raise notice 'ok: manual approval keeps confirmed student pending';
end $$;
update public.settings set value = 'false' where key = 'manual_approval';

-- make admin (the one SQL line from the README)
update public.profiles set is_admin = true, status = 'approved'
 where id = test.uid('admin@seecs.nust.edu.pk');

-- ---------- as alice ----------
set role authenticated;
select test.as_user('alice@seecs.edu.pk');

do $$ begin
  update public.profiles set is_admin = true where id = auth.uid();
  if exists (select 1 from public.profiles where id = auth.uid() and is_admin) then raise exception 'TEST FAIL self admin'; end if;
  raise notice 'ok: cannot make self admin';
exception when insufficient_privilege then raise notice 'ok: cannot make self admin (no privilege)';
end $$;

do $$ begin
  update public.private_profiles set reg_no = 'X' where id = auth.uid();
  raise exception 'TEST FAIL reg no change';
exception when others then if sqlerrm like 'TEST FAIL%' then raise; end if; raise notice 'ok: reg no locked';
end $$;

update public.private_profiles set phone = '0333-999-8888', living = 'off_campus', area = 'G-11', hostel = 'Star Hostel' where id = auth.uid();
do $$ begin
  if (select phone from public.private_profiles where id = auth.uid()) <> '03339998888' then raise exception 'TEST FAIL phone edit'; end if;
  raise notice 'ok: own phone/area editable';
end $$;

do $$ begin
  if (select count(*) from public.private_profiles) <> 1 then raise exception 'TEST FAIL sees others private'; end if;
  if exists (select 1 from public.profiles where status <> 'approved' and id <> auth.uid()) then raise exception 'TEST FAIL sees unapproved'; end if;
  raise notice 'ok: only own private profile visible';
end $$;

insert into public.listings (seller_id, type, title, description, category, condition, price, area, pickup_point, photos, status, score)
values (auth.uid(), 'sell', 'Room air cooler 40L', 'Works well', 'cooling', 'good', 9500, 'NUST campus', 'C1', array[auth.uid()::text || '/a.jpg'], 'live', 9.9);
do $$ declare l record; begin
  select * into l from public.listings where seller_id = auth.uid();
  if l.status <> 'pending' or l.score is not null then raise exception 'TEST FAIL listing forced fields %', l.status; end if;
  raise notice 'ok: new listing forced to pending, score stripped';
end $$;

do $$ begin
  insert into public.listings (seller_id, type, title, category, condition, price, area, pickup_point, photos)
  values (auth.uid(), 'sell', 'Stolen photo', 'other', 'good', 10, 'x', 'C1', array['someone-else/a.jpg']);
  raise exception 'TEST FAIL foreign photo';
exception when others then if sqlerrm like 'TEST FAIL%' then raise; end if; raise notice 'ok: foreign photo path refused';
end $$;

do $$ begin
  update public.listings set status = 'live' where seller_id = auth.uid();
  raise exception 'TEST FAIL self approve';
exception when others then if sqlerrm like 'TEST FAIL%' then raise; end if; raise notice 'ok: cannot self-approve listing';
end $$;

insert into public.listings (seller_id, type, title, category, condition, area, pickup_point, exchange_for)
values (auth.uid(), 'exchange', 'Casio fx-991ES', 'study', 'like_new', 'NUST campus', 'Library', 'A scientific calculator or textbooks');
insert into public.listings (seller_id, type, title, category, condition, area, pickup_point, is_bundle, bundle_items)
values (auth.uid(), 'donate', 'Move-out box', 'kitchen', 'good', 'NUST campus', 'C2', true, array['Plates','Mugs','Bucket']);
insert into public.saved_searches (user_id, name, category) values (auth.uid(), 'Books', 'books');

-- ---------- as dave (unconfirmed) and carol (pending) ----------
select test.as_user('carol@nust.edu.pk');
do $$ begin
  insert into public.listings (seller_id, type, title, category, condition, price, area, pickup_point)
  values (auth.uid(), 'sell', 'Kettle', 'kitchen', 'good', 1000, 'NUST campus', 'C1');
  raise exception 'TEST FAIL pending listed';
exception when others then if sqlerrm like 'TEST FAIL%' then raise; end if; raise notice 'ok: pending student cannot list (%)', sqlerrm;
end $$;
insert into public.saved_items (user_id, listing_id) values (auth.uid(), test.lid('Room air'));
do $$ begin
  insert into public.requests (listing_id, buyer_id, kind, offer_price) values (test.lid('Room air'), auth.uid(), 'offer', 9000);
  raise exception 'TEST FAIL pending requested';
exception when others then if sqlerrm like 'TEST FAIL%' then raise; end if; raise notice 'ok: pending student can save but not request';
end $$;

-- ---------- bob cannot see pending listing; cannot use admin functions ----------
select test.as_user('bob@smme.nust.edu.pk');
do $$ begin
  if exists (select 1 from public.listings) then raise exception 'TEST FAIL bob sees pending listings'; end if;
  raise notice 'ok: pending listings hidden from others';
end $$;
do $$ begin
  perform public.admin_set_listing_status(array[test.lid('Room air')], 'live', null);
  raise exception 'TEST FAIL non-admin approved';
exception when others then if sqlerrm like 'TEST FAIL%' then raise; end if; raise notice 'ok: admin function refused for student';
end $$;
do $$ begin
  if exists (select 1 from public.admin_log) then raise exception 'TEST FAIL log visible'; end if;
  raise notice 'ok: admin log hidden';
end $$;

-- ---------- admin ----------
select test.as_user('admin@seecs.nust.edu.pk');
do $$ begin
  if (select count(*) from public.private_profiles) < 5 then raise exception 'TEST FAIL admin private'; end if;
  if (public.admin_overview()->>'pending_listings')::int <> 3 then raise exception 'TEST FAIL overview %', public.admin_overview(); end if;
  raise notice 'ok: admin sees everything: %', public.admin_overview();
end $$;
select public.admin_set_listing_status(array[test.lid('Room air'), test.lid('Casio'), test.lid('Move-out')], 'live', null);
select public.admin_save_inspection(test.lid('Room air'), 9, 8, 9, 7, 10, true, 'Cleaned');
do $$ begin
  if (select score from public.listings where id = test.lid('Room air')) <> 8.7 then raise exception 'TEST FAIL score %', (select score from public.listings where id=test.lid('Room air')); end if;
  raise notice 'ok: inspection score 8.7 (9*.3+8*.25+9*.25+7*.1+10*.1)';
end $$;

-- ---------- paid listings: Sell/Exchange wait for payment, Donate goes live ----------
do $$ begin
  if (select status from public.listings where id = test.lid('Room air')) <> 'payment' then raise exception 'TEST FAIL sell not in payment'; end if;
  if (select status from public.listings where id = test.lid('Casio')) <> 'payment' then raise exception 'TEST FAIL exchange not in payment'; end if;
  if (select status from public.listings where id = test.lid('Move-out')) <> 'live' then raise exception 'TEST FAIL donate not live'; end if;
  raise notice 'ok: approved Sell/Exchange wait for payment, Donate is live';
end $$;
select test.as_user('bob@smme.nust.edu.pk');
do $$ begin
  if exists (select 1 from public.listings where id = test.lid('Room air')) then raise exception 'TEST FAIL bob sees unpaid listing'; end if;
  raise notice 'ok: unpaid listing hidden from others';
end $$;
do $$ begin
  perform public.submit_payment(test.lid('Room air'), 7, test.uid('bob@smme.nust.edu.pk')::text || '/p.jpg', null);
  raise exception 'TEST FAIL bob paid for alice';
exception when others then if sqlerrm like 'TEST FAIL%' then raise; end if; raise notice 'ok: cannot pay for someone else''s listing';
end $$;
select test.as_user('alice@seecs.edu.pk');
do $$ begin
  update public.listings set paid_until = now() + interval '1 year' where id = test.lid('Room air');
  raise exception 'TEST FAIL owner set paid_until';
exception when others then if sqlerrm like 'TEST FAIL%' then raise; end if; raise notice 'ok: owner cannot give themselves paid time';
end $$;
do $$ begin
  update public.listings set status = 'live' where id = test.lid('Room air');
  raise exception 'TEST FAIL owner set live';
exception when others then if sqlerrm like 'TEST FAIL%' then raise; end if; raise notice 'ok: owner cannot skip payment';
end $$;
do $$ begin
  perform public.submit_payment(test.lid('Move-out'), 7, auth.uid()::text || '/p.jpg', null);
  raise exception 'TEST FAIL paid for donation';
exception when others then if sqlerrm like 'TEST FAIL%' then raise; end if; raise notice 'ok: free listings take no payment';
end $$;
do $$ begin
  perform public.submit_payment(test.lid('Room air'), 30, auth.uid()::text || '/p.jpg', null);
  raise exception 'TEST FAIL 30 days accepted';
exception when others then if sqlerrm like 'TEST FAIL%' then raise; end if; raise notice 'ok: only 7 or 14 days';
end $$;
do $$ begin
  perform public.submit_payment(test.lid('Room air'), 7, test.uid('bob@smme.nust.edu.pk')::text || '/p.jpg', null);
  raise exception 'TEST FAIL foreign proof path';
exception when others then if sqlerrm like 'TEST FAIL%' then raise; end if; raise notice 'ok: screenshot must be in own folder';
end $$;
do $$ begin
  insert into public.payments (listing_id, user_id, days, amount, proof_path, status)
  values (test.lid('Room air'), auth.uid(), 14, 1, auth.uid()::text || '/p.jpg', 'confirmed');
  raise exception 'TEST FAIL direct insert';
exception when others then if sqlerrm like 'TEST FAIL%' then raise; end if; raise notice 'ok: payments only through submit_payment';
end $$;
select public.submit_payment(test.lid('Room air'), 7, auth.uid()::text || '/p1.jpg', 'TX123');
select public.submit_payment(test.lid('Casio'), 14, auth.uid()::text || '/p2.jpg', null);
do $$ begin
  if (select amount from public.payments where listing_id = test.lid('Room air')) <> 150 then raise exception 'TEST FAIL price 7'; end if;
  if (select amount from public.payments where listing_id = test.lid('Casio')) <> 250 then raise exception 'TEST FAIL price 14'; end if;
  raise notice 'ok: prices set by the server (150 / 250)';
end $$;
do $$ begin
  perform public.submit_payment(test.lid('Room air'), 7, auth.uid()::text || '/p3.jpg', null);
  raise exception 'TEST FAIL double payment';
exception when others then if sqlerrm like 'TEST FAIL%' then raise; end if; raise notice 'ok: one open payment per listing';
end $$;
do $$ begin
  perform public.admin_decide_payment((select id from public.payments where listing_id = test.lid('Room air')), 'confirm', null);
  raise exception 'TEST FAIL student confirmed';
exception when others then if sqlerrm like 'TEST FAIL%' then raise; end if; raise notice 'ok: students cannot confirm payments';
end $$;
select test.as_user('bob@smme.nust.edu.pk');
do $$ begin
  if exists (select 1 from public.payments) then raise exception 'TEST FAIL bob sees payments'; end if;
  raise notice 'ok: other students cannot see payments';
end $$;
select test.as_user('admin@seecs.nust.edu.pk');
do $$ begin
  if (public.admin_overview()->>'pending_payments')::int <> 2 then raise exception 'TEST FAIL overview payments'; end if;
  perform public.admin_decide_payment((select id from public.payments where listing_id = test.lid('Casio')), 'reject', '');
  raise exception 'TEST FAIL reject without note';
exception when others then if sqlerrm like 'TEST FAIL%' then raise; end if; raise notice 'ok: rejecting a payment needs a note';
end $$;
select public.admin_decide_payment((select id from public.payments where listing_id = test.lid('Room air')), 'confirm', null);
do $$ declare l public.listings; begin
  select * into l from public.listings where id = test.lid('Room air');
  if l.status <> 'live' then raise exception 'TEST FAIL not live after confirm'; end if;
  if abs(extract(epoch from (l.expires_at - (now() + interval '7 days')))) > 60 then raise exception 'TEST FAIL 7 days %', l.expires_at; end if;
  raise notice 'ok: confirmed payment puts it live for exactly 7 days';
end $$;
select public.admin_decide_payment((select id from public.payments where listing_id = test.lid('Casio')), 'reject', 'Screenshot is blurry');
do $$ begin
  if (select status from public.listings where id = test.lid('Casio')) <> 'payment' then raise exception 'TEST FAIL casio status'; end if;
  raise notice 'ok: rejected payment keeps the listing waiting for payment';
end $$;
select test.as_user('alice@seecs.edu.pk');
select public.submit_payment(test.lid('Casio'), 14, auth.uid()::text || '/p4.jpg', null);
do $$ begin
  perform public.renew_listing(test.lid('Room air'));
  raise exception 'TEST FAIL free renew of paid listing';
exception when others then if sqlerrm like 'TEST FAIL%' then raise; end if; raise notice 'ok: paid listings cannot use the free renewal';
end $$;
select test.as_user('admin@seecs.nust.edu.pk');
select public.admin_decide_payment((select id from public.payments where listing_id = test.lid('Casio') and status = 'submitted'), 'confirm', null);
do $$ begin
  if abs(extract(epoch from ((select expires_at from public.listings where id = test.lid('Casio')) - (now() + interval '14 days')))) > 60 then raise exception 'TEST FAIL 14 days'; end if;
  perform public.admin_decide_payment((select id from public.payments where listing_id = test.lid('Casio') and status = 'confirmed'), 'confirm', null);
  raise exception 'TEST FAIL confirmed twice';
exception when others then if sqlerrm like 'TEST FAIL%' then raise; end if; raise notice 'ok: 14 days, and a payment is confirmed only once';
end $$;

select public.admin_set_student_status(array[test.uid('carol@nust.edu.pk')], 'approved', null);
do $$ begin
  perform public.admin_set_student_status(array[test.uid('dave@student.nust.edu.pk')], 'approved', null);
  raise exception 'TEST FAIL approved unconfirmed';
exception when others then if sqlerrm like 'TEST FAIL%' then raise; end if; raise notice 'ok: cannot approve code-not-entered';
end $$;
do $$ begin
  perform public.admin_set_student_status(array[test.uid('dave@student.nust.edu.pk')], 'rejected', '');
  raise exception 'TEST FAIL reject without reason';
exception when others then if sqlerrm like 'TEST FAIL%' then raise; end if; raise notice 'ok: reject needs a reason';
end $$;

-- ---------- bob requests alice's cooler ----------
select test.as_user('bob@smme.nust.edu.pk');
do $$ begin
  if (select count(*) from public.search_listings()) <> 3 then raise exception 'TEST FAIL search count'; end if;
  if (select count(*) from public.search_listings(p_verified_only => true)) <> 1 then raise exception 'TEST FAIL verified filter'; end if;
  if (select count(*) from public.search_listings(p_q => 'casio')) <> 1 then raise exception 'TEST FAIL q'; end if;
  if (select count(*) from public.search_listings(p_q => 'bucket')) <> 1 then raise exception 'TEST FAIL bundle search'; end if;
  if (select count(*) from public.search_listings(p_max_price => 5000, p_type => 'sell')) <> 0 then raise exception 'TEST FAIL max price'; end if;
  raise notice 'ok: search / filters';
end $$;
do $$ begin
  insert into public.requests (listing_id, buyer_id, kind) values (test.lid('Casio'), auth.uid(), 'exchange');
  raise exception 'TEST FAIL empty exchange';
exception when others then if sqlerrm like 'TEST FAIL%' then raise; end if; raise notice 'ok: exchange needs an offer';
end $$;
insert into public.requests (listing_id, buyer_id, kind, offer_price, note) values (test.lid('Room air'), auth.uid(), 'offer', 9000, 'Can pick up today');
do $$ begin
  insert into public.requests (listing_id, buyer_id, kind, offer_price) values (test.lid('Room air'), auth.uid(), 'offer', 9100);
  raise exception 'TEST FAIL duplicate request';
exception when others then if sqlerrm like 'TEST FAIL%' then raise; end if; raise notice 'ok: one open request per item';
end $$;
do $$ begin
  perform public.get_contact((select id from public.requests limit 1));
  raise exception 'TEST FAIL contact before accept';
exception when others then if sqlerrm like 'TEST FAIL%' then raise; end if; raise notice 'ok: no phone before accept';
end $$;
do $$ begin
  insert into public.messages (request_id, sender_id, body) values ((select id from public.requests limit 1), auth.uid(), 'hi');
  raise exception 'TEST FAIL chat before accept';
exception when others then if sqlerrm like 'TEST FAIL%' then raise; end if; raise notice 'ok: no chat before accept';
end $$;
do $$ begin
  perform public.respond_request((select id from public.requests limit 1), true);
  raise exception 'TEST FAIL buyer accepted own';
exception when others then if sqlerrm like 'TEST FAIL%' then raise; end if; raise notice 'ok: buyer cannot accept';
end $$;

-- carol (now approved) also requests
select test.as_user('carol@nust.edu.pk');
insert into public.requests (listing_id, buyer_id, kind, offer_price) values (test.lid('Room air'), auth.uid(), 'offer', 9500);

-- ---------- alice accepts bob ----------
select test.as_user('alice@seecs.edu.pk');
select public.respond_request((select id from public.requests where buyer_id = test.uid('bob@smme.nust.edu.pk')), true);
do $$ declare c jsonb; begin
  c := public.get_contact((select id from public.requests where status = 'accepted'));
  if c->>'phone' <> '03011112222' then raise exception 'TEST FAIL contact %', c; end if;
  if (select reserved from public.listings where id = test.lid('Room air')) is not true then raise exception 'TEST FAIL reserved'; end if;
  raise notice 'ok: seller sees buyer phone after accept; listing reserved';
end $$;
insert into public.messages (request_id, sender_id, body) select id, auth.uid(), 'See you at C1 at 5?' from public.requests where status = 'accepted';

select test.as_user('carol@nust.edu.pk');
do $$ begin
  perform public.get_contact((select min(id) from public.requests));
  raise exception 'TEST FAIL carol got contact';
exception when others then if sqlerrm like 'TEST FAIL%' then raise; end if; raise notice 'ok: third student cannot get contact';
end $$;
do $$ begin
  if exists (select 1 from public.messages) then raise exception 'TEST FAIL carol reads chat'; end if;
  raise notice 'ok: third student cannot read chat';
end $$;

select test.as_user('bob@smme.nust.edu.pk');
do $$ begin
  if (select count(*) from public.messages) <> 1 then raise exception 'TEST FAIL bob chat'; end if;
  if (public.get_contact((select id from public.requests where status='accepted'))->>'phone') <> '03339998888' then raise exception 'TEST FAIL bob contact'; end if;
  raise notice 'ok: buyer reads chat and seller phone';
end $$;
do $$ begin
  perform public.complete_request((select id from public.requests where status='accepted'));
  raise exception 'TEST FAIL buyer completed';
exception when others then if sqlerrm like 'TEST FAIL%' then raise; end if; raise notice 'ok: only seller completes';
end $$;

select test.as_user('alice@seecs.edu.pk');
select public.complete_request((select id from public.requests where status='accepted'));
do $$ begin
  if (select status from public.listings where id = test.lid('Room air')) <> 'done' then raise exception 'TEST FAIL done'; end if;
  if (select status from public.requests where buyer_id = test.uid('carol@nust.edu.pk')) <> 'declined' then
    raise exception 'TEST FAIL others declined'; end if;
  raise notice 'ok: deal complete closes listing, declines others';
end $$;

select test.as_user('bob@smme.nust.edu.pk');
select public.rate_seller((select id from public.requests where status='completed'), 5, 'Great');
do $$ begin
  perform public.rate_seller((select id from public.requests where status='completed'), 1, 'again');
  raise exception 'TEST FAIL rated twice';
exception when others then if sqlerrm like 'TEST FAIL%' then raise; end if; raise notice 'ok: rate once only';
end $$;
-- bob blocks alice; alice can't request bob's stuff and vice versa
insert into public.blocks (blocker_id, blocked_id) values (auth.uid(), test.uid('alice@seecs.edu.pk'));
insert into public.listings (seller_id, type, title, category, condition, price, area, pickup_point)
values (auth.uid(), 'sell', 'Engineering textbooks', 'books', 'good', 1500, 'H-13', 'Gate 2');
insert into public.reports (reporter_id, listing_id, reason, details) values (auth.uid(), test.lid('Casio'), 'wrong_info', 'Photo is wrong');
do $$ begin
  insert into public.reports (reporter_id, reported_user_id, reason, status) values (auth.uid(), auth.uid(), 'spam', 'resolved');
  raise exception 'TEST FAIL self report';
exception when others then if sqlerrm like 'TEST FAIL%' then raise; end if; raise notice 'ok: cannot report self';
end $$;

select test.as_user('admin@seecs.nust.edu.pk');
select public.admin_set_listing_status(array[test.lid('Engineering')], 'live', null);
do $$ begin
  if not exists (select 1 from public.notifications n
                 where n.user_id = test.uid('alice@seecs.edu.pk') and n.kind = 'saved_search') then
    raise notice 'note: alice blocked by bob so no saved-search alert (expected)';
  end if;
  if (select count(*) from public.reports where status='open') <> 1 then raise exception 'TEST FAIL report'; end if;
  if (select (public.admin_stats()->>'sold')::int) <> 1 then raise exception 'TEST FAIL stats'; end if;
  if (select count(*) from public.admin_log) < 5 then raise exception 'TEST FAIL log'; end if;
  raise notice 'ok: reports, stats %, log entries %', public.admin_stats()->'top_categories', (select count(*) from public.admin_log);
end $$;

select test.as_user('alice@seecs.edu.pk');
do $$ begin
  insert into public.requests (listing_id, buyer_id, kind, offer_price) values (test.lid('Engineering'), auth.uid(), 'offer', 1400);
  raise exception 'TEST FAIL blocked request';
exception when others then if sqlerrm like 'TEST FAIL%' then raise; end if; raise notice 'ok: blocked student cannot request';
end $$;
-- edit a live listing → back to pending
update public.listings set title = 'Casio fx-991ES Plus' where id = test.lid('Casio');
do $$ begin
  if (select status from public.listings where id = test.lid('Casio')) <> 'pending' then raise exception 'TEST FAIL edit reapproval'; end if;
  raise notice 'ok: editing a live listing sends it back for approval';
end $$;
do $$ begin
  perform public.renew_listing(test.lid('Move-out'));
  update public.listings set reserved = true where id = test.lid('Move-out');
  update public.listings set reserved = false where id = test.lid('Move-out');
  raise notice 'ok: renew + reserve toggle';
end $$;
do $$ begin
  update public.listings set expires_at = now() + interval '1 year' where id = test.lid('Move-out');
  raise exception 'TEST FAIL expiry edit';
exception when others then if sqlerrm like 'TEST FAIL%' then raise; end if; raise notice 'ok: expiry only via renew';
end $$;
do $$ begin
  if (public.price_suggestion('cooling', 'air cooler')->>'median')::int <> 9500 then raise exception 'TEST FAIL price %', public.price_suggestion('cooling','air cooler'); end if;
  raise notice 'ok: price suggestion %', public.price_suggestion('cooling','air cooler');
end $$;

-- storage: own folder only
insert into storage.objects (bucket_id, name) values ('listing-photos', auth.uid()::text || '/p1.jpg');
do $$ begin
  insert into storage.objects (bucket_id, name) values ('listing-photos', 'someoneelse/p1.jpg');
  raise exception 'TEST FAIL storage other folder';
exception when others then if sqlerrm like 'TEST FAIL%' then raise; end if; raise notice 'ok: storage own folder only';
end $$;

-- anonymous visitor
reset role; set role anon; select test.as_user('nobody');
do $$ begin
  if (select count(*) from public.search_listings()) < 1 then raise exception 'TEST FAIL anon browse'; end if;
  if exists (select 1 from public.private_profiles) then raise exception 'TEST FAIL anon private'; end if;
  if (public.check_email('a@gmail.com')->>'allowed')::boolean then raise exception 'TEST FAIL check gmail'; end if;
  if (public.check_email('z@sines.nust.edu.pk')->>'school') <> 'SINES' then raise exception 'TEST FAIL check sines'; end if;
  if not (public.check_email('z@new.nust.edu.pk')->>'allowed')::boolean then raise exception 'TEST FAIL subdomain'; end if;
  raise notice 'ok: anonymous browse, no private data, check_email';
end $$;
do $$ begin
  perform public.admin_overview();
  raise exception 'TEST FAIL anon admin';
exception when others then if sqlerrm like 'TEST FAIL%' then raise; end if; raise notice 'ok: anon cannot call admin RPC';
end $$;

-- suspend removes live listings; delete account cascades
reset role; set role authenticated; select test.as_user('admin@seecs.nust.edu.pk');
select public.admin_set_student_status(array[test.uid('bob@smme.nust.edu.pk')], 'suspended', 'Spam listings');
do $$ begin
  if exists (select 1 from public.listings where id = test.lid('Engineering') and status = 'live') then raise exception 'TEST FAIL suspend'; end if;
  raise notice 'ok: suspend removes live listings';
end $$;
select test.as_user('carol@nust.edu.pk');
select public.delete_my_account();
reset role;
do $$ begin
  if exists (select 1 from public.profiles where full_name = 'Carol Shah') then raise exception 'TEST FAIL delete'; end if;
  raise notice 'ok: delete account removes profile';
end $$;
-- email can't be changed to gmail
do $$ begin
  update auth.users set email = 'alice@gmail.com' where email = 'alice@seecs.edu.pk';
  raise exception 'TEST FAIL email change';
exception when others then if sqlerrm like 'TEST FAIL%' then raise; end if; raise notice 'ok: cannot switch to gmail';
end $$;
-- ---------- refund: paid time is removed, a live listing comes down ----------
select test.as_user('admin@seecs.nust.edu.pk');
do $$ declare v_before text; v_after text; begin
  select status into v_before from public.listings where id = test.lid('Casio');
  perform public.admin_decide_payment((select id from public.payments where listing_id = test.lid('Casio') and status = 'confirmed'), 'refund', 'Refunded via SadaPay');
  select status into v_after from public.listings where id = test.lid('Casio');
  if (select count(*) from public.payments where listing_id = test.lid('Casio') and status = 'refunded') <> 1 then raise exception 'TEST FAIL refund status'; end if;
  if v_before = 'live' and v_after <> 'removed' then raise exception 'TEST FAIL refunded listing still live'; end if;
  if (select paid_until from public.listings where id = test.lid('Casio')) is not null then raise exception 'TEST FAIL paid time kept'; end if;
  raise notice 'ok: refund recorded, paid time removed (% -> %)', v_before, v_after;
end $$;

\echo ALL SECURITY TESTS PASSED
