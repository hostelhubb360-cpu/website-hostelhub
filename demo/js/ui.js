/* Hostel Hub360 — shared UI pieces */
(function () {
  'use strict';
  const HH = (window.HH = window.HH || {});
  const { html, raw, esc, t, icon } = HH;
  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
  const state = (HH.state = HH.state || { me: null, settings: {}, saved: new Set(), unread: 0, domains: null });

  // ---------- toasts ----------
  function toast(msg, kind) {
    const box = $('#toasts');
    const el = document.createElement('div');
    el.className = 'toast ' + (kind || '');
    el.innerHTML = icon(kind === 'bad' ? 'info' : 'check') + '<span>' + esc(msg) + '</span>';
    box.appendChild(el);
    setTimeout(() => { el.style.opacity = '0'; el.style.transition = 'opacity .3s'; }, kind === 'bad' ? 6500 : 3800);
    setTimeout(() => el.remove(), kind === 'bad' ? 7000 : 4200);
  }
  const errorToast = (e) => { console.warn(e); toast((e && e.message) || 'Something went wrong.', 'bad'); };

  // ---------- busy buttons ----------
  async function busy(btn, fn) {
    if (btn && btn.classList.contains('is-busy')) return new Promise(() => {}); // ignore double clicks: never continue the caller
    if (btn) { btn.classList.add('is-busy'); btn.setAttribute('aria-busy', 'true'); }
    try { return await fn(); }
    finally { if (btn) { btn.classList.remove('is-busy'); btn.removeAttribute('aria-busy'); } }
  }

  // ---------- dialogs ----------
  function modal(opts) {
    // opts: {title, body (html), foot (html), onMount(dlg), wide}
    return new Promise((resolve) => {
      const d = document.createElement('dialog');
      d.className = 'modal';
      if (opts.wide) d.style.width = 'min(760px, calc(100vw - 24px))';
      const tid = 'm' + Math.random().toString(36).slice(2);
      d.setAttribute('aria-labelledby', tid);
      d.innerHTML = `<div class="modal-head"><h2 class="h3" id="${tid}">${esc(opts.title)}</h2>
        <button class="icon-btn" type="button" data-close aria-label="Close">${icon('close')}</button></div>
        <div class="modal-body">${opts.body || ''}</div>${opts.foot ? `<div class="modal-foot">${opts.foot}</div>` : ''}`;
      document.body.appendChild(d);
      let result;
      const close = (v) => { result = v; d.close(); };
      d.addEventListener('close', () => { d.remove(); resolve(result); });
      d.addEventListener('click', (e) => {
        if (e.target === d) close(undefined);
        if (e.target.closest('[data-close]')) close(undefined);
      });
      d.showModal();
      if (opts.onMount) opts.onMount(d, close);
      const first = d.querySelector('[autofocus]') || d.querySelector('.modal-body input, .modal-body select, .modal-body textarea');
      if (first) first.focus();
    });
  }
  // ---------- full-size photo viewer ----------
  function photoViewer(photos, start, title) {
    photos = (photos || []).filter(Boolean);
    if (!photos.length) return;
    let i = Math.min(Math.max(0, start || 0), photos.length - 1);
    const many = photos.length > 1;
    modal({
      title: title || 'Photos', wide: true,
      body: `<div class="pv"><img class="pv-img" alt="">
        ${many ? `<button class="icon-btn pv-nav pv-prev" type="button" data-pv="-1" aria-label="Previous photo">${icon('arrowL')}</button>
        <button class="icon-btn pv-nav pv-next" type="button" data-pv="1" aria-label="Next photo">${icon('arrowR')}</button>` : ''}
        <p class="pv-count small muted" aria-live="polite"></p>
        <a class="pv-open small" target="_blank" rel="noopener">Open original in a new tab</a></div>`,
      onMount(d) {
        const show = () => {
          const img = d.querySelector('.pv-img');
          img.src = photos[i];
          img.alt = 'Photo ' + (i + 1) + ' of ' + photos.length + (title ? ' — ' + title : '');
          d.querySelector('.pv-count').textContent = many ? 'Photo ' + (i + 1) + ' of ' + photos.length : '';
          d.querySelector('.pv-open').href = photos[i];
        };
        const go = (n) => { i = (i + n + photos.length) % photos.length; show(); };
        d.addEventListener('click', (e) => { const b = e.target.closest('[data-pv]'); if (b) go(Number(b.dataset.pv)); });
        d.addEventListener('keydown', (e) => {
          if (!many) return;
          if (e.key === 'ArrowRight') { e.preventDefault(); go(1); }
          if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1); }
        });
        show();
        const f = d.querySelector('.pv-next') || d.querySelector('[data-close]'); if (f) f.focus();
      }
    });
  }
  function confirmDialog(title, text, okLabel, danger) {
    return modal({
      title, body: `<p class="mt0">${esc(text)}</p>`,
      foot: `<button class="btn btn-ghost" type="button" data-close>Cancel</button>
             <button class="btn ${danger ? 'btn-danger' : ''}" type="button" data-ok>${esc(okLabel || 'OK')}</button>`,
      onMount(d, close) { d.querySelector('[data-ok]').addEventListener('click', () => close(true)); d.querySelector('[data-ok]').focus(); }
    }).then((v) => !!v);
  }
  function promptDialog(title, label, opts) {
    opts = opts || {};
    return modal({
      title,
      body: `<form class="form" id="pd-form"><div class="field"><label for="pd-in">${esc(label)}${opts.required ? ' <span class="req" aria-hidden="true">*</span>' : ''}</label>
        ${opts.multiline ? `<textarea class="input" id="pd-in" maxlength="${opts.max || 500}" ${opts.required ? 'required' : ''}>${esc(opts.value || '')}</textarea>`
          : `<input class="input" id="pd-in" maxlength="${opts.max || 500}" value="${esc(opts.value || '')}" ${opts.required ? 'required' : ''}>`}
        ${opts.hint ? `<span class="hint">${esc(opts.hint)}</span>` : ''}</div></form>`,
      foot: `<button class="btn btn-ghost" type="button" data-close>Cancel</button>
             <button class="btn ${opts.danger ? 'btn-danger' : ''}" type="submit" form="pd-form">${esc(opts.ok || 'Save')}</button>`,
      onMount(d, close) {
        d.querySelector('#pd-form').addEventListener('submit', (e) => {
          e.preventDefault();
          const v = d.querySelector('#pd-in').value.trim();
          if (opts.required && v.length < 3) { d.querySelector('#pd-in').setAttribute('aria-invalid', 'true'); return; }
          close(v);
        });
      }
    });
  }

  // ---------- small pieces ----------
  const statusBadge = (map, key) => {
    const s = map[key] || { en: key, tone: 'muted' };
    return html`<span class="badge badge-${s.tone}">${s.en}</span>`;
  };
  const verifiedBadge = (small) => html`<span class="badge badge-verified" title="Confirmed NUST university e-mail">${raw(icon('shieldCheck'))}${small ? 'Verified' : 'Verified NUST Student'}</span>`;
  function stars(value, label) {
    const v = Math.round(Number(value) || 0);
    let s = '';
    for (let i = 1; i <= 5; i++) s += `<span class="${i <= v ? 'on' : ''}">${icon('star')}</span>`;
    return html`<span class="stars" role="img" aria-label="${label || (value ? value + ' out of 5 stars' : 'No ratings yet')}">${raw(s)}</span>`;
  }
  function ratingLine(p) {
    const r = HH.rating(p);
    return r ? html`${stars(r)} <strong>${r.toFixed(1)}</strong> <span class="muted">(${p.rating_count})</span>`
      : html`<span class="muted">No ratings yet</span>`;
  }
  function sellerBadgesHtml(p) {
    return HH.sellerBadges(p).map((b) => html`<span class="badge badge-wait">${raw(icon(b.id === 'fast' ? 'clock' : b.id === 'donor' ? 'gift' : 'sparkle'))}${HH.lang() === 'ur' ? b.ur : b.en}</span>`);
  }
  function typeTag(l) {
    const tp = HH.byId(HH.TYPES, l.type);
    return html`<span class="nowrap"><span class="type-dot ${l.type}"></span> ${HH.label(HH.TYPES, l.type) || tp.en}</span>`;
  }
  function media(l, cls) {
    if (l.photos && l.photos.length) {
      const alt = l.photos[1] ? html`<img class="alt-img" src="${l.photos[1]}" alt="" loading="lazy" decoding="async">` : '';
      return html`<img src="${l.photos[0]}" alt="Photo of ${l.title}" loading="lazy" decoding="async">${alt}`;
    }
    return raw(HH.art.listingArt(l));
  }

  function card(l, opts) {
    opts = opts || {};
    const saved = state.saved.has(l.id);
    const flags = [];
    if (l.score != null) flags.push(html`<span class="badge badge-solid-verified">${raw(icon('shieldCheck'))}${t('verifiedRated')} ${Number(l.score).toFixed(1)}</span>`);
    if (l.reserved) flags.push(html`<span class="badge badge-dark">${t('reserved')}</span>`);
    if (l.is_bundle) flags.push(html`<span class="badge badge-light">${t('bundleOf', { n: l.bundle_items.length })}</span>`);
    if (l.moving_out && !l.is_bundle) flags.push(html`<span class="badge badge-light">Moving out</span>`);
    const seller = l.seller;
    return html`<article class="card">
      <div class="card-media">${media(l)}
        <div class="card-flags">${flags}</div>
        <span class="panel-notch" aria-hidden="true" style="pointer-events:none"><span class="notch-btn">${raw(icon('arrowR'))}</span></span>
      </div>
      ${opts.noSave ? '' : html`<button class="icon-btn card-save" type="button" data-save="${l.id}" aria-pressed="${saved}" aria-label="${saved ? 'Remove from saved' : 'Save'}: ${l.title}">${raw(icon('heart'))}</button>`}
      <div class="card-body">
        <div class="card-top"><a class="card-title" href="#item-${l.id}">${l.title}</a><span class="price">${HH.priceLabel(l)}</span></div>
        <div class="card-meta">${typeTag(l)}
          ${seller && seller.status === 'approved' ? html`<span class="vmark">${raw(icon('shieldCheck'))}${seller.school}</span>` : seller ? html`<span>${seller.school}</span>` : ''}
          <span>${raw(icon('pin', 'tiny-ic'))}</span><span style="margin-inline-start:-8px">${l.area}</span>
        </div>
      </div>
    </article>`;
  }
  function skeletonCards(n) {
    return raw(Array.from({ length: n || 8 }, () => `<div class="card sk-card" aria-hidden="true"><div class="card-media skeleton"></div><div class="skeleton sk-line" style="width:70%"></div><div class="skeleton sk-line" style="width:45%"></div></div>`).join(''));
  }
  function empty(title, body, action, artKey) {
    return html`<div class="empty"><div class="empty-art" aria-hidden="true"><span class="empty-orb"></span><span class="empty-dot d1"></span><span class="empty-dot d2"></span><span class="empty-dot d3"></span>${raw(HH.art.itemSvg(artKey || 'box', ''))}</div><h3 class="h3">${title}</h3><p class="muted">${body || ''}</p>${action || ''}</div>`;
  }
  function thumb(l) {
    return html`<div class="thumb">${l && l.photos && l.photos.length ? html`<img src="${l.photos[0]}" alt="" loading="lazy">` : raw(HH.art.listingArt(l || {}))}</div>`;
  }
  function safetyBox() {
    return html`<aside class="safety" aria-label="${t('safetyTitle')}"><strong>${raw(icon('shield'))} ${t('safetyTitle')}</strong>
      <ul><li>${t('safety1')}</li><li>${t('safety2')}</li><li>${t('safety3')}</li><li>${t('safety4')}</li></ul>
      <a href="#safety" class="small">${t('safetyRules')}</a></aside>`;
  }
  function avatar(p, lg) { return html`<span class="avatar ${lg ? 'avatar-lg' : ''}" aria-hidden="true">${HH.initials(p && p.full_name)}</span>`; }
  function sellerCard(p, extra) {
    if (!p) return html`<div class="seller-card"><span class="muted">This student is no longer active.</span></div>`;
    return html`<div class="seller-card">${avatar(p)}<a class="panel-notch" href="#seller-${p.id}" aria-label="${t('viewProfile')}: ${p.full_name}"><span class="notch-btn">${raw(icon('arrowR'))}</span></a>
      <div style="min-width:0;flex:1">
        <a href="#seller-${p.id}" class="h4" style="text-decoration:none">${p.full_name}</a>
        <div class="row" style="gap:6px;margin-top:6px">${p.status === 'approved' ? verifiedBadge() : ''}<span class="badge">${p.school}${p.school_self_selected ? ' · self-selected' : ''}</span></div>
        <div class="small" style="margin-top:6px">${ratingLine(p)} · ${p.deals_done} ${t(p.deals_done === 1 ? 'deal' : 'deals')}</div>
        ${HH.sellerBadges(p).length ? html`<div class="row" style="gap:6px;margin-top:6px">${sellerBadgesHtml(p)}</div>` : ''}
        ${extra || ''}
      </div></div>`;
  }
  function rubricBars(i) {
    return html`<div class="rubric">${HH.RUBRIC.map((r) => html`<div class="rubric-row"><span>${r.en}</span><span>${i ? Number(i[r.id]).toFixed(1) + '/10' : Math.round(r.weight * 100) + '%'}</span>
      <div class="rubric-bar"><span style="width:${i ? Number(i[r.id]) * 10 : r.weight * 100 / 0.3}%"></span></div></div>`)}</div>`;
  }

  // ---------- form helpers ----------
  function formData(form) {
    const o = {};
    new FormData(form).forEach((v, k) => {
      if (k.endsWith('[]')) { const kk = k.slice(0, -2); (o[kk] = o[kk] || []).push(v); }
      else o[k] = typeof v === 'string' ? v : v;
    });
    $$('input[type="checkbox"]', form).forEach((c) => { if (!c.name.endsWith('[]')) o[c.name] = c.checked; });
    return o;
  }
  function fieldError(form, name, msg) {
    const inp = form.querySelector(`[name="${name}"]`);
    if (!inp) return;
    const field = inp.closest('.field') || inp.parentElement;
    let err = field.querySelector('.error');
    if (!msg) { inp.removeAttribute('aria-invalid'); if (err) err.remove(); return; }
    if (!err) { err = document.createElement('span'); err.className = 'error'; err.id = 'err-' + name; field.appendChild(err); }
    err.textContent = msg;
    inp.setAttribute('aria-invalid', 'true');
    inp.setAttribute('aria-describedby', ((inp.getAttribute('aria-describedby') || '').replace('err-' + name, '') + ' err-' + name).trim());
  }
  function clearErrors(form) {
    $$('.error', form).forEach((e) => e.remove());
    $$('[aria-invalid]', form).forEach((e) => e.removeAttribute('aria-invalid'));
    const fe = form.querySelector('.form-error'); if (fe) fe.textContent = '';
  }
  function formError(form, msg) {
    const fe = form.querySelector('.form-error');
    if (fe) { fe.textContent = msg; fe.setAttribute('role', 'alert'); fe.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
    else toast(msg, 'bad');
  }
  function focusFirstError(form) { const el = form.querySelector('[aria-invalid="true"]'); if (el) el.focus(); }
  const options = (list, sel, labelFn) => list.map((x) => {
    const id = typeof x === 'string' ? x : x.id;
    const lbl = labelFn ? labelFn(x) : typeof x === 'string' ? x : HH.lang() === 'ur' && x.ur ? x.ur : x.en;
    return html`<option value="${id}" ${String(sel) === String(id) ? raw('selected') : ''}>${lbl}</option>`;
  });

  // ---------- header / drawer / footer ----------
  function renderHeader(route) {
    const me = state.me;
    const cur = (n) => (route && route.name === n ? raw('aria-current="page"') : '');
    $('#site-header').innerHTML = html`<div class="wrap header-inner">
      <div class="header-left">
        <button class="nav-link" type="button" id="menu-btn" aria-expanded="false" aria-controls="drawer">${raw(icon('menu'))}<span class="hide-sm">${t('menu')}</span></button>
        <a class="nav-link hide-md" href="#browse" ${cur('browse')}>${raw(icon('search'))}${t('browse')}</a>
        <a class="nav-link hide-md hide-lg" href="#donate" ${cur('donate')}>${t('freeItems')}</a>
        <a class="nav-link hide-md hide-lg" href="#wanted" ${cur('wanted')}>${t('wanted')}</a>
      </div>
      <a class="brand" href="#home" aria-label="Hostel Hub360 home">${raw(HH.art.logoMark(40))}
        <span class="brand-text"><span class="brand-name">Hostel Hub360</span><span class="brand-sub">${t('tagline')}</span></span></a>
      <div class="header-right">
        <a class="icon-btn show-md" href="#browse" aria-label="${t('browse')}">${raw(icon('search'))}</a>
        ${me ? html`<a class="icon-btn hide-sm" href="#account/saved" aria-label="${t('saved')} (${state.saved.size})">${raw(icon('heart'))}${state.saved.size ? html`<span class="count">${state.saved.size}</span>` : ''}</a>
          <a class="icon-btn" href="#account/alerts" aria-label="${t('alerts')}${state.unread ? ', ' + state.unread + ' unread' : ''}">${raw(icon('bell'))}${state.unread ? html`<span class="count">${state.unread > 9 ? '9+' : state.unread}</span>` : ''}</a>
          ${me.is_admin ? html`<a class="icon-btn hide-sm" href="#team" aria-label="${t('team')}" ${cur('team')}>${raw(icon('shield'))}</a>` : ''}
          <a class="icon-btn" href="#account" aria-label="${t('account')}" ${cur('account')}>${raw(icon('user'))}</a>`
        : html`<a class="nav-link hide-sm" href="#sign-in" ${cur('sign-in')}>${t('signIn')}</a>
          <a class="icon-btn show-sm" href="#sign-in" aria-label="${t('signIn')}">${raw(icon('user'))}</a>`}
        <a class="btn btn-sm btn-amber header-cta hide-sm" href="#sell">${raw(icon('plus'))}${t('listItem')}</a>
        <a class="icon-btn show-sm" href="#sell" aria-label="${t('listItem')}">${raw(icon('plus'))}</a>
      </div></div>`;
    $('#menu-btn').addEventListener('click', openDrawer);
  }

  function openDrawer() {
    const d = $('#drawer');
    const me = state.me;
    const dark = document.documentElement.dataset.theme === 'dark';
    d.innerHTML = html`<div class="drawer-backdrop" data-close></div>
      <nav class="drawer-panel" aria-label="${t('menu')}" role="dialog" aria-modal="true">
        <div class="drawer-head"><a class="brand" href="#home">${raw(HH.art.logoMark(34))}<span class="brand-name">Hostel Hub360</span></a>
          <button class="icon-btn" type="button" data-close aria-label="${t('close')}">${raw(icon('close'))}</button></div>
        <div class="drawer-section"><ul class="drawer-links">
          <li><a href="#browse">${t('allItems')} ${raw(icon('arrowR', 'flip-rtl'))}</a></li>
          <li><a href="#browse?type=sell">${t('forSale')} ${raw(icon('arrowR', 'flip-rtl'))}</a></li>
          <li><a href="#browse?type=exchange">${t('exchange')} ${raw(icon('arrowR', 'flip-rtl'))}</a></li>
          <li><a href="#donate">${t('freeItems')} ${raw(icon('arrowR', 'flip-rtl'))}</a></li>
          <li><a href="#browse?verified=1">${t('verifiedRated')} ${raw(icon('arrowR', 'flip-rtl'))}</a></li>
          <li><a href="#wanted">${t('wanted')} ${raw(icon('arrowR', 'flip-rtl'))}</a></li>
          ${state.settings.moving_out_mode ? html`<li><a href="#moving-out">${t('movingTitle')} ${raw(icon('arrowR', 'flip-rtl'))}</a></li>` : ''}
        </ul></div>
        <div class="drawer-section"><span class="eyebrow">${t('category')}</span>
          <div class="drawer-cats">${HH.CATEGORIES.map((c) => html`<a href="#browse?cat=${c.id}">${raw(HH.art.categoryArt(c.id))}<span>${HH.lang() === 'ur' ? c.ur : c.en}</span></a>`)}</div></div>
        <div class="drawer-section"><ul class="drawer-links">
          ${me ? html`<li><a href="#account">${t('account')} ${raw(icon('user'))}</a></li>${me.is_admin ? html`<li><a href="#team">${t('team')} ${raw(icon('shield'))}</a></li>` : ''}`
            : html`<li><a href="#sign-in">${t('signIn')} ${raw(icon('user'))}</a></li><li><a href="#join">${t('join')} ${raw(icon('plus'))}</a></li>`}
          <li><a href="#sell">${t('listItem')} ${raw(icon('plus'))}</a></li>
          <li><a href="#how">${t('how')} ${raw(icon('info'))}</a></li>
        </ul></div>
        <div class="drawer-section drawer-tools">
          <button class="btn btn-ghost btn-sm" type="button" data-theme-toggle>${raw(icon(dark ? 'sun' : 'moon'))}${dark ? t('lightMode') : t('darkMode')}</button>
          <button class="btn btn-ghost btn-sm" type="button" data-lang-toggle lang="${HH.lang() === 'ur' ? 'en' : 'ur'}">${raw(icon('globe'))}${t('language')}</button>
          ${HH.installPrompt ? html`<button class="btn btn-ghost btn-sm" type="button" data-install>${raw(icon('install'))}${t('install')}</button>` : ''}
        </div>
      </nav>`;
    d.hidden = false;
    document.body.style.overflow = 'hidden';
    $('#menu-btn').setAttribute('aria-expanded', 'true');
    const panel = $('.drawer-panel', d);
    const focusables = () => $$('a,button', panel);
    focusables()[1].focus();
    const onKey = (e) => {
      if (e.key === 'Escape') closeDrawer();
      if (e.key === 'Tab') {
        const f = focusables(), first = f[0], last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    };
    d._onKey = onKey;
    document.addEventListener('keydown', onKey);
    d.onclick = (e) => {
      if (e.target.closest('[data-close]') || e.target.closest('a')) closeDrawer();
    };
  }
  function closeDrawer() {
    const d = $('#drawer');
    if (d.hidden) return;
    d.hidden = true; d.innerHTML = '';
    document.body.style.overflow = '';
    if (d._onKey) document.removeEventListener('keydown', d._onKey);
    const b = $('#menu-btn'); if (b) { b.setAttribute('aria-expanded', 'false'); b.focus({ preventScroll: true }); }
  }

  function renderFooter() {
    $('#site-footer').innerHTML = html`<div class="wrap">
      <div class="footer-top">
        <div><a class="brand" href="#home">${raw(HH.art.logoMark(40))}<span class="brand-name" style="font-size:22px">Hostel Hub360</span></a>
          <p>${t('footerBlurb')}</p>
          <div class="row" style="margin-top:18px">
            <button class="btn btn-light btn-ghost btn-sm" type="button" data-theme-toggle>${raw(icon('moon'))}${t('theme')}</button>
            <button class="btn btn-light btn-ghost btn-sm" type="button" data-lang-toggle lang="${HH.lang() === 'ur' ? 'en' : 'ur'}">${raw(icon('globe'))}${t('language')}</button>
          </div></div>
        <div class="footer-col"><h2>${t('shop')}</h2><ul>
          <li><a href="#browse">${t('allItems')}</a></li><li><a href="#browse?type=sell">${t('forSale')}</a></li>
          <li><a href="#browse?type=exchange">${t('exchange')}</a></li><li><a href="#donate">${t('freeItems')}</a></li>
          <li><a href="#wanted">${t('wanted')}</a></li></ul></div>
        <div class="footer-col"><h2>${t('hub')}</h2><ul>
          <li><a href="#how">${t('how')}</a></li><li><a href="#how/trust">${t('trust')}</a></li>
          <li><a href="#sell">${t('listItem')}</a></li><li><a href="#account">${t('account')}</a></li>
          <li><a href="#prohibited">${t('prohibited')}</a></li></ul></div>
        <div class="footer-col"><h2>Team</h2><ul>
          <li><a href="#team-sign-in">${t('teamSignIn')}</a></li><li><a href="#how/desks">${t('helpDesks')}</a></li>
          <li><a href="#safety">${t('safetyRules')}</a></li><li><a href="#terms">${t('terms')}</a></li><li><a href="#privacy">${t('privacy')}</a></li></ul></div>
      </div>
      <div class="footer-word" aria-hidden="true"><svg viewBox="0 0 1000 118" preserveAspectRatio="xMidYMid meet" focusable="false"><defs><pattern id="ftopo" patternUnits="userSpaceOnUse" width="420" height="420"><rect width="420" height="420" fill="#F4F1DE" fill-opacity=".05"/><image href="img/topo-light.svg" width="420" height="420" preserveAspectRatio="none"/></pattern></defs><text x="0" y="104" textLength="1000" lengthAdjust="spacingAndGlyphs" fill="url(#ftopo)" stroke="#F4F1DE" stroke-opacity=".22" stroke-width="1.2">HOSTEL HUB360</text></svg></div>
      <div class="to-top-row"><button class="to-top" type="button" id="to-top" aria-label="Back to top">${raw(icon('arrowR'))}</button></div>
      <div class="footer-bottom"><span>© ${new Date().getFullYear()} Hostel Hub360. ${t('footNote')}</span><span>${t('footPay')}</span></div>
    </div>`;
  }

  document.addEventListener('click', (e) => {
    if (e.target.closest && e.target.closest('#to-top')) {
      window.scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
      const m = document.getElementById('main'); if (m) m.focus({ preventScroll: true });
    }
  });

  function renderBanner() {
    const slot = $('#banner-slot');
    const s = state.settings;
    if (s.moving_out_mode) {
      slot.innerHTML = html`<div class="announce moving"><strong>${t('movingTitle')}</strong> ${s.moving_out_message || ''} <a href="#moving-out">${t('movingCta')} →</a></div>`;
    } else {
      slot.innerHTML = html`<div class="announce">${raw(icon('shieldCheck', 'tiny-ic'))} Every listing is checked by our student team · <a href="#how/trust">${t('trust')}</a></div>`;
    }
    const ic = slot.querySelector('.tiny-ic'); if (ic) { ic.style.display = 'inline'; ic.style.verticalAlign = '-4px'; ic.setAttribute('width', 16); }
  }

  Object.assign(HH, {
    photoViewer,
    $, $$, toast, errorToast, busy, modal, confirmDialog, promptDialog, statusBadge, verifiedBadge, stars, ratingLine,
    sellerBadgesHtml, typeTag, media, card, skeletonCards, empty, thumb, safetyBox, avatar, sellerCard, rubricBars,
    formData, fieldError, clearErrors, formError, focusFirstError, options, renderHeader, openDrawer, closeDrawer,
    renderFooter, renderBanner
  });
})();
