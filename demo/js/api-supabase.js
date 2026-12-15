/* Hostel Hub360 — LIVE backend (Supabase).
 * Same interface as api-demo.js. All rules are enforced by the database
 * (row-level security, triggers and functions in schema.sql); the checks
 * here only give friendlier messages sooner. */
(function () {
  'use strict';
  const HH = (window.HH = window.HH || {});
  const BUCKET = 'listing-photos';
  const PROOFS = 'payment-proofs';
  const PC = 'id,full_name,school,school_self_selected,status,is_admin,deals_done,donations_done,rating_sum,rating_count,resp_count,resp_minutes,created_at';
  const LISTING = `*, seller:profiles!listings_seller_id_fkey(${PC})`;
  const REQUEST = `*, listing:listings!requests_listing_id_fkey(${LISTING}),
    exchange_listing:listings!requests_exchange_listing_id_fkey(id,title,type,price,category,photos,status,is_bundle,seller_id),
    buyer:profiles!requests_buyer_id_fkey(${PC}), seller:profiles!requests_seller_id_fkey(${PC})`;

  class AppError extends Error { constructor(m, code) { super(m); this.code = code; } }
  let sb = null, base = '', uid = null;
  const listeners = new Set();

  const FRIENDLY = [
    [/database error saving new user/i, 'Only NUST university e-mail addresses can join, and every field must be filled in correctly.'],
    [/email not confirmed/i, 'Please confirm your e-mail with the 6-digit code first.'],
    [/invalid login credentials/i, 'Wrong e-mail or password.'],
    [/token has expired or is invalid|otp.*expired|invalid otp/i, 'That code is wrong or has expired. Ask for a new one.'],
    [/for security purposes, you can only request this after (\d+) seconds/i, 'Please wait a minute before asking for another code.'],
    [/email rate limit|over_email_send_rate_limit/i, 'So many students are joining right now that our e-mail sender is full. Your account was not created. Please try again in about an hour.'],
    [/rate limit|too many requests/i, 'Too many tries. Please wait a few minutes and try again.'],
    [/password should be at least|weak password|password.*(contain|characters)/i, 'Use at least 8 characters with a letter and a number.'],
    [/duplicate key value.*requests_one_open/i, 'You already have an open request on this item.'],
    [/duplicate key/i, 'That already exists.'],
    [/violates row-level security|permission denied/i, 'You are not allowed to do that.'],
    [/jwt expired/i, 'Your session expired. Please sign in again.'],
    [/failed to fetch|networkerror|load failed/i, 'Cannot reach the server. Check your internet connection.'],
    [/new row for relation "private_profiles" violates check constraint.*phone/i, 'Enter a valid phone number, for example 03001234567.'],
    [/violates check constraint/i, 'Some details are not valid. Please check the form.']
  ];
  function wrap(err) {
    if (!err) return null;
    const msg = String(err.message || err.error_description || err || 'Something went wrong.');
    for (const [re, nice] of FRIENDLY) if (re.test(msg)) return new AppError(nice, /email not confirmed/i.test(msg) ? 'unconfirmed' : undefined);
    return new AppError(msg);
  }
  async function run(promise) {
    const { data, error } = await promise;
    if (error) throw wrap(error);
    return data;
  }
  const need = () => { if (!uid) throw new AppError('Please sign in first.', 'auth'); return uid; };
  const nowIso = () => new Date().toISOString();

  // ---------- photos ----------
  const photoUrl = (p) => (/^https?:|^data:/.test(p) ? p : `${base}/storage/v1/object/public/${BUCKET}/${p}`);
  const photoPath = (u) => String(u).replace(`${base}/storage/v1/object/public/${BUCKET}/`, '');
  function fixListing(l) {
    if (!l) return l;
    l.photos = (l.photos || []).map(photoUrl);
    if (l.inspection && Array.isArray(l.inspection)) l.inspection = l.inspection[0] || null;
    return l;
  }
  async function upload(photos) {
    const paths = [];
    for (const p of photos || []) {
      const path = `${need()}/${HH.uid()}.jpg`;
      const { error } = await sb.storage.from(BUCKET).upload(path, p.blob, { contentType: 'image/jpeg', upsert: false, cacheControl: '31536000' });
      if (error) {
        if (paths.length) await sb.storage.from(BUCKET).remove(paths);
        throw new AppError(/row-level/i.test(error.message) ? 'Your account must be approved before you can upload photos.' : 'Photo upload failed: ' + error.message);
      }
      paths.push(path);
    }
    return paths;
  }
  async function removeFiles(paths) {
    const own = (paths || []).map(photoPath).filter((p) => p.startsWith(uid + '/'));
    if (own.length) await sb.storage.from(BUCKET).remove(own);
  }
  function listingRow(d) {
    return {
      type: d.type, title: String(d.title || '').trim(), description: String(d.description || '').trim(),
      category: d.category, condition: d.condition,
      price: d.type === 'sell' ? Math.round(Number(d.price)) : null,
      exchange_for: d.type === 'exchange' ? String(d.exchange_for || '').trim() : null,
      is_bundle: !!d.is_bundle, bundle_items: d.is_bundle ? (d.bundle_items || []).map((x) => String(x).trim()).filter(Boolean).slice(0, 10) : [],
      area: d.area, pickup_point: d.pickup_point, inspection_requested: !!d.inspection_requested, moving_out: !!d.moving_out
    };
  }
  function checkListing(d) {
    const r = listingRow(d);
    if (r.title.length < 3) throw new AppError('Give the item a title of 3 to 90 characters.');
    if (r.type === 'sell' && !(r.price >= 1)) throw new AppError('Enter a price between PKR 1 and 1,000,000.');
    if (r.type === 'exchange' && r.exchange_for.length < 2) throw new AppError('Say what you want in exchange.');
    if (r.is_bundle && r.bundle_items.length < 2) throw new AppError('A bundle needs at least 2 items.');
    return r;
  }
  const siteUrl = () => location.origin + location.pathname.replace(/index\.html$/, '');

  const api = {
    mode: 'live',
    async init() {
      const cfg = window.HH_CONFIG;
      base = cfg.SUPABASE_URL.replace(/\/$/, '');
      if (!window.supabase || !window.supabase.createClient) {
        await new Promise((res, rej) => {
          const s = document.createElement('script');
          s.src = 'vendor/supabase.js'; s.onload = res; s.onerror = () => rej(new AppError('Could not load the Supabase library.'));
          document.head.appendChild(s);
        });
      }
      sb = window.supabase.createClient(base, cfg.SUPABASE_PUBLISHABLE_KEY, {
        auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storageKey: 'hh360-auth' }
      });
      const { data } = await sb.auth.getSession();
      uid = data.session ? data.session.user.id : null;
      sb.auth.onAuthStateChange((event, session) => {
        const next = session ? session.user.id : null;
        if (next !== uid || event === 'SIGNED_OUT' || event === 'USER_UPDATED') {
          uid = next;
          listeners.forEach((f) => { try { f(event); } catch (e) { console.error(e); } });
        }
      });
      // Links in e-mails come back as ?token_hash=…&type=signup|recovery
      const q = new URLSearchParams(location.search);
      if (q.get('token_hash') && q.get('type')) {
        const type = q.get('type') === 'email' ? 'signup' : q.get('type');
        const { data: d, error } = await sb.auth.verifyOtp({ token_hash: q.get('token_hash'), type: q.get('type') });
        history.replaceState(null, '', location.pathname + (type === 'recovery' ? '#reset' : '#account'));
        if (error) api.linkError = wrap(error).message;
        else { uid = d.user ? d.user.id : uid; api.linkEvent = type; }
      }
      // Supabase's DEFAULT e-mail templates (used until custom SMTP is set up) come back as
      // #access_token=…&refresh_token=…&type=signup|recovery, or #error=…&error_description=…
      const h = new URLSearchParams(location.hash.replace(/^#/, ''));
      if (h.get('access_token') && h.get('refresh_token')) {
        const type = h.get('type') === 'recovery' ? 'recovery' : 'signup';
        const { data: d, error } = await sb.auth.setSession({ access_token: h.get('access_token'), refresh_token: h.get('refresh_token') });
        history.replaceState(null, '', location.pathname + (type === 'recovery' ? '#reset' : '#account'));
        if (error) api.linkError = wrap(error).message;
        else { uid = d.user ? d.user.id : uid; api.linkEvent = type; }
      } else if (h.get('error_description') || h.get('error')) {
        api.linkError = (h.get('error_description') || 'This link is invalid or has expired.').replace(/\+/g, ' ').replace(/\.?$/, '.') + ' Ask for a new one.';
        history.replaceState(null, '', location.pathname + '#sign-in');
      }
    },
    onChange(f) { listeners.add(f); return () => listeners.delete(f); },
    session() { return uid; },

    async me() {
      if (!uid) return null;
      const [p, pv] = await Promise.all([
        sb.from('profiles').select('*').eq('id', uid).maybeSingle(),
        sb.from('private_profiles').select('*').eq('id', uid).maybeSingle()
      ]);
      if (p.error) throw wrap(p.error);
      if (!p.data) return null;
      return Object.assign(p.data, { private: pv.data || {} });
    },
    async settings() {
      const rows = await run(sb.from('settings').select('key,value'));
      return Object.fromEntries(rows.map((r) => [r.key, r.value]));
    },
    async domains() { return run(sb.from('email_domains').select('domain,school').order('domain')); },
    async checkEmail(email) {
      const local = HH.emailRule(email, [{ domain: 'seecs.edu.pk', school: 'SEECS' }]);
      if (!HH.emailDomain(email)) return local;
      const r = await run(sb.rpc('check_email', { p_email: String(email).trim().toLowerCase() }));
      return { allowed: !!r.allowed, school: r.school || null, schools: r.schools || HH.SCHOOLS,
        reason: r.allowed ? null : (local.allowed ? 'This e-mail domain is not allowed.' : local.reason) };
    },

    // ----- auth
    async signUp(d) {
      const email = String(d.email || '').trim().toLowerCase();
      const chk = await api.checkEmail(email);
      if (!chk.allowed) throw new AppError(chk.reason || 'Use your NUST university e-mail.');
      if (!HH.passwordOk(d.password)) throw new AppError('Use at least 8 characters with a letter and a number.');
      if (!d.agreed) throw new AppError('Please agree to the terms of use, privacy policy and prohibited-items list.');
      if (!HH.phoneOk(d.phone)) throw new AppError('Enter a valid phone number, for example 0300 1234567.');
      const { data, error } = await sb.auth.signUp({
        email, password: d.password,
        options: {
          emailRedirectTo: siteUrl(),
          data: { full_name: d.full_name.trim(), school: d.school || null, reg_no: d.reg_no.trim(), phone: HH.normPhone(d.phone),
            living: d.living, area: (d.living === 'campus' ? (HH.AREAS.includes(d.hostel_area) ? d.hostel_area : 'NUST campus') : 'Day scholar'), hostel: d.living === 'campus' ? (d.hostel || '').trim() : '', agreed_terms: true }
        }
      });
      if (error) throw wrap(error);
      if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
        throw new AppError('An account with this e-mail already exists. Sign in, or use “Forgot password”.');
      }
      return { email };
    },
    async resendCode(email, type) {
      email = String(email).trim().toLowerCase();
      if (type === 'recovery') await run(sb.auth.resetPasswordForEmail(email, { redirectTo: siteUrl() }));
      else await run(sb.auth.resend({ type: 'signup', email, options: { emailRedirectTo: siteUrl() } }));
      return {};
    },
    async verifyCode(email, code, type) {
      email = String(email).trim().toLowerCase(); code = String(code || '').trim();
      let res = await sb.auth.verifyOtp({ email, token: code, type: type === 'recovery' ? 'recovery' : 'signup' });
      if (res.error && type !== 'recovery') res = await sb.auth.verifyOtp({ email, token: code, type: 'email' });
      if (res.error) throw wrap(res.error);
      uid = res.data.user ? res.data.user.id : uid;
      return { type };
    },
    async signIn(email, password) {
      const { data, error } = await sb.auth.signInWithPassword({ email: String(email).trim().toLowerCase(), password });
      if (error) throw wrap(error);
      uid = data.user.id;
    },
    async signOut() { await sb.auth.signOut(); uid = null; },
    async forgotPassword(email) {
      await run(sb.auth.resetPasswordForEmail(String(email).trim().toLowerCase(), { redirectTo: siteUrl() }));
      return {};
    },
    async updatePassword(pw) {
      if (!HH.passwordOk(pw)) throw new AppError('Use at least 8 characters with a letter and a number.');
      await run(sb.auth.updateUser({ password: pw }));
    },
    async updateProfile(d) {
      if (!HH.phoneOk(d.phone)) throw new AppError('Enter a valid phone number.');
      await run(sb.from('private_profiles').update({
        phone: HH.normPhone(d.phone), living: d.living, area: (d.living === 'campus' ? (HH.AREAS.includes(d.hostel_area) ? d.hostel_area : 'NUST campus') : 'Day scholar'),
        hostel: d.living === 'campus' ? (d.hostel || '').trim() || null : null, email_notifications: !!d.email_notifications
      }).eq('id', need()));
    },
    async deleteAccount() {
      const id = need();
      // 1. photos (storage API), 2. everything else (database cascade)
      for (;;) {
        const { data } = await sb.storage.from(BUCKET).list(id, { limit: 100 });
        if (!data || !data.length) break;
        const { error } = await sb.storage.from(BUCKET).remove(data.map((f) => `${id}/${f.name}`));
        if (error) break;
      }
      for (;;) {
        const { data } = await sb.storage.from(PROOFS).list(id, { limit: 100 });
        if (!data || !data.length) break;
        const { error } = await sb.storage.from(PROOFS).remove(data.map((f) => `${id}/${f.name}`));
        if (error) break;
      }
      await run(sb.rpc('delete_my_account'));
      await sb.auth.signOut({ scope: 'local' });
      uid = null;
      listeners.forEach((f) => f('SIGNED_OUT'));
    },

    // ----- listings
    async search(f, page) {
      f = f || {}; page = page || {};
      const lim = page.limit || 12, off = page.offset || 0;
      const q = String(f.q || '').replace(/[%_\\]/g, ' ').trim().slice(0, 60);
      const rows = await run(sb.rpc('search_listings', {
        p_q: q || null, p_type: f.type || null, p_category: f.category || null, p_area: f.area || null,
        p_max_price: f.max_price ? Number(f.max_price) : null, p_verified_only: !!f.verified_only,
        p_sort: f.sort || 'newest', p_limit: lim + 1, p_offset: off, p_moving_out: !!f.moving_out
      }).select(LISTING));
      return { items: rows.slice(0, lim).map(fixListing), hasMore: rows.length > lim };
    },
    async getListing(id) {
      const l = await run(sb.from('listings').select(`${LISTING}, inspection:inspections(*)`).eq('id', Number(id)).maybeSingle());
      return fixListing(l);
    },
    async myListings() {
      const id = need();
      const [ls, rq] = await Promise.all([
        run(sb.from('listings').select(LISTING).eq('seller_id', id).order('id', { ascending: false })),
        run(sb.from('requests').select('listing_id').eq('seller_id', id).in('status', ['pending', 'accepted']))
      ]);
      return ls.map((l) => Object.assign(fixListing(l), { request_count: rq.filter((r) => r.listing_id === l.id).length }));
    },
    async createListing(d, photos) {
      const id = need();
      const row = checkListing(d);
      const paths = await upload(photos);
      const { data, error } = await sb.from('listings').insert(Object.assign(row, { seller_id: id, photos: paths })).select(LISTING).single();
      if (error) { if (paths.length) await sb.storage.from(BUCKET).remove(paths); throw wrap(error); }
      return fixListing(data);
    },
    async updateListing(id, d, keep, photos) {
      need();
      const before = await run(sb.from('listings').select('status,photos').eq('id', Number(id)).single());
      const row = checkListing(d);
      const added = await upload(photos);
      row.photos = (keep || []).map(photoPath).concat(added).slice(0, 4);
      const { data, error } = await sb.from('listings').update(row).eq('id', Number(id)).select('status').single();
      if (error) { if (added.length) await sb.storage.from(BUCKET).remove(added); throw wrap(error); }
      const dropped = (before.photos || []).filter((p) => !row.photos.includes(p));
      await removeFiles(dropped);
      return { resubmitted: data.status === 'pending' && before.status !== 'pending' };
    },
    async deleteListing(id) {
      need();
      const l = await run(sb.from('listings').select('photos').eq('id', Number(id)).single());
      await run(sb.from('listings').delete().eq('id', Number(id)));
      await removeFiles(l.photos);
    },
    async renewListing(id) { await run(sb.rpc('renew_listing', { p_listing: Number(id) })); },
    async myPayments(listingId) {
      let q = sb.from('payments').select('*').eq('user_id', need()).order('id', { ascending: false });
      if (listingId) q = q.eq('listing_id', Number(listingId));
      return run(q);
    },
    async submitPayment(listingId, days, proof, txn) {
      const id = need();
      const path = `${id}/${Number(listingId)}-${Date.now()}.jpg`;
      const { error } = await sb.storage.from(PROOFS).upload(path, proof.blob, { contentType: 'image/jpeg', upsert: false });
      if (error) throw wrap(error);
      try {
        return await run(sb.rpc('submit_payment', { p_listing: Number(listingId), p_days: Number(days), p_proof: path, p_txn: txn || null }));
      } catch (e) { await sb.storage.from(PROOFS).remove([path]); throw e; }
    },
    async proofUrl(path) {
      const { data, error } = await sb.storage.from(PROOFS).createSignedUrl(path, 900);
      if (error) throw wrap(error);
      return data.signedUrl;
    },
    async setReserved(id, on) { await run(sb.from('listings').update({ reserved: !!on }).eq('id', Number(id))); },
    async priceSuggestion(category, title) {
      const r = await run(sb.rpc('price_suggestion', { p_category: category, p_title: title || '' }));
      return r || { count: 0 };
    },
    async publicStats() { return run(sb.rpc('public_stats')); },
    async sellerProfile(id) {
      const p = await run(sb.from('profiles').select(PC).eq('id', id).maybeSingle());
      if (!p) return null;
      const [ls, rt, bl] = await Promise.all([
        run(sb.from('listings').select(LISTING).eq('seller_id', id).eq('status', 'live').gt('expires_at', nowIso()).order('approved_at', { ascending: false })),
        run(sb.from('ratings').select('*, rater:profiles!ratings_rater_id_fkey(id,full_name,school)').eq('seller_id', id).order('created_at', { ascending: false }).limit(20)),
        uid ? run(sb.from('blocks').select('blocked_id').eq('blocker_id', uid).eq('blocked_id', id)) : Promise.resolve([])
      ]);
      return { profile: p, listings: ls.map(fixListing), ratings: rt, blocked: bl.length > 0 };
    },

    // ----- saved items
    async savedIds() {
      if (!uid) return new Set();
      const rows = await run(sb.from('saved_items').select('listing_id').eq('user_id', uid));
      return new Set(rows.map((r) => r.listing_id));
    },
    async toggleSave(id) {
      const me = need();
      const rows = await run(sb.from('saved_items').delete().eq('user_id', me).eq('listing_id', Number(id)).select());
      if (rows.length) return false;
      await run(sb.from('saved_items').insert({ user_id: me, listing_id: Number(id) }));
      return true;
    },
    async listSaved() {
      const rows = await run(sb.from('saved_items').select(`created_at, listing:listings(${LISTING})`).eq('user_id', need()).order('created_at', { ascending: false }));
      return rows.map((r) => fixListing(r.listing)).filter(Boolean);
    },

    // ----- requests
    async createRequest(d) {
      const row = { listing_id: Number(d.listing_id), buyer_id: need(), kind: d.kind, note: String(d.note || '').trim() || null };
      if (d.kind === 'offer') row.offer_price = Math.round(Number(d.offer_price)) || null;
      if (d.kind === 'exchange') {
        row.exchange_listing_id = d.exchange_listing_id ? Number(d.exchange_listing_id) : null;
        row.exchange_text = d.exchange_listing_id ? null : (String(d.exchange_text || '').trim() || null);
        row.extra_cash = Number(d.extra_cash) > 0 ? Math.round(Number(d.extra_cash)) : null;
      }
      return run(sb.from('requests').insert(row).select('id').single());
    },
    async _requests(col) {
      const id = need();
      const [rs, unread] = await Promise.all([
        run(sb.from('requests').select(REQUEST).eq(col, id).order('id', { ascending: false }).limit(200)),
        run(sb.from('messages').select('request_id').is('read_at', null).neq('sender_id', id))
      ]);
      return rs.map((r) => {
        fixListing(r.listing); if (r.exchange_listing) fixListing(r.exchange_listing);
        r.unread = unread.filter((m) => m.request_id === r.id).length;
        return r;
      });
    },
    requestsReceived() { return api._requests('seller_id'); },
    requestsSent() { return api._requests('buyer_id'); },
    async getRequest(id) {
      need();
      const r = await run(sb.from('requests').select(REQUEST).eq('id', Number(id)).maybeSingle());
      if (r) { fixListing(r.listing); if (r.exchange_listing) fixListing(r.exchange_listing); }
      return r;
    },
    async openRequestFor(listingId) {
      if (!uid) return null;
      const rows = await run(sb.from('requests').select('*').eq('listing_id', Number(listingId)).eq('buyer_id', uid).in('status', ['pending', 'accepted']).limit(1));
      return rows[0] || null;
    },
    async respondRequest(id, accept, note) { await run(sb.rpc('respond_request', { p_request: Number(id), p_accept: !!accept, p_note: note || null })); },
    async withdrawRequest(id) { await run(sb.rpc('withdraw_request', { p_request: Number(id) })); },
    async completeRequest(id) { await run(sb.rpc('complete_request', { p_request: Number(id) })); },
    async rateSeller(id, stars, comment) { await run(sb.rpc('rate_seller', { p_request: Number(id), p_stars: Number(stars), p_comment: comment || null })); },
    async getContact(id) { return run(sb.rpc('get_contact', { p_request: Number(id) })); },
    async messages(id) { return run(sb.from('messages').select('*').eq('request_id', Number(id)).order('created_at').limit(500)); },
    async sendMessage(id, body) {
      body = String(body || '').trim();
      if (!body) throw new AppError('Type a message first.');
      return run(sb.from('messages').insert({ request_id: Number(id), sender_id: need(), body: body.slice(0, 1000) }).select().single());
    },
    async markRead(id) { if (uid) await run(sb.rpc('mark_messages_read', { p_request: Number(id) })); },

    // ----- reports & blocks
    async report(d) {
      await run(sb.from('reports').insert({ reporter_id: need(), listing_id: d.listing_id ? Number(d.listing_id) : null,
        reported_user_id: d.reported_user_id || null, reason: d.reason, details: String(d.details || '').trim() || null }));
    },
    async blocks() { return run(sb.from('blocks').select(`*, profile:profiles!blocks_blocked_id_fkey(${PC})`).eq('blocker_id', need())); },
    async block(id) { await run(sb.from('blocks').upsert({ blocker_id: need(), blocked_id: id }, { onConflict: 'blocker_id,blocked_id', ignoreDuplicates: true })); },
    async unblock(id) { await run(sb.from('blocks').delete().eq('blocker_id', need()).eq('blocked_id', id)); },

    // ----- wanted
    async wantedList() {
      const rows = await run(sb.from('wanted_posts').select(`*, user:profiles!wanted_posts_user_id_fkey(${PC})`)
        .eq('status', 'open').gt('expires_at', nowIso()).order('id', { ascending: false }).limit(60));
      return rows.filter((w) => w.user);
    },
    async myWanted() {
      const ws = await run(sb.from('wanted_posts').select('*').eq('user_id', need()).order('id', { ascending: false }));
      if (!ws.length) return [];
      const reps = await run(sb.from('wanted_replies').select(`wanted_id, listing:listings(${LISTING})`).in('wanted_id', ws.map((w) => w.id)));
      return ws.map((w) => Object.assign(w, { replies: reps.filter((r) => r.wanted_id === w.id && r.listing).map((r) => fixListing(r.listing)) }));
    },
    async createWanted(d) {
      await run(sb.from('wanted_posts').insert({ user_id: need(), title: String(d.title || '').trim(), details: String(d.details || '').trim() || null,
        category: d.category, max_price: d.max_price ? Number(d.max_price) : null }));
    },
    async closeWanted(id) { await run(sb.from('wanted_posts').update({ status: 'closed' }).eq('id', Number(id))); },
    async replyWanted(wid, lid) { await run(sb.rpc('reply_wanted', { p_wanted: Number(wid), p_listing: Number(lid) })); },

    // ----- saved searches
    async savedSearches() { return run(sb.from('saved_searches').select('*').eq('user_id', need()).order('id', { ascending: false })); },
    async createSavedSearch(d) {
      await run(sb.from('saved_searches').insert({ user_id: need(), name: String(d.name || 'My search').slice(0, 60), q: d.q || null,
        type: d.type || null, category: d.category || null, area: d.area || null, max_price: d.max_price ? Number(d.max_price) : null, verified_only: !!d.verified_only }));
    },
    async deleteSavedSearch(id) { await run(sb.from('saved_searches').delete().eq('id', Number(id))); },

    // ----- notifications
    async notifications() { if (!uid) return []; return run(sb.from('notifications').select('*').eq('user_id', uid).order('id', { ascending: false }).limit(50)); },
    async unreadCount() {
      if (!uid) return 0;
      const { count, error } = await sb.from('notifications').select('id', { count: 'exact', head: true }).eq('user_id', uid).is('read_at', null);
      if (error) return 0;
      return count || 0;
    },
    async markNotificationsRead() { if (uid) await run(sb.rpc('mark_notifications_read')); },

    // ----- admin
    adminOverview() { return run(sb.rpc('admin_overview')); },
    adminStats() { return run(sb.rpc('admin_stats')); },
    async adminStudents() {
      const rows = await run(sb.from('profiles').select('*, private:private_profiles(*)').order('created_at', { ascending: false }).limit(2000));
      return rows.map((r) => Object.assign(r, { private: Array.isArray(r.private) ? r.private[0] || {} : r.private || {} }));
    },
    adminSetStudentStatus(ids, status, reason) { return run(sb.rpc('admin_set_student_status', { p_ids: ids, p_status: status, p_reason: reason || null })); },
    adminSetSchool(id, school) { return run(sb.rpc('admin_set_school', { p_user: id, p_school: school })); },
    async adminListings() {
      const rows = await run(sb.from('listings').select(`*, seller:profiles!listings_seller_id_fkey(${PC}, private:private_profiles(email))`).order('id', { ascending: false }).limit(1000));
      return rows.map((l) => {
        fixListing(l);
        const pr = l.seller && l.seller.private;
        l.seller_email = pr ? (Array.isArray(pr) ? (pr[0] || {}).email : pr.email) : null;
        return l;
      });
    },
    async adminPayments() {
      const rows = await run(sb.from('payments').select('*, listing:listings(id,title,type,status,photos,price,category,expires_at,paid_until,seller_id), user:profiles!payments_user_id_fkey(id,full_name,school, private:private_profiles(email,phone))').order('id', { ascending: false }).limit(1000));
      return rows.map((p) => {
        const pr = p.user && p.user.private;
        const pv = pr ? (Array.isArray(pr) ? pr[0] || {} : pr) : {};
        p.user_email = pv.email || null; p.user_phone = pv.phone || null;
        if (p.listing) fixListing(p.listing);
        return p;
      });
    },
    adminDecidePayment(id, action, note) { return run(sb.rpc('admin_decide_payment', { p_payment: Number(id), p_action: action, p_note: note || null })); },
    adminSetListingStatus(ids, status, note) { return run(sb.rpc('admin_set_listing_status', { p_ids: ids.map(Number), p_status: status, p_note: note || null })); },
    adminGetInspection(id) { return run(sb.from('inspections').select('*').eq('listing_id', Number(id)).maybeSingle()); },
    adminSaveInspection(id, s, sterilised, notes) {
      return run(sb.rpc('admin_save_inspection', { p_listing: Number(id), p_functional: Number(s.functional), p_structure: Number(s.structure),
        p_cleanliness: Number(s.cleanliness), p_aesthetics: Number(s.aesthetics), p_completeness: Number(s.completeness),
        p_sterilised: !!sterilised, p_notes: notes || null }));
    },
    async adminRequests() {
      const rows = await run(sb.from('requests').select(REQUEST).order('id', { ascending: false }).limit(500));
      return rows.map((r) => { fixListing(r.listing); return r; });
    },
    adminCancelRequest(id, reason) { return run(sb.rpc('admin_cancel_request', { p_request: Number(id), p_reason: reason || null })); },
    adminAddDomain(d, s) { return run(sb.rpc('admin_add_domain', { p_domain: String(d).trim().toLowerCase().replace(/^@/, ''), p_school: s || null })); },
    adminRemoveDomain(d) { return run(sb.rpc('admin_remove_domain', { p_domain: d })); },
    adminReports() {
      return run(sb.from('reports').select(`*, reporter:profiles!reports_reporter_id_fkey(id,full_name),
        reported_user:profiles!reports_reported_user_id_fkey(id,full_name,status), listing:listings(id,title,status,seller_id)`).order('id', { ascending: false }).limit(500));
    },
    adminResolveReport(id, status, note) { return run(sb.rpc('admin_resolve_report', { p_report: Number(id), p_status: status, p_note: note || null })); },
    adminWanted() { return run(sb.from('wanted_posts').select('*, user:profiles!wanted_posts_user_id_fkey(id,full_name)').order('id', { ascending: false }).limit(500)); },
    adminRemoveWanted(id, note) { return run(sb.rpc('admin_remove_wanted', { p_wanted: Number(id), p_note: note || null })); },
    adminLog() { return run(sb.from('admin_log').select('*').order('id', { ascending: false }).limit(500)); },
    adminSetSetting(key, value) { return run(sb.rpc('admin_set_setting', { p_key: key, p_value: value })); }
  };

  HH.SupabaseAPI = api;
})();
