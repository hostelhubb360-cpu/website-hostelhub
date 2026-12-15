/* Hostel Hub360 — listing form, my account, requests, chat */
(function () {
  'use strict';
  const HH = (window.HH = window.HH || {});
  const { html, raw, t, icon, state, $, $$ } = HH;
  const V = (HH.views = HH.views || {});
  const api = () => HH.api;
  const catName = (id) => HH.label(HH.CATEGORIES, id);

  function gate(main, what) {
    const me = state.me;
    if (me && me.status === 'approved') return true;
    const msg = me && me.status === 'pending' ? 'Your account is waiting for the team to approve it. You can browse and save items meanwhile.'
      : me ? 'Your account cannot ' + what + ' right now. See your account page for the reason.' : '';
    main.innerHTML = html`<div class="wrap section">${HH.empty('You can’t ' + what + ' yet', msg, html`<a class="btn" href="#account">${t('account')}</a> <a class="btn btn-ghost" href="#browse">${t('browse')}</a>`, 'box')}</div>`.toString();
    return false;
  }

  // ================================================================ SELL / EDIT
  async function sellView(route, main) {
    const editId = route.name === 'edit' ? Number(route.arg) : null;
    if (!gate(main, editId ? 'edit listings' : 'list items')) return t('listItem');
    let l = null;
    if (editId) {
      l = await api().getListing(editId);
      if (!l || l.seller_id !== state.me.id) return V.notFound(route, main, 'Listing not found');
      if (['done', 'removed'].includes(l.status)) { main.innerHTML = HH.empty('This listing is closed', 'Completed or removed listings cannot be edited.', html`<a class="btn" href="#account/listings">My listings</a>`).toString(); return 'Closed'; }
    }
    const q = route.query;
    const d = l || { type: q.type || 'sell', title: q.title ? 'Wanted: ' + q.title : '', category: 'other', condition: 'good', price: '', exchange_for: '', is_bundle: false, bundle_items: [],
      description: '', area: HH.AREAS.includes(state.me.private && state.me.private.area) ? state.me.private.area : 'NUST campus', pickup_point: '', inspection_requested: false, moving_out: !!state.settings.moving_out_mode, photos: [] };
    if (q.title) d.title = q.title;
    let keep = (d.photos || []).slice();
    let added = []; // {blob, dataUrl}
    const typeLabel = { sell: 'Sell', exchange: 'Exchange', donate: 'Give away free' };
    const typeHint = { sell: 'Get money for it', exchange: 'Swap it for something', donate: 'Help another student' };
    main.innerHTML = html`<div class="page-head"><div class="wrap"><p class="eyebrow">${editId ? 'Edit listing' : 'New listing'}</p>
        <h1 class="h1">${editId ? 'Edit your item' : t('listItem')}</h1>
        <p class="lead" style="margin-top:14px">${editId && l.status === 'live' ? 'Saving changes sends the listing back to the team for approval. It is hidden until approved again.' : 'Four quick steps. One item per listing.'}</p></div></div>
      <div class="wrap section" style="padding-top:28px"><form class="form" id="sell-form" novalidate style="max-width:820px">
        ${l && l.admin_note ? html`<div class="notice notice-warn">${raw(icon('info'))}<p class="mt0"><strong>Team note:</strong> ${l.admin_note}</p></div>` : ''}
        <section class="sell-step"><h2 class="sell-step-h"><span class="step-no">1</span>What do you want to do?</h2>
          <fieldset class="choice-cards"><legend class="sr-only">Listing type</legend>
          ${['sell', 'exchange', 'donate'].map((tp) => html`<label class="choice-card"><input type="radio" name="type" value="${tp}" ${d.type === tp ? raw('checked') : ''}>
            <span class="choice-icon" aria-hidden="true">${raw(icon(tp === 'sell' ? 'tag' : tp === 'exchange' ? 'swap' : 'gift'))}</span>
            <span class="choice-text"><strong>${typeLabel[tp]}</strong><span>${typeHint[tp]}</span></span></label>`)}</fieldset></section>

        <section class="sell-step"><h2 class="sell-step-h"><span class="step-no">2</span>Show the item</h2>
          <div class="field"><span class="label" id="s-ph-l">Photos <span class="muted">(up to 4, optional)</span></span>
            <div class="photo-picker" id="s-photos" role="group" aria-labelledby="s-ph-l"></div>
            <span class="hint">Clear photos get more requests. No photo? We show a drawing instead.</span></div>
          <div class="field"><label for="s-title">Item name <span class="req" aria-hidden="true">*</span></label><input class="input" id="s-title" name="title" maxlength="90" required value="${d.title}" placeholder="e.g. Single foam mattress"></div>
          <div class="form-grid">
            <div class="field"><label for="s-cat">${t('category')} <span class="req" aria-hidden="true">*</span></label><select class="input" id="s-cat" name="category">${HH.options(HH.CATEGORIES, d.category)}</select></div>
            <div class="field"><label for="s-cond">${t('condition')} <span class="req" aria-hidden="true">*</span></label><select class="input" id="s-cond" name="condition">${HH.options(HH.CONDITIONS, d.condition)}</select></div>
          </div>
          <div class="field"><label for="s-desc">Details <span class="muted">(optional)</span></label><textarea class="input" id="s-desc" name="description" maxlength="2000" rows="3" placeholder="Brand, size, how old it is, any faults.">${d.description}</textarea></div></section>

        <section class="sell-step"><h2 class="sell-step-h"><span class="step-no">3</span><span id="s-step3">Your price</span></h2>
          <div class="field" data-for="sell"><label for="s-price">Price <span class="req" aria-hidden="true">*</span></label>
            <div class="input-group"><span class="addon">PKR</span><input class="input" id="s-price" name="price" type="number" inputmode="numeric" min="1" max="1000000" step="50" value="${d.price || ''}" placeholder="e.g. 2500"></div>
            <div class="suggest" id="s-suggest" hidden aria-live="polite"></div></div>
          <div class="field" data-for="exchange"><label for="s-ex">What do you want in return? <span class="req" aria-hidden="true">*</span></label><input class="input" id="s-ex" name="exchange_for" maxlength="200" value="${d.exchange_for || ''}" placeholder="e.g. A desk lamp or a calculator"></div>
          <div class="notice" data-for="donate">${raw(icon('gift'))}<p class="mt0">Free for any NUST student. You choose who gets it from the requests you receive. Free listings cost nothing to post.</p></div>
          <div class="notice" id="s-fee" ${d.type === 'donate' ? raw('hidden') : ''}>${raw(icon('tag'))}<p class="mt0"><strong>Listing fee:</strong> ${feeText()}. You pay <strong>only after the team approves</strong> your listing, and it goes live as soon as your payment is confirmed.</p></div></section>

        <section class="sell-step"><h2 class="sell-step-h"><span class="step-no">4</span>Where to meet</h2>
          <div class="form-grid">
            <div class="field"><label for="s-area">${t('area')} <span class="req" aria-hidden="true">*</span></label><select class="input" id="s-area" name="area">${HH.options(HH.AREAS, d.area)}</select></div>
            <div class="field"><label for="s-pick">Meeting place <span class="req" aria-hidden="true">*</span></label><select class="input" id="s-pick" name="pickup_point"><option value="">Choose a place…</option>${HH.options(HH.PICKUP_POINTS, d.pickup_point)}</select></div>
          </div></section>

        <details class="sell-more" ${d.inspection_requested ? raw('open') : ''}><summary>More options <span class="muted">(optional)</span></summary>
          <label class="check"><input type="checkbox" name="inspection_requested" ${d.inspection_requested ? raw('checked') : ''}> <span><strong>Get it inspected</strong> — bring it to a help desk; the team checks and cleans it and adds a Verified &amp; Rated badge.</span></label>
          <label class="check"><input type="checkbox" name="moving_out" ${d.moving_out ? raw('checked') : ''}> <span>I'm moving out at semester end</span></label></details>

        <p class="small muted" style="margin:0">By listing you confirm the item is yours and is not on the <a href="#prohibited" target="_blank">prohibited-items list</a>. The team checks every listing before it goes live, usually within a day.</p>
        <p class="form-error" aria-live="assertive"></p>
        <div class="form-actions"><button class="btn" type="submit">${raw(icon('send'))}${editId ? 'Save and send for approval' : 'Send for approval'}</button><a class="btn btn-ghost" href="${editId ? '#account/listings' : '#home'}">Cancel</a></div>
      </form></div>`;

    const form = $('#sell-form');
    const showType = () => {
      const tp = form.querySelector('[name="type"]:checked').value;
      $$('[data-for]', form).forEach((el) => { el.hidden = el.dataset.for !== tp; });
      $('#s-fee').hidden = tp === 'donate';
      $('#s-step3').textContent = tp === 'sell' ? 'Your price' : tp === 'exchange' ? 'What you want in return' : 'Free item';
      suggest();
    };
    const renderPhotos = () => {
      const all = keep.map((u, i) => ({ src: u, kind: 'keep', i })).concat(added.map((p, i) => ({ src: p.dataUrl, kind: 'add', i })));
      $('#s-photos').innerHTML = all.map((p, n) => html`<div class="photo-slot"><img src="${p.src}" alt="Photo ${n + 1}"><button class="icon-btn" type="button" data-rm-photo="${p.kind}:${p.i}" aria-label="Remove photo ${n + 1}">${raw(icon('close'))}</button></div>`.toString()).join('')
        + (all.length < 4 ? `<div class="photo-slot"><label class="photo-add">${icon('upload')}<span>Add photo</span><input type="file" accept="image/*" multiple aria-label="Add photos"></label></div>` : '');
    };
    renderPhotos();
    $('#s-photos').addEventListener('click', (e) => {
      const b = e.target.closest('[data-rm-photo]'); if (!b) return;
      const [k, i] = b.dataset.rmPhoto.split(':');
      if (k === 'keep') keep.splice(Number(i), 1); else added.splice(Number(i), 1);
      renderPhotos();
    });
    $('#s-photos').addEventListener('change', async (e) => {
      if (!e.target.files) return;
      const files = Array.from(e.target.files).slice(0, 4 - keep.length - added.length);
      for (const f of files) {
        try { added.push(await HH.shrinkImage(f, HH.api.mode === 'demo' ? 900 : 1280, HH.api.mode === 'demo' ? 0.72 : 0.82)); }
        catch (err) { HH.toast(err.message, 'bad'); }
      }
      renderPhotos();
      const last = $('#s-photos input[type=file]'); if (last) last.focus();
    });

    const suggest = HH.debounce(async () => {
      const box = $('#s-suggest');
      const tp = form.querySelector('[name="type"]:checked').value;
      if (tp !== 'sell') { box.hidden = true; return; }
      try {
        const s = await api().priceSuggestion(form.category.value, form.title.value);
        if (!s || !s.count) { box.hidden = true; return; }
        box.hidden = false;
        box.innerHTML = html`${raw(icon('tag'))} <strong>Typical price:</strong> ${HH.pkr(s.median)} <span class="muted">· ${s.count} similar item${s.count > 1 ? 's' : ''} sold for ${HH.pkr(s.low)}–${HH.pkr(s.high)}</span>
          <button class="link-btn small" type="button" id="s-use">Use ${HH.pkr(s.median)}</button>`.toString();
        $('#s-use').addEventListener('click', () => { form.price.value = s.median; form.price.focus(); });
      } catch (e) { box.hidden = true; }
    }, 400);
    form.addEventListener('change', (e) => {
      if (e.target.name === 'type') showType();
      if (e.target.name === 'category') suggest();
    });
    form.title.addEventListener('input', suggest);
    showType();

    form.addEventListener('submit', async (e) => {
      e.preventDefault(); HH.clearErrors(form);
      const v = HH.formData(form);
      v.is_bundle = false; v.bundle_items = [];
      let ok = true;
      const err = (n, m) => { HH.fieldError(form, n, m); ok = false; };
      if (String(v.title).trim().length < 3) err('title', 'Give the item a title (at least 3 characters).');
      if (v.type === 'sell' && !(Number(v.price) >= 1)) err('price', 'Enter a price.');
      if (v.type === 'exchange' && String(v.exchange_for).trim().length < 2) err('exchange_for', 'Say what you want in exchange.');
      if (!v.pickup_point) err('pickup_point', 'Choose where to meet.');
      if (!ok) { if (!form.querySelector('.form-error').textContent) HH.formError(form, 'Please fix the highlighted fields.'); return HH.focusFirstError(form); }
      try {
        const btn = form.querySelector('[type="submit"]');
        if (editId) {
          const r = await HH.busy(btn, () => api().updateListing(editId, v, keep, added));
          HH.toast(r.resubmitted ? 'Saved. Your listing is back with the team for approval.' : 'Saved.', 'ok');
        } else {
          const created = await HH.busy(btn, () => api().createListing(v, added));
          if (q.wanted) await api().replyWanted(q.wanted, created.id).catch(() => {});
          HH.toast('Sent for approval. We will let you know when it is live.', 'ok');
        }
        location.hash = '#account/listings';
      } catch (ex) { HH.formError(form, ex.message); }
    });
    return (editId ? 'Edit listing' : t('listItem')) + ' — Hostel Hub360';
  }
  V.sell = sellView;

  const plans = () => (Array.isArray(state.settings.listing_plans) && state.settings.listing_plans.length ? state.settings.listing_plans : HH.DEFAULT_PLANS);
  function feeText() { return plans().map((p) => HH.pkr(p.price) + ' for ' + p.days + ' days').join(' or '); }

  // ================================================================ PAY TO PUBLISH
  V.pay = async function (route, main) {
    const me = state.me;
    const l = await api().getListing(route.arg);
    if (!l || l.seller_id !== me.id) return V.notFound(route, main, 'Listing not found');
    const head = (title, lead) => html`<div class="page-head"><div class="wrap"><p class="eyebrow">Pay to publish</p><h1 class="h1">${title}</h1>${lead ? html`<p class="lead" style="margin-top:14px">${lead}</p>` : ''}</div></div>`;
    if (!HH.isPaidType(l)) {
      main.innerHTML = html`${head('This listing is free')}<div class="wrap section">${HH.empty('Nothing to pay', 'Give-away-free listings are free to post.', html`<a class="btn" href="#account/listings">My listings</a>`, 'gift')}</div>`.toString();
      return 'Pay — Hostel Hub360';
    }
    const pays = await api().myPayments(l.id);
    const open = pays.find((p) => p.status === 'submitted');
    const last = pays[0];
    const acct = state.settings.payment_account || { method: 'SadaPay', number: '03008727444', name: 'Umar Alvi' };
    const extending = l.status === 'live';
    const summary = html`<div class="pay-item">${HH.thumb(l)}<div><strong>${l.title}</strong><div class="small muted">${HH.priceLabel(l)} · ${HH.statusBadge(HH.LISTING_STATUS, HH.displayStatus(l))}</div>
      ${extending && l.expires_at ? html`<div class="small muted">Shows until ${HH.fmtDate(l.expires_at)}. Paying again adds days to the end.</div>` : ''}</div></div>`;
    const history = pays.length ? html`<section class="sell-step"><h2 class="sell-step-h">Your payments for this listing</h2><div class="rows">${pays.map((p) => html`<div class="panel-flat spread">
        <div><strong>${HH.pkr(p.amount)}</strong> · ${p.days} days <span class="small muted">· ${HH.timeAgo(p.created_at)}</span>${p.admin_note ? html`<div class="small"><em>Team note:</em> ${p.admin_note}</div>` : ''}</div>
        ${HH.statusBadge(HH.PAYMENT_STATUS, p.status)}</div>`)}</div></section>` : '';

    if (!['payment', 'live'].includes(l.status)) {
      main.innerHTML = html`${head('Not ready for payment yet', 'You pay only after the team approves your listing.')}
        <div class="wrap section" style="padding-top:28px;max-width:820px">${summary}
          <div class="notice" style="margin-top:18px">${raw(icon('info'))}<p class="mt0">This listing is <strong>${HH.LISTING_STATUS[HH.displayStatus(l)].en.toLowerCase()}</strong>. We will tell you when it is approved and ready for payment.</p></div>
          <p style="margin-top:18px"><a class="btn btn-ghost" href="#account/listings">My listings</a></p>${history}</div>`.toString();
      return 'Pay — Hostel Hub360';
    }
    if (open) {
      main.innerHTML = html`${head('Payment sent', 'The team will check it and put your listing online.')}
        <div class="wrap section" style="padding-top:28px;max-width:820px">${summary}
          <div class="notice notice-ok" style="margin-top:18px">${raw(icon('check'))}<p class="mt0">You sent <strong>${HH.pkr(open.amount)}</strong> for <strong>${open.days} days</strong> ${HH.timeAgo(open.created_at)}. The days start counting when the team confirms your payment.</p></div>
          <p style="margin-top:18px"><a class="btn btn-ghost" href="#account/listings">My listings</a></p>${history}</div>`.toString();
      return 'Payment sent — Hostel Hub360';
    }

    const ps = plans();
    main.innerHTML = html`${head(extending ? 'Extend your listing' : 'Approved! Pay to publish', extending ? 'Add 7 or 14 more days. Your listing stays live meanwhile.' : 'Your listing passed the team check. Pay the listing fee and it goes live as soon as we confirm.')}
      <div class="wrap section" style="padding-top:28px"><form class="form" id="pay-form" novalidate style="max-width:820px">
        ${summary}
        ${last && last.status === 'rejected' ? html`<div class="notice notice-warn">${raw(icon('info'))}<p class="mt0"><strong>Your last payment was not confirmed.</strong> ${last.admin_note || ''}</p></div>` : ''}
        <section class="sell-step"><h2 class="sell-step-h"><span class="step-no">1</span>Choose how long</h2>
          <fieldset class="choice-cards plan-cards"><legend class="sr-only">Plan</legend>
          ${ps.map((p, i) => html`<label class="choice-card"><input type="radio" name="days" value="${p.days}" ${i === 0 ? raw('checked') : ''}>
            <span class="choice-text"><strong class="plan-price">${HH.pkr(p.price)}</strong><span>${p.days} days online · 24×7</span></span></label>`)}</fieldset></section>
        <section class="sell-step"><h2 class="sell-step-h"><span class="step-no">2</span>Send the money</h2>
          <div class="pay-account">
            <div><span class="small muted">Send exactly</span><strong class="pay-amount" id="pay-amount">${HH.pkr(ps[0].price)}</strong></div>
            <div><span class="small muted">${acct.method}</span><strong class="pay-number">${acct.number}</strong>
              <button class="btn btn-sm btn-ghost" type="button" id="copy-num">${raw(icon('copy'))}Copy number</button></div>
            <div><span class="small muted">Account name</span><strong>${acct.name}</strong></div>
          </div>
          <p class="small muted" style="margin:0">Use any bank app, SadaPay, JazzCash or Easypaisa. Take a screenshot of the "payment successful" screen.</p></section>
        <section class="sell-step"><h2 class="sell-step-h"><span class="step-no">3</span>Upload proof</h2>
          <div class="field"><span class="label" id="pf-l">Payment screenshot <span class="req" aria-hidden="true">*</span></span>
            <div class="photo-picker" id="pf-pick" role="group" aria-labelledby="pf-l"></div>
            <span class="hint">Only you and the Hostel Hub360 team can see it.</span></div>
          <div class="field"><label for="pf-txn">Transaction ID <span class="muted">(optional)</span></label><input class="input" id="pf-txn" name="txn" maxlength="64" placeholder="e.g. 1234567890" autocomplete="off"></div></section>
        <p class="form-error" aria-live="assertive"></p>
        <div class="form-actions"><button class="btn" type="submit">${raw(icon('send'))}Send payment for checking</button><a class="btn btn-ghost" href="#account/listings">Later</a></div>
        ${history}
      </form></div>`;
    const form = $('#pay-form');
    let proof = null;
    const draw = () => {
      $('#pf-pick').innerHTML = proof
        ? html`<div class="photo-slot"><img src="${proof.dataUrl}" alt="Payment screenshot"><button class="icon-btn" type="button" id="pf-rm" aria-label="Remove screenshot">${raw(icon('close'))}</button></div>`.toString()
        : `<div class="photo-slot"><label class="photo-add">${icon('upload')}<span>Add screenshot</span><input type="file" accept="image/*" aria-label="Add payment screenshot"></label></div>`;
    };
    draw();
    $('#pf-pick').addEventListener('change', async (e) => {
      const f = e.target.files && e.target.files[0]; if (!f) return;
      try { proof = await HH.shrinkImage(f, 1600, 0.85); } catch (err) { HH.toast(err.message, 'bad'); }
      draw();
    });
    $('#pf-pick').addEventListener('click', (e) => { if (e.target.closest('#pf-rm')) { proof = null; draw(); } });
    form.addEventListener('change', (e) => {
      if (e.target.name === 'days') { const p = ps.find((x) => String(x.days) === e.target.value); $('#pay-amount').textContent = HH.pkr(p.price); }
    });
    $('#copy-num').addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(acct.number); HH.toast('Number copied.', 'ok'); } catch (e) { HH.toast(acct.number, 'ok'); }
    });
    form.addEventListener('submit', async (e) => {
      e.preventDefault(); HH.clearErrors(form);
      if (!proof) { HH.formError(form, 'Please add a screenshot of your payment.'); $('#pf-pick input') && $('#pf-pick input').focus(); return; }
      const days = form.querySelector('[name="days"]:checked').value;
      try {
        await HH.busy(form.querySelector('[type="submit"]'), () => api().submitPayment(l.id, days, proof, form.txn.value.trim()));
        HH.toast('Payment sent. The team will check it soon.', 'ok');
        location.hash = '#account/listings';
      } catch (ex) { HH.formError(form, ex.message); }
    });
    return (extending ? 'Extend listing' : 'Pay to publish') + ' — Hostel Hub360';
  };
  V.edit = sellView;

  // ================================================================ MOVING OUT (bulk)
  V['moving-out'] = async function (route, main) {
    if (!state.me) { location.hash = '#sign-in?next=moving-out'; return; }
    if (!gate(main, 'list items')) return t('movingTitle');
    const area = HH.AREAS.includes(state.me.private && state.me.private.area) ? state.me.private.area : 'NUST campus';
    main.innerHTML = html`<div class="page-head band-sand"><div class="wrap"><p class="eyebrow">Semester end</p><h1 class="h1">${t('movingTitle')}</h1>
        <p class="lead" style="margin-top:14px">List everything you are leaving behind in one go. Each row becomes its own listing and goes to the team for approval. You can add photos later from My listings.</p></div></div>
      <div class="wrap section" style="padding-top:28px"><form class="form" id="mo-form" novalidate>
        <div class="form-grid" style="max-width:820px">
          <div class="field"><label for="mo-area">${t('area')}</label><select class="input" id="mo-area" name="area">${HH.options(HH.AREAS, area)}</select></div>
          <div class="field"><label for="mo-pick">${t('pickup')}</label><select class="input" id="mo-pick" name="pickup_point">${HH.options(HH.PICKUP_POINTS, 'My hostel gate')}</select></div>
        </div>
        <div class="table-wrap"><table class="table stackable" id="mo-table"><caption class="sr-only">Items you are leaving</caption>
          <thead><tr><th scope="col">Item</th><th scope="col">${t('category')}</th><th scope="col">${t('type')}</th><th scope="col">Price / wants</th><th scope="col">${t('condition')}</th><th scope="col"><span class="sr-only">Remove</span></th></tr></thead>
          <tbody id="mo-rows"></tbody></table></div>
        <div class="row"><button class="btn btn-ghost btn-sm" type="button" id="mo-add">${raw(icon('plus'))}Add another item</button><span class="small muted">Up to 15 items.</span></div>
        <p class="form-error" aria-live="assertive"></p>
        <div class="form-actions"><button class="btn" type="submit">${raw(icon('send'))}Send all for approval</button></div>
      </form></div>`;
    const rows = $('#mo-rows');
    let n = 0;
    const presets = [['Single mattress', 'bedding', 'sell', '2500'], ['Room cooler', 'cooling', 'sell', '7000'], ['Kettle', 'kitchen', 'donate', '']];
    const addRow = (p) => {
      if (rows.children.length >= 15) return;
      n++;
      p = p || ['', 'other', 'sell', ''];
      rows.insertAdjacentHTML('beforeend', html`<tr>
        <td data-label="Item"><label class="sr-only" for="mo-t${n}">Item ${n} title</label><input class="input" id="mo-t${n}" name="title" maxlength="90" placeholder="${p[0] || 'Item name'}" value=""></td>
        <td data-label="${t('category')}"><label class="sr-only" for="mo-c${n}">Item ${n} category</label><select class="input" id="mo-c${n}" name="category">${HH.options(HH.CATEGORIES, p[1])}</select></td>
        <td data-label="${t('type')}"><label class="sr-only" for="mo-y${n}">Item ${n} type</label><select class="input" id="mo-y${n}" name="type">${HH.options([{ id: 'sell', en: 'Sell' }, { id: 'exchange', en: 'Exchange' }, { id: 'donate', en: 'Donate' }], p[2])}</select></td>
        <td data-label="Price / wants"><label class="sr-only" for="mo-p${n}">Item ${n} price or what you want</label><input class="input" id="mo-p${n}" name="extra" placeholder="PKR or wanted item"></td>
        <td data-label="${t('condition')}"><label class="sr-only" for="mo-k${n}">Item ${n} condition</label><select class="input" id="mo-k${n}" name="condition">${HH.options(HH.CONDITIONS, 'good')}</select></td>
        <td><button class="icon-btn" type="button" data-rm aria-label="Remove item ${n}">${raw(icon('trash'))}</button></td></tr>`.toString());
    };
    presets.forEach(addRow);
    $('#mo-add').addEventListener('click', () => { addRow(); rows.lastElementChild.querySelector('input').focus(); });
    rows.addEventListener('click', (e) => { if (e.target.closest('[data-rm]') && rows.children.length > 1) e.target.closest('tr').remove(); });
    $('#mo-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const form = e.target; HH.clearErrors(form);
      const items = $$('tr', rows).map((tr) => {
        const g = (nm) => tr.querySelector(`[name="${nm}"]`).value.trim();
        const type = g('type'), extra = g('extra');
        return { tr, type, title: g('title'), category: g('category'), condition: g('condition'), price: type === 'sell' ? Number(extra.replace(/[^\d]/g, '')) : null,
          exchange_for: type === 'exchange' ? extra : null, area: form.area.value, pickup_point: form.pickup_point.value, moving_out: true, description: '' };
      }).filter((x) => x.title);
      if (!items.length) return HH.formError(form, 'Add at least one item with a name.');
      const bad = items.find((x) => (x.type === 'sell' && !(x.price >= 1)) || (x.type === 'exchange' && (x.exchange_for || '').length < 2) || x.title.length < 3);
      if (bad) { bad.tr.querySelector('[name="extra"]').setAttribute('aria-invalid', 'true'); return HH.formError(form, 'Check “' + bad.title + '”: titles need 3+ characters, sell items need a price and exchanges need what you want.'); }
      const btn = form.querySelector('[type="submit"]');
      let done = 0;
      try {
        await HH.busy(btn, async () => { for (const it of items) { await api().createListing(it, []); done++; it.tr.remove(); } });
        HH.toast(done + ' items sent for approval. Good luck with the move!', 'ok');
        location.hash = '#account/listings';
      } catch (ex) { HH.formError(form, (done ? done + ' sent. ' : '') + ex.message); }
    });
    return t('movingTitle') + ' — Hostel Hub360';
  };

  // ================================================================ ACCOUNT
  const TABS = [
    ['listings', 'My listings'], ['received', 'Requests received'], ['sent', 'Requests sent'], ['saved', 'Saved'],
    ['searches', 'Saved searches'], ['wanted', 'Wanted posts'], ['alerts', 'Alerts'], ['profile', 'Profile']
  ];
  V.account = async function (route, main) {
    const me = state.me;
    const tab = TABS.find((x) => x[0] === route.sub) ? route.sub : 'listings';
    const pv = me.private || {};
    const statusNotice = {
      unconfirmed: html`<div class="notice notice-warn">${raw(icon('info'))}<p class="mt0">Please confirm your e-mail. <a href="#verify?email=${encodeURIComponent(pv.email || '')}">Enter your code</a></p></div>`,
      pending: html`<div class="notice notice-warn">${raw(icon('clock'))}<div><p class="mt0"><strong>Your account is waiting for the team.</strong> You can browse and save items. Listing items and sending requests unlock once you are approved.</p></div></div>`,
      rejected: html`<div class="notice notice-bad">${raw(icon('info'))}<div><p class="mt0"><strong>Your account was not approved.</strong></p>${pv.status_reason ? html`<p>Reason: ${pv.status_reason}</p>` : ''}<p>Questions? Visit a <a href="#how/desks">help desk</a>.</p></div></div>`,
      suspended: html`<div class="notice notice-bad">${raw(icon('block'))}<div><p class="mt0"><strong>Your account is suspended.</strong> Your listings are hidden.</p>${pv.status_reason ? html`<p>Reason: ${pv.status_reason}</p>` : ''}</div></div>`,
      approved: route.query.welcome ? html`<div class="notice notice-ok">${raw(icon('shieldCheck'))}<p class="mt0"><strong>Welcome to Hostel Hub360!</strong> You are a Verified NUST Student. <a href="#sell">List your first item</a> or <a href="#browse">start browsing</a>.</p></div>` : ''
    }[me.status];
    main.innerHTML = html`<div class="page-head"><div class="wrap spread" style="align-items:flex-end">
        <div class="row" style="gap:16px">${HH.avatar(me, true)}<div><p class="eyebrow">${t('account')}</p><h1 class="h2">${me.full_name}</h1>
          <div class="row" style="gap:6px;margin-top:10px">${me.status === 'approved' ? HH.verifiedBadge() : HH.statusBadge(HH.STUDENT_STATUS, me.status)}<span class="badge">${me.school}${me.school_self_selected ? ' · self-selected' : ''}</span>${me.is_admin ? html`<a class="badge badge-dark" href="#team">Team</a>` : ''}</div></div></div>
        <div class="row"><a class="btn" href="#sell">${raw(icon('plus'))}${t('listItem')}</a><a class="btn btn-ghost" href="#seller-${me.id}">Public profile</a></div></div></div>
      <div class="wrap" style="padding-top:20px;padding-bottom:72px">
        ${statusNotice ? html`<div style="margin-bottom:20px">${statusNotice}</div>` : ''}
        <nav class="tabs" aria-label="Account sections">${TABS.map(([k, l]) => html`<a href="#account/${k}" ${k === tab ? raw('aria-current="page"') : ''}>${l}${k === 'alerts' && state.unread ? html`<span class="n">${state.unread}</span>` : ''}</a>`)}</nav>
        <div id="acc-body"><div class="skeleton" style="height:120px"></div></div></div>`;
    const body = $('#acc-body');
    await TAB_VIEWS[tab](body, me);
    return TABS.find((x) => x[0] === tab)[1] + ' — Hostel Hub360';
  };

  const TAB_VIEWS = {
    async listings(body) {
      const [ls, pays] = await Promise.all([api().myListings(), api().myPayments().catch(() => [])]);
      const openPay = (id) => pays.find((p) => p.listing_id === id && p.status === 'submitted');
      if (!ls.length) { body.innerHTML = HH.empty('No listings yet', 'Sell, exchange or donate something you no longer need.', html`<a class="btn" href="#sell">${t('listItem')}</a>`, 'box').toString(); return; }
      body.innerHTML = html`<div class="rows">${ls.map((l) => {
        const ds = HH.displayStatus(l);
        const paid = HH.isPaidType(l);
        const soon = l.status === 'live' && HH.daysLeft(l.expires_at) <= (paid ? 2 : 14);
        const op = openPay(l.id);
        return html`<article class="row-card">${HH.thumb(l)}
          <div style="min-width:0"><a class="title" href="#item-${l.id}">${l.title}</a>
            <div class="row small" style="gap:8px;margin-top:6px">${HH.statusBadge(HH.LISTING_STATUS, ds)}<span>${HH.priceLabel(l)}</span>${l.reserved ? html`<span class="badge badge-dark">${t('reserved')}</span>` : ''}${l.score != null ? html`<span class="badge badge-verified">${raw(icon('shieldCheck'))}${Number(l.score).toFixed(1)}</span>` : ''}${l.request_count ? html`<a href="#account/received" class="badge">${l.request_count} open request${l.request_count > 1 ? 's' : ''}</a>` : ''}</div>
            <p class="small muted" style="margin:6px 0 0">${l.status === 'live' ? (ds === 'expired' ? 'Hidden since ' + HH.fmtDate(l.expires_at) : 'Shows until ' + HH.fmtDate(l.expires_at) + ' (' + HH.daysLeft(l.expires_at) + ' days)') : 'Created ' + HH.fmtDate(l.created_at)}${l.inspection_requested && !l.inspected_at ? ' · inspection requested' : ''}</p>
            ${l.admin_note && ['changes', 'rejected', 'removed'].includes(l.status) ? html`<p class="note"><strong>Team note:</strong> ${l.admin_note}</p>` : ''}
            ${l.status === 'payment' && !op ? html`<p class="note"><strong>Approved!</strong> Pay ${feeText()} to put it online.</p>` : ''}
            ${op ? html`<p class="note">Payment of ${HH.pkr(op.amount)} sent — the team will confirm it soon.</p>` : ''}
          </div>
          <div class="actions">
            ${l.status === 'payment' && !op ? html`<a class="btn btn-sm" href="#pay-${l.id}">${raw(icon('tag'))}Pay to publish</a>` : ''}
            ${['live', 'pending', 'changes', 'rejected', 'payment'].includes(l.status) ? html`<a class="btn btn-sm ${l.status === 'changes' ? '' : 'btn-ghost'}" href="#edit-${l.id}">${raw(icon('edit'))}${l.status === 'changes' ? 'Fix and resubmit' : l.status === 'rejected' ? 'Edit and resubmit' : 'Edit'}</a>` : ''}
            ${l.status === 'live' && ds !== 'expired' ? html`<button class="btn btn-sm btn-ghost" type="button" data-reserve="${l.id}" data-on="${!l.reserved}">${l.reserved ? 'Unmark reserved' : 'Mark as reserved'}</button>` : ''}
            ${(ds === 'expired' || soon) && !paid ? html`<button class="btn btn-sm" type="button" data-renew="${l.id}">${raw(icon('refresh'))}Renew 60 days</button>` : ''}
            ${(ds === 'expired' || soon) && paid && !op ? html`<a class="btn btn-sm" href="#pay-${l.id}">${raw(icon('refresh'))}Extend (pay again)</a>` : ''}
            ${l.status !== 'done' ? html`<button class="btn btn-sm btn-danger btn-ghost" type="button" data-del="${l.id}" data-title="${l.title}">${raw(icon('trash'))}Delete</button>` : ''}
          </div></article>`;
      })}</div>`.toString();
      body.onclick = async (e) => {
        const b = e.target.closest('button'); if (!b) return;
        try {
          if (b.dataset.reserve) { await HH.busy(b, () => api().setReserved(b.dataset.reserve, b.dataset.on === 'true')); HH.toast(b.dataset.on === 'true' ? 'Marked as reserved.' : 'Available again.', 'ok'); HH.rerender(); }
          if (b.dataset.renew) { await HH.busy(b, () => api().renewListing(b.dataset.renew)); HH.toast('Renewed for 60 days.', 'ok'); HH.rerender(); }
          if (b.dataset.del) {
            if (!(await HH.confirmDialog('Delete this listing?', '“' + b.dataset.title + '” and its open requests will be removed. This cannot be undone.', 'Delete', true))) return;
            await HH.busy(b, () => api().deleteListing(b.dataset.del)); HH.toast('Deleted.', 'ok'); HH.rerender();
          }
        } catch (ex) { HH.errorToast(ex); }
      };
    },

    async received(body) { await requestsTab(body, 'received'); },
    async sent(body) { await requestsTab(body, 'sent'); },

    async saved(body) {
      const ls = await api().listSaved();
      body.innerHTML = ls.length ? html`<div class="grid">${ls.map((l) => HH.card(l))}</div>`.toString()
        : HH.empty('Nothing saved yet', 'Tap the heart on any item to keep it here.', html`<a class="btn" href="#browse">${t('browse')}</a>`, 'pillow').toString();
    },

    async searches(body) {
      const ss = await api().savedSearches();
      const summary = (s) => [s.q && '“' + s.q + '”', s.type && HH.label(HH.TYPES, s.type), s.category && catName(s.category), s.area, s.max_price && 'up to ' + HH.pkr(s.max_price), s.verified_only && 'Verified & Rated'].filter(Boolean).join(' · ') || 'Everything';
      body.innerHTML = html`<p class="muted" style="margin-top:0">You get an alert (and an e-mail, if switched on in Profile) when a new listing matches.</p>
        ${ss.length ? html`<div class="rows">${ss.map((s) => html`<div class="panel-flat spread"><div><strong>${s.name}</strong><div class="small muted">${summary(s)}</div></div>
          <div class="row"><a class="btn btn-sm btn-ghost" href="#browse${HH.buildQuery({ q: s.q, type: s.type, cat: s.category, area: s.area, max: s.max_price, verified: s.verified_only })}">${raw(icon('search'))}Run</a>
          <button class="btn btn-sm btn-danger btn-ghost" type="button" data-del-search="${s.id}">${raw(icon('trash'))}Delete</button></div></div>`)}</div>`
          : HH.empty('No saved searches', 'Search on Browse, then tap “Save this search”.', html`<a class="btn" href="#browse">${t('browse')}</a>`, 'calculator')}`.toString();
      body.onclick = async (e) => {
        const b = e.target.closest('[data-del-search]'); if (!b) return;
        try { await HH.busy(b, () => api().deleteSavedSearch(b.dataset.delSearch)); HH.rerender(); } catch (ex) { HH.errorToast(ex); }
      };
    },

    async wanted(body) {
      const ws = await api().myWanted();
      body.innerHTML = html`<div class="toolbar"><p class="muted" style="margin:0">Posts stay up for 60 days. Sellers can reply with a listing.</p><a class="btn btn-sm" href="#wanted?post=1">${raw(icon('plus'))}${t('postWanted')}</a></div>
        ${ws.length ? html`<div class="rows">${ws.map((w) => html`<div class="panel-flat"><div class="spread"><div><strong>${w.title}</strong> ${HH.statusBadge({ open: { en: 'Open', tone: 'ok' }, closed: { en: 'Closed', tone: 'muted' }, removed: { en: 'Removed by team', tone: 'bad' } }, w.status)}
            <div class="small muted">${catName(w.category)}${w.max_price ? ' · up to ' + HH.pkr(w.max_price) : ''} · ${HH.timeAgo(w.created_at)}</div></div>
            ${w.status === 'open' ? html`<button class="btn btn-sm btn-ghost" type="button" data-close-wanted="${w.id}">Close</button>` : ''}</div>
          ${w.replies.length ? html`<p class="small" style="margin:14px 0 8px"><strong>${w.replies.length} repl${w.replies.length > 1 ? 'ies' : 'y'}</strong></p><div class="grid">${w.replies.map((l) => HH.card(l))}</div>` : html`<p class="small muted" style="margin:10px 0 0">No replies yet.</p>`}</div>`)}</div>`
          : HH.empty('No wanted posts', 'Tell sellers what you are looking for.', '', 'backpack')}`.toString();
      body.onclick = async (e) => {
        const b = e.target.closest('[data-close-wanted]'); if (!b) return;
        try { await HH.busy(b, () => api().closeWanted(b.dataset.closeWanted)); HH.rerender(); } catch (ex) { HH.errorToast(ex); }
      };
    },

    async alerts(body) {
      const ns = await api().notifications();
      body.innerHTML = ns.length ? html`<div class="rows">${ns.map((n) => html`<a class="panel-flat" href="${n.link || '#account'}" style="text-decoration:none;display:block;${n.read_at ? '' : 'border-color:var(--ink)'}">
          <div class="spread"><strong>${n.title}</strong><span class="small muted">${HH.timeAgo(n.created_at)}</span></div>${n.body ? html`<div class="small muted" style="margin-top:4px">${n.body}</div>` : ''}${n.read_at ? '' : html`<span class="sr-only">Unread</span>`}</a>`)}</div>`.toString()
        : HH.empty('No alerts yet', 'Approvals, new requests, messages and saved-search matches show up here.', '', 'lamp').toString();
      if (state.unread) { await api().markNotificationsRead().catch(() => {}); state.unread = 0; HH.renderHeader(HH.currentRoute); }
    },

    async profile(body, me) {
      const pv = me.private || {};
      const blocks = await api().blocks().catch(() => []);
      body.innerHTML = html`<div class="two-col">
        <section class="panel" aria-labelledby="pp-t"><h2 class="h3" id="pp-t" style="margin-bottom:16px">Your details</h2>
          <dl class="kv">
            <dt>Full name</dt><dd>${me.full_name}</dd>
            <dt>School</dt><dd>${me.school}${me.school_self_selected ? ' (self-selected)' : ''} <span class="private-tag">${raw(icon('lock'))}locked — the team can change it</span></dd>
            <dt>E-mail</dt><dd>${pv.email} <span class="private-tag">${raw(icon('lock'))}only you and the team</span></dd>
            <dt>Registration no.</dt><dd>${pv.reg_no} <span class="private-tag">${raw(icon('lock'))}only you and the team</span></dd>
            <dt>Status</dt><dd>${HH.statusBadge(HH.STUDENT_STATUS, me.status)}</dd>
            <dt>Joined</dt><dd>${HH.fmtDate(me.created_at)}</dd>
            <dt>Rating</dt><dd>${HH.ratingLine(me)} · ${me.deals_done} ${t('deals')}</dd>
          </dl></section>
        <section class="panel" aria-labelledby="pe-t"><h2 class="h3" id="pe-t" style="margin-bottom:6px">Edit contact and hostel</h2>
          <p class="small muted">Shown only to the other student after you accept a deal.</p>
          <form class="form" id="pf" novalidate>
            <div class="field"><label for="pf-phone">Phone number</label><input class="input" id="pf-phone" name="phone" type="tel" autocomplete="tel" value="${pv.phone}" required></div>
            <fieldset><legend>Hostelite or day scholar?</legend><div class="segmented"><label><input type="radio" name="living" value="campus" ${pv.living === 'campus' ? raw('checked') : ''}><span>Hostelite</span></label><label><input type="radio" name="living" value="off_campus" ${pv.living === 'off_campus' ? raw('checked') : ''}><span>Day scholar</span></label></div></fieldset>
            <div class="field" id="pf-haf" ${pv.living === 'campus' ? '' : raw('hidden')}><label for="pf-ha">Where is your hostel?</label><select class="input" id="pf-ha" name="hostel_area">${['NUST campus', 'H-12', 'H-13', 'G-11', 'Other'].map((a) => html`<option ${a === (pv.area === 'Day scholar' ? 'NUST campus' : pv.area) ? raw('selected') : ''}>${a}</option>`)}</select></div>
            <div class="field" id="pf-hf" ${pv.living === 'campus' ? '' : raw('hidden')}><label for="pf-h">Hostel name</label><input class="input" id="pf-h" name="hostel" list="pf-hl" maxlength="60" value="${pv.hostel || ''}"><datalist id="pf-hl">${HH.HOSTELS.map((h) => html`<option value="${h}">`)}</datalist></div>
            <label class="switch"><input type="checkbox" name="email_notifications" ${pv.email_notifications ? raw('checked') : ''}><span class="track" aria-hidden="true"></span><span>E-mail me about approvals, requests and saved-search matches</span></label>
            <p class="form-error" aria-live="assertive"></p>
            <button class="btn" type="submit" style="justify-self:start">Save changes</button></form></section>
        <section class="panel" aria-labelledby="pw-t"><h2 class="h3" id="pw-t" style="margin-bottom:16px">Change password</h2>
          <form class="form" id="pwf" novalidate><div class="field"><label for="pwf-p">New password</label><input class="input" id="pwf-p" name="password" type="password" autocomplete="new-password" minlength="8" required aria-describedby="pwf-h"><span class="hint" id="pwf-h">At least 8 characters, with a letter and a number.</span></div>
          <p class="form-error" aria-live="assertive"></p><button class="btn btn-ghost" type="submit" style="justify-self:start">Change password</button></form></section>
        <section class="panel" aria-labelledby="bl-t"><h2 class="h3" id="bl-t" style="margin-bottom:16px">Blocked students</h2>
          ${blocks.length ? html`<ul class="desk-list" style="border-top:0">${blocks.map((b) => html`<li><span>${b.profile ? b.profile.full_name + ' · ' + b.profile.school : 'Former student'}</span><button class="btn btn-sm btn-ghost" type="button" data-unblock="${b.blocked_id}">Unblock</button></li>`)}</ul>`
            : html`<p class="muted small" style="margin:0">You have not blocked anyone. You can block a student from their profile.</p>`}</section>
        <section class="panel" style="grid-column:1/-1" aria-labelledby="dz-t"><h2 class="h3" id="dz-t" style="margin-bottom:16px">Account</h2>
          <div class="row"><button class="btn btn-ghost" type="button" id="sign-out">${raw(icon('logout'))}${t('signOut')}</button>
          <button class="btn btn-danger btn-ghost" type="button" id="del-acc">${raw(icon('trash'))}Delete my account</button></div>
          <p class="small muted" style="margin:12px 0 0">Deleting removes your profile, listings, photos, requests, messages and saved items. It cannot be undone.</p></section>
      </div>`.toString();
      const pf = $('#pf');
      pf.addEventListener('change', (e) => { if (e.target.name === 'living') { $('#pf-hf').hidden = e.target.value !== 'campus'; $('#pf-haf').hidden = e.target.value !== 'campus'; } });
      pf.addEventListener('submit', async (e) => {
        e.preventDefault(); HH.clearErrors(pf);
        const v = HH.formData(pf);
        if (!HH.phoneOk(v.phone)) { HH.fieldError(pf, 'phone', 'Enter a valid phone number.'); return HH.focusFirstError(pf); }
        if (v.living === 'campus' && String(v.hostel || '').trim().length < 2) { HH.fieldError(pf, 'hostel', 'Enter your hostel name.'); return HH.focusFirstError(pf); }
        if (v.living !== 'campus') v.hostel = '';
        try { await HH.busy(pf.querySelector('[type="submit"]'), () => api().updateProfile(v)); await HH.refreshMe(); HH.toast('Saved.', 'ok'); } catch (ex) { HH.formError(pf, ex.message); }
      });
      const pwf = $('#pwf');
      pwf.addEventListener('submit', async (e) => {
        e.preventDefault(); HH.clearErrors(pwf);
        if (!HH.passwordOk(pwf.password.value)) { HH.fieldError(pwf, 'password', 'Use at least 8 characters with a letter and a number.'); return pwf.password.focus(); }
        try { await HH.busy(pwf.querySelector('[type="submit"]'), () => api().updatePassword(pwf.password.value)); pwf.reset(); HH.toast('Password changed.', 'ok'); } catch (ex) { HH.formError(pwf, ex.message); }
      });
      body.addEventListener('click', async (e) => {
        const ub = e.target.closest('[data-unblock]');
        if (ub) { try { await HH.busy(ub, () => api().unblock(ub.dataset.unblock)); HH.rerender(); } catch (ex) { HH.errorToast(ex); } }
      });
      $('#sign-out').addEventListener('click', async () => { await api().signOut(); state.me = null; HH.toast('Signed out.', 'ok'); location.hash = '#home'; });
      $('#del-acc').addEventListener('click', async () => {
        const v = await HH.promptDialog('Delete your account?', 'Type DELETE to confirm', { ok: 'Delete forever', danger: true, hint: 'Your profile, listings, photos, requests and messages will be removed.' });
        if (v == null) return;
        if (v !== 'DELETE') { HH.toast('Type DELETE in capitals to confirm.', 'bad'); return; }
        try { await api().deleteAccount(); state.me = null; HH.toast('Your account was deleted.', 'ok'); location.hash = '#home'; } catch (ex) { HH.errorToast(ex); }
      });
    }
  };

  // ---------------------------------------------------------------- requests
  function offerText(r) {
    if (r.kind === 'offer') return html`Offer: <strong>${HH.pkr(r.offer_price)}</strong>`;
    if (r.kind === 'exchange') {
      const what = r.exchange_listing ? html`<a href="#item-${r.exchange_listing.id}">${r.exchange_listing.title}</a>` : r.exchange_text ? html`“${r.exchange_text}”` : html`<em>one of their items (waiting for approval)</em>`;
      return html`Exchange for ${what}${r.extra_cash ? html` + <strong>${HH.pkr(r.extra_cash)}</strong>` : ''}`;
    }
    return html`Asked for it free`;
  }
  async function requestsTab(body, which) {
    const rs = which === 'received' ? await api().requestsReceived() : await api().requestsSent();
    if (!rs.length) {
      body.innerHTML = HH.empty(which === 'received' ? 'No requests yet' : 'You have not sent any requests',
        which === 'received' ? 'When someone wants your item, it shows up here.' : 'Find something you like and send an offer.',
        html`<a class="btn" href="${which === 'received' ? '#sell' : '#browse'}">${which === 'received' ? t('listItem') : t('browse')}</a>`, 'phone').toString();
      return;
    }
    body.innerHTML = html`<div class="rows">${rs.map((r) => {
      const other = which === 'received' ? r.buyer : r.seller;
      const l = r.listing;
      return html`<article class="row-card">${HH.thumb(l)}
        <div style="min-width:0">
          <a class="title" href="${l ? '#item-' + l.id : '#'}">${l ? l.title : 'Listing removed'}</a> <span class="small muted">${l ? '· ' + HH.priceLabel(l) : ''}</span>
          <div class="row small" style="gap:8px;margin-top:6px">${HH.statusBadge(HH.REQUEST_STATUS, r.status)}
            ${other ? html`<span>${which === 'received' ? 'From' : 'Seller'}: <a href="#seller-${other.id}">${other.full_name}</a></span>${other.status === 'approved' ? HH.verifiedBadge(true) : ''}<span class="badge">${other.school}</span>` : html`<span class="muted">Student no longer active</span>`}
            <span class="muted">${HH.timeAgo(r.created_at)}</span></div>
          <p class="small" style="margin:8px 0 0">${offerText(r)}</p>
          ${r.note ? html`<p class="small muted" style="margin:4px 0 0">“${r.note}”</p>` : ''}
          ${r.status_note ? html`<p class="note">${r.status_note}</p>` : ''}
        </div>
        <div class="actions">
          ${which === 'received' && r.status === 'pending' ? html`<button class="btn btn-sm btn-ok" type="button" data-accept="${r.id}">${raw(icon('check'))}Accept</button><button class="btn btn-sm btn-ghost" type="button" data-decline="${r.id}">Decline</button>` : ''}
          ${['accepted', 'completed'].includes(r.status) ? html`<a class="btn btn-sm" href="#chat-${r.id}">${raw(icon('chat'))}Chat${r.unread ? ' (' + r.unread + ')' : ''}</a><button class="btn btn-sm btn-ghost" type="button" data-contact="${r.id}">${raw(icon('phone'))}Contact</button>` : ''}
          ${which === 'received' && r.status === 'accepted' ? html`<button class="btn btn-sm btn-ghost" type="button" data-complete="${r.id}">${raw(icon('check'))}Mark complete</button>` : ''}
          ${which === 'sent' && ['pending', 'accepted'].includes(r.status) ? html`<button class="btn btn-sm btn-ghost btn-danger" type="button" data-withdraw="${r.id}">Withdraw</button>` : ''}
          ${which === 'sent' && r.status === 'completed' && !r.rated ? html`<button class="btn btn-sm" type="button" data-rate="${r.id}" data-name="${other ? other.full_name : 'the seller'}">${raw(icon('star'))}Rate seller</button>` : ''}
          ${which === 'sent' && r.status === 'completed' && r.rated ? html`<span class="small muted">Rated ✓</span>` : ''}
        </div></article>`;
    })}</div>
    <div style="margin-top:20px">${HH.safetyBox()}</div>`.toString();
    body.onclick = async (e) => {
      const b = e.target.closest('button'); if (!b) return;
      const d = b.dataset;
      try {
        if (d.accept) {
          if (!(await HH.confirmDialog('Accept this request?', 'You will both see each other’s phone number and hostel, and can chat here. The item is marked reserved so others cannot request it meanwhile.', 'Accept'))) return;
          await HH.busy(b, () => api().respondRequest(d.accept, true)); HH.toast('Accepted. Say hello in the chat!', 'ok'); location.hash = '#chat-' + d.accept;
        } else if (d.decline) {
          const note = await HH.promptDialog('Decline this request?', 'Message to the student (optional)', { ok: 'Decline', danger: true });
          if (note == null) return;
          await HH.busy(b, () => api().respondRequest(d.decline, false, note)); HH.toast('Declined.', 'ok'); HH.rerender();
        } else if (d.complete) {
          if (!(await HH.confirmDialog('Mark this deal complete?', 'The listing closes and any other requests on it are declined. The buyer can then rate you.', 'Mark complete'))) return;
          await HH.busy(b, () => api().completeRequest(d.complete)); HH.toast('Deal complete. Nice one!', 'ok'); HH.rerender();
        } else if (d.withdraw) {
          if (!(await HH.confirmDialog('Withdraw this request?', 'The seller will be told you are no longer interested.', 'Withdraw', true))) return;
          await HH.busy(b, () => api().withdrawRequest(d.withdraw)); HH.toast('Withdrawn.', 'ok'); HH.rerender();
        } else if (d.contact) {
          await showContact(d.contact, b);
        } else if (d.rate) {
          rateDialog(d.rate, d.name);
        }
      } catch (ex) { HH.errorToast(ex); }
    };
  }
  async function showContact(id, btn) {
    const c = await HH.busy(btn, () => api().getContact(id));
    HH.modal({
      title: 'Contact details',
      body: html`<p class="mt0 small muted">Only the two of you can see this. Please do not share it.</p>
        <dl class="kv"><dt>Name</dt><dd>${c.full_name} · ${c.school}</dd>
        <dt>Phone</dt><dd><a href="tel:${c.phone}">${c.phone}</a> · <a href="https://wa.me/${String(c.phone).replace(/^0/, '92').replace(/^\+/, '')}" target="_blank" rel="noopener">WhatsApp</a></dd>
        <dt>Lives</dt><dd>${c.living === 'campus' ? 'Hostelite' + (c.hostel ? ' · ' + c.hostel : '') + (c.area && c.area !== 'NUST campus' ? ', ' + c.area : '') : 'Day scholar'}</dd></dl>
        <div style="margin-top:16px">${HH.safetyBox()}</div>`.toString(),
      foot: `<a class="btn" href="#chat-${id}" data-close>Open chat instead</a>`
    });
  }
  function rateDialog(id, name) {
    HH.modal({
      title: 'Rate ' + name,
      body: html`<form class="form" id="rate-f"><fieldset><legend>How was the deal?</legend>
        <div class="row" role="radiogroup" style="gap:4px">${[1, 2, 3, 4, 5].map((n) => html`<label class="chip" style="gap:4px"><input type="radio" name="stars" value="${n}" ${n === 5 ? raw('checked') : ''} style="accent-color:var(--ink)"> ${n} ★</label>`)}</div></fieldset>
        <div class="field"><label for="rate-c">Comment (optional)</label><textarea class="input" id="rate-c" name="comment" maxlength="300" placeholder="e.g. Item as described, on time."></textarea></div><p class="form-error"></p></form>`.toString(),
      foot: '<button class="btn btn-ghost" type="button" data-close>Later</button><button class="btn" type="submit" form="rate-f">Send rating</button>',
      onMount(d, close) {
        const f = d.querySelector('#rate-f');
        f.addEventListener('submit', async (e) => {
          e.preventDefault();
          const v = HH.formData(f);
          try { await HH.busy(d.querySelector('[type="submit"]'), () => api().rateSeller(id, v.stars, v.comment)); close(true); HH.toast('Thanks for rating!', 'ok'); HH.rerender(); }
          catch (ex) { HH.formError(f, ex.message); }
        });
      }
    });
  }

  // ================================================================ CHAT
  V.chat = async function (route, main) {
    const r = await api().getRequest(route.arg);
    if (!r) return V.notFound(route, main, 'Chat not found', 'This chat is only for the two students in the deal.');
    const me = state.me;
    const other = r.buyer_id === me.id ? r.seller : r.buyer;
    const open = ['accepted', 'completed'].includes(r.status);
    main.innerHTML = html`<div class="wrap" style="padding-block:24px 64px;max-width:880px">
      <nav class="crumbs" aria-label="Breadcrumb"><a href="#account/${r.seller_id === me.id ? 'received' : 'sent'}">${r.seller_id === me.id ? 'Requests received' : 'Requests sent'}</a><span>/</span><span>Chat</span></nav>
      <h1 class="h3" style="margin:10px 0 16px">Chat with ${other ? other.full_name : 'student'}</h1>
      <div class="chat">
        <div class="chat-head"><div class="row" style="flex-wrap:nowrap;min-width:0">${HH.thumb(r.listing)}<div style="min-width:0"><a href="${r.listing ? '#item-' + r.listing.id : '#'}"><strong>${r.listing ? r.listing.title : 'Listing'}</strong></a>
          <div class="small muted">${offerText(r)} · ${HH.statusBadge(HH.REQUEST_STATUS, r.status)}</div></div></div>
          ${open ? html`<button class="btn btn-sm btn-ghost" type="button" id="c-contact">${raw(icon('phone'))}Contact</button>` : ''}</div>
        <div class="chat-log" id="c-log" role="log" aria-live="polite" aria-label="Messages"></div>
        ${open ? html`<form class="chat-form" id="c-form"><label class="sr-only" for="c-in">Message</label><input class="input" id="c-in" name="body" maxlength="1000" autocomplete="off" placeholder="Write a message…"><button class="btn" type="submit" aria-label="Send">${raw(icon('send'))}</button></form>`
          : html`<p class="small muted" style="padding:12px 16px;margin:0">Chat opens when the request is accepted.</p>`}
      </div>
      <div style="margin-top:20px">${HH.safetyBox()}</div></div>`;
    const log = $('#c-log');
    let last = '';
    const paint = async () => {
      const ms = await api().messages(r.id);
      const sig = ms.map((m) => m.id).join(',');
      if (sig === last) return;
      const atBottom = log.scrollHeight - log.scrollTop - log.clientHeight < 60;
      last = sig;
      log.innerHTML = ms.length ? ms.map((m) => html`<div class="msg ${m.sender_id === me.id ? 'me' : 'them'}"><span class="sr-only">${m.sender_id === me.id ? 'You' : other ? other.full_name : 'They'}:</span>${m.body}<span class="t">${HH.timeAgo(m.created_at)}</span></div>`.toString()).join('')
        : '<p class="muted small center" style="margin:auto">No messages yet. Agree on a time and a public place to meet.</p>';
      if (atBottom || !log.dataset.init) { log.scrollTop = log.scrollHeight; log.dataset.init = '1'; }
      api().markRead(r.id).catch(() => {});
    };
    await paint();
    const timer = setInterval(() => { if (document.visibilityState === 'visible') paint().catch(() => {}); }, 4000);
    HH.onLeave(() => clearInterval(timer));
    const f = $('#c-form');
    if (f) {
      f.addEventListener('submit', async (e) => {
        e.preventDefault();
        const v = f.body.value.trim(); if (!v) return;
        f.body.value = '';
        try { await api().sendMessage(r.id, v); await paint(); log.scrollTop = log.scrollHeight; } catch (ex) { f.body.value = v; HH.errorToast(ex); }
        f.body.focus();
      });
      f.body.focus();
    }
    const cb = $('#c-contact'); if (cb) cb.addEventListener('click', () => showContact(r.id, cb).catch(HH.errorToast));
    return 'Chat — Hostel Hub360';
  };
})();
