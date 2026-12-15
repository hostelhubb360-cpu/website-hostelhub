/* Hostel Hub360 — public pages */
(function () {

  function heroTitleHtml() {
    const s = String(t('heroTitle'));
    const m = s.match(/^(.*?[.۔]\s+)(.+)$/);
    if (!m) return HH.esc(s);
    return HH.esc(m[1]) + '<span class="hl">' + HH.esc(m[2]) + '</span>';
  }
  'use strict';
  const HH = (window.HH = window.HH || {});
  const { html, raw, t, icon, state, $, $$ } = HH;
  const V = (HH.views = HH.views || {});
  const api = () => HH.api;
  const catName = (id) => HH.label(HH.CATEGORIES, id);

  // ================================================================ HOME
  V.home = async function (route, main) {
    const s = state.settings;
    main.innerHTML = html`
      <section class="hero" aria-labelledby="hero-title">
        <div class="wrap hero-inner">
          <div>
            <p class="eyebrow">${t('tagline')} · H-12 · H-13 · G-11</p>
            <h1 class="display" id="hero-title">${raw(heroTitleHtml())}</h1>
            <p class="lead">${t('heroLead')}</p>
            <form class="hero-search" role="search" id="hero-search">
              <label class="sr-only" for="hero-q">${t('search')}</label>
              <input id="hero-q" name="q" type="search" placeholder="${t('searchPh')}" autocomplete="off">
              <button class="btn btn-amber" type="submit">${raw(icon('search'))}<span class="hide-sm">${t('search')}</span></button>
            </form>
            <div class="hero-quick">
              <a class="chip" href="#browse?type=sell"><span class="type-dot"></span>${t('forSale')}</a>
              <a class="chip" href="#browse?type=exchange"><span class="type-dot exchange"></span>${t('exchange')}</a>
              <a class="chip" href="#donate"><span class="type-dot donate"></span>${t('freeItems')}</a>
              <a class="chip" href="#browse?verified=1"><span class="vmark">${raw(icon('shieldCheck'))}</span>${t('verifiedRated')}</a>
            </div>
            <div class="row" style="margin-top:26px">
              <a class="btn btn-amber" href="#browse">${t('browseItems')} ${raw(icon('arrowR', 'flip-rtl'))}</a>
              <a class="btn btn-ghost" href="#sell">${t('listItem')}</a>
            </div>
          </div>
          <div class="hero-art-wrap">${raw(HH.art.heroSvg())}
            <span class="hero-tag t1" aria-hidden="true">PKR 1,800</span>
            <span class="hero-tag t2" aria-hidden="true">${t('free')}</span>
            <span class="hero-tag t3" aria-hidden="true">⇄ ${t('exchange')}</span>
          </div>
          <a class="panel-notch" href="#browse" aria-label="${t('browseItems')}"><span class="notch-btn">${raw(icon('arrowR'))}</span></a>
        </div>
      </section>

      <nav class="marquee" aria-label="${t('category')}"><div class="marquee-track">
        ${[0, 1].map((k) => html`<div class="row" style="flex-wrap:nowrap;gap:0" ${k ? raw('aria-hidden="true"') : ''}>${HH.CATEGORIES.map((c) => html`<a href="#browse?cat=${c.id}" ${k ? raw('tabindex="-1"') : ''}>${HH.lang() === 'ur' ? c.ur : c.en}</a>`)}</div>`)}
      </div></nav>

      ${s.moving_out_mode ? html`<section class="section band-sand" aria-labelledby="mo-t"><div class="wrap">
        <div class="section-head"><div><p class="eyebrow">Semester end</p><h2 class="h2" id="mo-t">${t('movingTitle')}</h2>
          <p class="lead">${s.moving_out_message || ''} List your mattress, cooler, kettle and more in one go.</p></div>
          <div class="row"><a class="btn" href="#moving-out">${raw(icon('list'))}${t('movingCta')}</a><a class="arrow-link" href="#browse?moving=1">See moving-out items ${raw(icon('arrowR'))}</a></div></div>
        <div class="grid" id="home-moving">${HH.skeletonCards(4)}</div></div></section>` : ''}

      <section class="section" aria-labelledby="fresh-t"><div class="wrap">
        <div class="section-head"><h2 class="h2" id="fresh-t">${t('fresh')}</h2><a class="arrow-link" href="#browse">${t('viewAll')} ${raw(icon('arrowR'))}</a></div>
        <div class="grid" id="home-fresh">${HH.skeletonCards(8)}</div></div></section>

      <section class="section" style="padding-top:0" aria-labelledby="cat-t"><div class="wrap">
        <div class="section-head"><h2 class="h2" id="cat-t">${t('shopByCategory')}</h2></div>
        <div class="cat-grid">${HH.CATEGORIES.map((c) => html`<a class="cat-tile" href="#browse?cat=${c.id}">${raw(HH.art.categoryArt(c.id))}<span>${HH.lang() === 'ur' ? c.ur : c.en}</span></a>`)}</div>
      </div></section>

      <section class="section band-dark" aria-labelledby="checks-t" id="trust"><div class="wrap">
        <div class="section-head"><div><h2 class="h2" id="checks-t">${t('checksTitle')}</h2><p class="lead" style="color:#D4C4A8">${t('checksLead')}</p></div></div>
        <div class="checks">
          <div><span class="vtag">${raw(icon('shieldCheck'))}${t('c1tag')}</span><h3 class="h3">${t('c1t')}</h3><p>${t('c1b')}</p></div>
          <div><span class="vtag">${raw(icon('check'))}${t('c2tag')}</span><h3 class="h3">${t('c2t')}</h3><p>${t('c2b')}</p></div>
          <div><span class="vtag">${raw(icon('shield'))}${t('c3tag')}</span><h3 class="h3">${t('c3t')}</h3><p>${t('c3b')}</p>${HH.rubricBars(null)}</div>
        </div>
        <a class="btn btn-light btn-ghost" href="#browse?verified=1" style="margin-top:36px">${t('seeVerified')} ${raw(icon('arrowR', 'flip-rtl'))}</a>
      </div></section>

      <section class="section band-sand" aria-labelledby="wanted-t"><div class="wrap">
        <div class="section-head"><div><h2 class="h2" id="wanted-t">${t('wantedTitle')}</h2><p class="lead">${t('wantedLead')}</p></div>
          <div class="row"><a class="btn btn-ghost" href="#wanted?post=1">${raw(icon('plus'))}${t('postWanted')}</a><a class="arrow-link" href="#wanted">${t('allWanted')} ${raw(icon('arrowR'))}</a></div></div>
        <div class="wanted-list" id="home-wanted"></div></div></section>

      <section class="section" aria-labelledby="how-t"><div class="wrap">
        <div class="section-head"><h2 class="h2" id="how-t">${t('howTitle')}</h2><a class="arrow-link" href="#how">${t('fullGuide')} ${raw(icon('arrowR'))}</a></div>
        ${steps()}</div></section>

      <section class="section band-sand" aria-labelledby="desk-t"><div class="wrap">${desks('desk-t')}</div></section>`;

    $('#hero-search').addEventListener('submit', (e) => {
      e.preventDefault();
      location.hash = '#browse' + HH.buildQuery({ q: $('#hero-q').value.trim() });
    });

    const fill = async (id, filters, n) => {
      const el = $('#' + id); if (!el) return;
      try {
        const r = await api().search(filters, { limit: n });
        el.innerHTML = r.items.length ? r.items.map((l) => HH.card(l)).join('') : HH.empty('Nothing here yet', 'Be the first to list something.', html`<a class="btn" href="#sell">${t('listItem')}</a>`).toString();
        if (!r.items.length) el.style.display = 'block';
      } catch (e) { el.innerHTML = ''; HH.errorToast(e); }
    };
    fill('home-fresh', {}, 8);
    if (s.moving_out_mode) fill('home-moving', { moving_out: true }, 4);
    api().wantedList().then((ws) => {
      const el = $('#home-wanted'); if (!el) return;
      el.innerHTML = ws.slice(0, 3).map(wantedCard).join('') || '<p class="muted">No wanted posts yet.</p>';
    }).catch(() => {});
    return 'Hostel Hub360 — NUST student marketplace';
  };

  function steps() {
    return html`<ol class="steps" style="list-style:none;padding:0;margin:0">
      ${[['s1t', 's1b'], ['s2t', 's2b'], ['s3t', 's3b'], ['s4t', 's4b']].map(([a, b], i) => html`<li class="step"><span class="step-n" aria-hidden="true">0${i + 1}</span><h3 class="h4">${t(a)}</h3><p>${t(b)}</p></li>`)}
    </ol>`;
  }
  function desks(id) {
    return html`<div class="desks"><div><h2 class="h2" id="${id}">${t('findUs')}</h2><p class="lead" style="margin-top:16px">${t('findUsLead')}</p></div>
      <ul class="desk-list">${HH.HELP_DESKS.map((d) => html`<li><strong>${d.place}</strong><span class="muted">${d.when}</span></li>`)}</ul></div>`;
  }
  function wantedCard(w) {
    return html`<article class="wanted-card"><div class="spread"><span class="badge">${catName(w.category)}</span>${w.max_price ? html`<span class="price">Up to ${HH.pkr(w.max_price)}</span>` : ''}</div>
      <h3 class="h4">${w.title}</h3>${w.details ? html`<p class="small muted mt0" style="margin:0">${w.details}</p>` : ''}
      <div class="small">${w.user ? html`<a href="#seller-${w.user.id}">${w.user.full_name}</a> · ${w.user.school}` : ''} · ${HH.timeAgo(w.created_at)}</div>
      <div><button class="btn btn-sm btn-ghost" type="button" data-reply-wanted="${w.id}" data-title="${w.title}">${raw(icon('send'))}I have this</button></div></article>`.toString();
  }
  HH.wantedCard = wantedCard;

  // ================================================================ BROWSE
  V.browse = async function (route, main) {
    const q = route.query;
    const f = {
      q: q.q || '', type: q.type || '', category: q.cat || '', area: q.area || '', max_price: q.max || '',
      verified_only: q.verified === '1', sort: q.sort || 'newest', moving_out: q.moving === '1'
    };
    const PAGE = 12;
    let offset = 0;
    const title = f.category ? catName(f.category) : f.type ? HH.label(HH.TYPES, f.type) : f.verified_only ? t('verifiedRated') : f.moving_out ? t('movingTitle') : t('allItems');
    const typeOpts = [['', t('any')], ['sell', t('forSale')], ['exchange', t('exchange')], ['donate', t('free')]];
    main.innerHTML = html`
      <div class="page-head"><div class="wrap"><nav class="crumbs" aria-label="Breadcrumb"><a href="#home">Home</a><span>/</span><span>${t('browse')}</span></nav>
        <h1 class="h1" id="browse-title">${title}</h1></div></div>
      <div class="wrap">
        <div class="browse-bar">
          <form class="browse-search" role="search" id="b-search">
            <label class="sr-only" for="b-q">${t('search')}</label>
            <input class="input" id="b-q" type="search" value="${f.q}" placeholder="${t('searchPh')}">
            <button class="btn" type="submit" aria-label="${t('search')}">${raw(icon('search'))}</button>
          </form>
          <div class="row">
            <button class="btn btn-ghost btn-sm filters-toggle" type="button" id="b-filters-btn" aria-expanded="false" aria-controls="b-filters">${raw(icon('filter'))}${t('filters')}<span id="b-fcount"></span></button>
            <label class="sr-only" for="b-sort">${t('sort')}</label>
            <select class="input" id="b-sort" style="min-height:40px;width:auto;font-size:14px">
              ${HH.options([{ id: 'newest', en: t('newest') }, { id: 'price_asc', en: t('priceLow') }, { id: 'price_desc', en: t('priceHigh') }, { id: 'score', en: t('bestScore') }], f.sort)}
            </select>
          </div>
        </div>
        <div class="split" style="padding-block:24px 72px">
          <div class="filters-wrap" id="b-filters">
            <form class="filters" id="b-form" aria-label="${t('filters')}">
              <div class="spread show-md"><h2 class="h3">${t('filters')}</h2><button class="icon-btn" type="button" data-close-filters aria-label="${t('close')}">${raw(icon('close'))}</button></div>
              <fieldset><legend class="eyebrow">${t('type')}</legend><div class="filter-list">
                ${typeOpts.map(([v, l]) => html`<label><input type="radio" name="type" value="${v}" ${f.type === v ? raw('checked') : ''}> ${l}</label>`)}</div></fieldset>
              <div class="field"><label class="eyebrow" for="b-cat">${t('category')}</label>
                <select class="input" id="b-cat" name="category"><option value="">${t('any')}</option>${HH.options(HH.CATEGORIES, f.category)}</select></div>
              <div class="field"><label class="eyebrow" for="b-area">${t('area')}</label>
                <select class="input" id="b-area" name="area"><option value="">${t('any')}</option>${HH.options(HH.AREAS, f.area)}</select></div>
              <div class="field"><label class="eyebrow" for="b-max">${t('maxPrice')}</label>
                <input class="input" id="b-max" name="max_price" type="number" inputmode="numeric" min="0" step="100" value="${f.max_price}" placeholder="e.g. 5000"></div>
              <label class="check"><input type="checkbox" name="verified_only" ${f.verified_only ? raw('checked') : ''}> <span class="vmark">${raw(icon('shieldCheck'))}</span>${t('verifiedOnly')}</label>
              <label class="check"><input type="checkbox" name="moving_out" ${f.moving_out ? raw('checked') : ''}> Moving-out items</label>
              <div class="row"><button class="btn btn-ghost btn-sm" type="button" id="b-clear">${t('clearAll')}</button>
                <button class="btn btn-sm" type="button" id="b-save-search">${raw(icon('bell'))}${t('saveSearch')}</button></div>
            </form>
            <div class="filters-close"><button class="btn btn-block" type="button" data-close-filters>${t('showResults')}</button></div>
          </div>
          <div>
            <p class="results-meta" id="b-meta" aria-live="polite"></p>
            <div class="grid cols-3" id="b-grid">${HH.skeletonCards(9)}</div>
            <div class="load-more"><button class="btn btn-ghost" type="button" id="b-more" hidden>${t('loadMore')}</button></div>
          </div>
        </div>
      </div>`;

    const grid = $('#b-grid'), more = $('#b-more'), meta = $('#b-meta');
    let loaded = 0;
    const countActive = () => ['type', 'category', 'area', 'max_price'].filter((k) => f[k]).length + (f.verified_only ? 1 : 0) + (f.moving_out ? 1 : 0);
    function syncUrl() {
      const qs = HH.buildQuery({ q: f.q, type: f.type, cat: f.category, area: f.area, max: f.max_price, verified: f.verified_only, moving: f.moving_out, sort: f.sort === 'newest' ? '' : f.sort });
      history.replaceState(null, '', '#browse' + qs);
      const n = countActive();
      $('#b-fcount').textContent = n ? ' (' + n + ')' : '';
      $('#browse-title').textContent = f.category ? catName(f.category) : f.type ? HH.label(HH.TYPES, f.type) : f.verified_only ? t('verifiedRated') : f.moving_out ? t('movingTitle') : f.q ? '“' + f.q + '”' : t('allItems');
    }
    async function load(reset) {
      if (reset) { offset = 0; loaded = 0; grid.innerHTML = HH.skeletonCards(6); grid.style.display = ''; }
      more.hidden = true;
      try {
        const r = await HH.busy(reset ? null : more, () => api().search(f, { offset, limit: PAGE }));
        if (reset) grid.innerHTML = '';
        grid.insertAdjacentHTML('beforeend', r.items.map((l) => HH.card(l)).join(''));
        offset += r.items.length; loaded += r.items.length;
        more.hidden = !r.hasMore;
        if (!loaded) {
          grid.style.display = 'block';
          grid.innerHTML = HH.empty(t('noResults'), t('noResultsBody'), html`<button class="btn" type="button" data-save-search>${raw(icon('bell'))}${t('saveSearch')}</button>`, 'box').toString();
        }
        meta.textContent = loaded ? (r.hasMore ? 'Showing ' + loaded + ' items' : t('results', { n: loaded })) : '';
        if (!reset && r.items.length) { const firstNew = grid.children[loaded - r.items.length]; const a = firstNew && firstNew.querySelector('a'); if (a) a.focus(); }
      } catch (e) { HH.errorToast(e); grid.innerHTML = ''; }
    }
    const apply = () => { syncUrl(); load(true); };
    $('#b-search').addEventListener('submit', (e) => { e.preventDefault(); f.q = $('#b-q').value.trim(); apply(); });
    $('#b-sort').addEventListener('change', (e) => { f.sort = e.target.value; apply(); });
    const form = $('#b-form');
    form.addEventListener('change', () => {
      const d = HH.formData(form);
      Object.assign(f, { type: d.type || '', category: d.category || '', area: d.area || '', max_price: d.max_price || '', verified_only: !!d.verified_only, moving_out: !!d.moving_out });
      apply();
    });
    $('#b-max').addEventListener('input', HH.debounce(() => form.dispatchEvent(new Event('change')), 600));
    $('#b-clear').addEventListener('click', () => { location.hash = '#browse'; });
    more.addEventListener('click', () => load(false));
    const fw = $('#b-filters'), fb = $('#b-filters-btn');
    fb.addEventListener('click', () => { fw.classList.add('open'); fb.setAttribute('aria-expanded', 'true'); document.body.style.overflow = 'hidden'; const x = fw.querySelector('input,select'); if (x) x.focus(); });
    fw.addEventListener('click', (e) => { if (e.target.closest('[data-close-filters]')) { fw.classList.remove('open'); fb.setAttribute('aria-expanded', 'false'); document.body.style.overflow = ''; fb.focus(); } });
    fw.addEventListener('keydown', (e) => { if (e.key === 'Escape' && fw.classList.contains('open')) fw.querySelector('[data-close-filters]').click(); });
    const saveSearch = async () => {
      if (!state.me) { location.hash = '#sign-in?next=' + encodeURIComponent('browse'); return; }
      const name = await HH.promptDialog(t('saveSearch'), 'Name this search', { value: f.q || (f.category ? catName(f.category) : 'My search'), ok: 'Save and alert me', hint: 'We will e-mail you and show an alert when a matching item is listed.' });
      if (name == null) return;
      try { await api().createSavedSearch(Object.assign({ name }, f)); HH.toast('Search saved. You will get an alert for new matches.', 'ok'); } catch (e) { HH.errorToast(e); }
    };
    $('#b-save-search').addEventListener('click', saveSearch);
    grid.addEventListener('click', (e) => { if (e.target.closest('[data-save-search]')) saveSearch(); });
    syncUrl();
    await load(true);
    return t('browse') + ' — Hostel Hub360';
  };

  // ================================================================ ITEM
  V.item = async function (route, main) {
    const l = await api().getListing(route.arg);
    if (!l) { V.notFound(route, main, 'This item is not available', 'It may have been sold, removed, or is still waiting for approval.'); return 'Not found'; }
    const me = state.me;
    const own = me && me.id === l.seller_id;
    const ds = HH.displayStatus(l);
    const openReq = me && !own ? await api().openRequestFor(l.id).catch(() => null) : null;
    const photos = l.photos || [];
    const saved = state.saved.has(l.id);
    const ins = l.inspection;

    let action;
    if (own) {
      action = html`<div class="notice">${raw(icon('info'))}<div><p class="mt0"><strong>This is your listing.</strong> Status: ${HH.statusBadge(HH.LISTING_STATUS, ds)}</p>
        ${l.admin_note ? html`<p><em>Team note:</em> ${l.admin_note}</p>` : ''}
        <div class="row">${l.status === 'payment' ? html`<a class="btn btn-sm" href="#pay-${l.id}">${raw(icon('tag'))}Pay to publish</a>` : ''}<a class="btn btn-sm ${l.status === 'payment' ? 'btn-ghost' : ''}" href="#edit-${l.id}">${raw(icon('edit'))}Edit</a><a class="btn btn-sm btn-ghost" href="#account/listings">Manage</a></div></div></div>`;
    } else if (ds !== 'live') {
      action = html`<div class="notice">${raw(icon('info'))}<p>This item is ${HH.LISTING_STATUS[ds].en.toLowerCase()}.</p></div>`;
    } else if (openReq) {
      action = html`<div class="notice notice-ok">${raw(icon('check'))}<div><p class="mt0">You sent a request — ${HH.statusBadge(HH.REQUEST_STATUS, openReq.status)}</p>
        <div class="row">${openReq.status === 'accepted' ? html`<a class="btn btn-sm" href="#chat-${openReq.id}">${raw(icon('chat'))}Open chat</a>` : ''}<a class="btn btn-sm btn-ghost" href="#account/sent">Requests sent</a></div></div></div>`;
    } else if (l.reserved) {
      action = html`<div class="notice notice-warn">${raw(icon('clock'))}<p>Reserved — a deal is in progress. Save it in case it becomes available again.</p></div>`;
    } else {
      action = html`<button class="btn btn-block" type="button" id="req-btn">${raw(icon('send'))}${l.type === 'sell' ? 'Make an offer' : l.type === 'exchange' ? 'Offer an exchange' : 'Request this item'}</button>`;
    }

    main.innerHTML = html`<div class="wrap">
      <nav class="crumbs" aria-label="Breadcrumb" style="padding-top:22px"><a href="#home">Home</a><span>/</span><a href="#browse?cat=${l.category}">${catName(l.category)}</a><span>/</span><span aria-current="page">${l.title}</span></nav>
      <div class="item-layout">
        <div>
          <div class="gallery-main" id="g-main">${photos.length ? html`<button class="gallery-zoom" type="button" id="g-zoom" aria-label="View photo full size"><img src="${photos[0]}" alt="Photo 1 of ${l.title}"><span class="zoom-hint" aria-hidden="true">${raw(icon('search'))} Tap to enlarge</span></button>` : raw(HH.art.listingArt(l))}</div>
          ${photos.length > 1 ? html`<div class="thumbs" role="group" aria-label="Photos">${photos.map((p, i) => html`<button type="button" data-photo="${i}" aria-current="${i === 0}" aria-label="Show photo ${i + 1}"><img src="${p}" alt=""></button>`)}</div>` : ''}
          ${l.description ? html`<div style="margin-top:28px"><h2 class="h4" style="margin-bottom:10px">Description</h2><p class="break" style="white-space:pre-line">${l.description}</p></div>` : ''}
          ${l.is_bundle ? html`<div style="margin-top:22px"><h2 class="h4" style="margin-bottom:10px">${t('bundleOf', { n: l.bundle_items.length })}</h2><ul class="bundle-list">${l.bundle_items.map((b) => html`<li>${b}</li>`)}</ul></div>` : ''}
        </div>
        <div class="item-info">
          <div>
            <div class="row" style="gap:6px;margin-bottom:12px">${HH.typeTag(l)}${l.reserved ? html`<span class="badge badge-dark">${t('reserved')}</span>` : ''}${l.moving_out ? html`<span class="badge">Moving out</span>` : ''}</div>
            <h1 class="h2" style="font-size:clamp(1.5rem,3.4vw,2.4rem)">${l.title}</h1>
            <p class="item-price" style="margin:14px 0 0">${HH.priceLabel(l)}</p>
            ${l.type === 'exchange' ? html`<p class="muted" style="margin-top:8px">${t('exchangeFor')}: <strong style="color:var(--ink)">${l.exchange_for}</strong></p>` : ''}
          </div>
          ${l.score != null ? html`<div class="score-pill">${raw(icon('shieldCheck'))}<span>${t('verifiedRated')}</span><strong>${Number(l.score).toFixed(1)}</strong><span>/10</span>${l.sterilised ? html`<span class="badge badge-verified">${t('sterilised')}</span>` : ''}</div>` : ''}
          ${action}
          <div class="row">
            <button class="btn btn-ghost btn-sm" type="button" data-save="${l.id}" aria-pressed="${saved}">${raw(icon('heart'))}<span>${saved ? t('unsave') : t('save')}</span></button>
            <button class="btn btn-ghost btn-sm" type="button" id="share-btn">${raw(icon('upload'))}Share</button>
            ${!own ? html`<button class="btn btn-ghost btn-sm" type="button" id="report-btn">${raw(icon('flag'))}${t('report')}</button>` : ''}
          </div>
          <dl class="facts">
            <dt>${t('condition')}</dt><dd>${HH.label(HH.CONDITIONS, l.condition)}</dd>
            <dt>${t('category')}</dt><dd><a href="#browse?cat=${l.category}">${catName(l.category)}</a></dd>
            <dt>${t('area')}</dt><dd>${l.area}</dd>
            <dt>${t('pickup')}</dt><dd>${raw(icon('pin', 'tiny-ic'))} ${l.pickup_point}</dd>
            <dt>${t('listed')}</dt><dd>${HH.fmtDate(l.approved_at || l.created_at)}${ds === 'live' ? html` <span class="muted">· shows for ${Math.max(0, HH.daysLeft(l.expires_at))} more days</span>` : ''}</dd>
          </dl>
          <div><h2 class="eyebrow" style="margin-bottom:10px">${t('seller')}</h2>${HH.sellerCard(l.seller, html`<a class="small" href="#seller-${l.seller_id}">${t('viewProfile')} →</a>`)}</div>
          ${ins ? html`<div class="panel-flat" style="color:var(--verified)"><div class="spread" style="margin-bottom:12px"><h2 class="h4" style="color:var(--ink)">${t('inspection')}</h2><span class="small muted">${HH.fmtDate(ins.inspected_at)}</span></div>
            ${HH.rubricBars(ins)}${ins.notes ? html`<p class="small" style="color:var(--ink);margin:12px 0 0">“${ins.notes}”</p>` : ''}</div>` : ''}
          ${HH.safetyBox()}
        </div>
      </div>
      ${!own && ds === 'live' && !openReq && !l.reserved ? html`<div class="item-sticky" id="item-sticky"><div><span class="small muted">${catName(l.category)}</span><strong>${HH.priceLabel(l)}</strong></div><button class="btn btn-amber" type="button" id="req-btn-2">${raw(icon('send'))}${l.type === 'sell' ? 'Make an offer' : l.type === 'exchange' ? 'Offer exchange' : 'Request'}</button></div>` : ''}
      <section class="section" style="padding-top:0" aria-labelledby="sim-t"><div class="section-head"><h2 class="h3" id="sim-t">More in ${catName(l.category)}</h2><a class="arrow-link" href="#browse?cat=${l.category}">${t('viewAll')} ${raw(icon('arrowR'))}</a></div><div class="grid" id="similar"></div></section>
    </div>`;
    $$('.tiny-ic', main).forEach((i) => { i.style.display = 'inline'; i.style.verticalAlign = '-4px'; i.setAttribute('width', 16); });

    let cur = 0;
    const zoom = $('#g-zoom');
    if (zoom) zoom.addEventListener('click', () => HH.photoViewer(photos, cur, l.title));
    $$('[data-photo]', main).forEach((b) => b.addEventListener('click', () => {
      const i = Number(b.dataset.photo); cur = i;
      const img = $('#g-zoom img'); img.src = photos[i]; img.alt = 'Photo ' + (i + 1) + ' of ' + l.title;
      $$('[data-photo]', main).forEach((x) => x.setAttribute('aria-current', String(x === b)));
    }));
    $('#share-btn').addEventListener('click', async () => {
      const url = location.href;
      try {
        if (navigator.share) await navigator.share({ title: l.title, text: l.title + ' — ' + HH.priceLabel(l) + ' on Hostel Hub360', url });
        else { await navigator.clipboard.writeText(url); HH.toast('Link copied.', 'ok'); }
      } catch (e) { /* cancelled */ }
    });
    const rb = $('#report-btn'); if (rb) rb.addEventListener('click', () => HH.reportDialog({ listing_id: l.id, title: l.title }));
    const qb = $('#req-btn'); if (qb) qb.addEventListener('click', () => requestDialog(l));
    const qb2 = $('#req-btn-2'); if (qb2) qb2.addEventListener('click', () => requestDialog(l));
    if (qb && $('#item-sticky')) { const st = $('#item-sticky'); let raf = 0; const upd = () => { raf = 0; const b = document.getElementById('req-btn'); if (!b || !st.isConnected) return; st.classList.toggle('show', b.getBoundingClientRect().bottom < 0); }; const on = () => { if (!raf) raf = requestAnimationFrame(upd); }; addEventListener('scroll', on, { passive: true }); HH.onLeave(() => removeEventListener('scroll', on)); upd(); }
    api().search({ category: l.category }, { limit: 5 }).then((r) => {
      const el = $('#similar'); if (!el) return;
      const items = r.items.filter((x) => x.id !== l.id).slice(0, 4);
      el.innerHTML = items.map((x) => HH.card(x)).join('');
      if (!items.length) el.closest('section').remove();
    }).catch(() => {});
    return l.title + ' — Hostel Hub360';
  };

  async function requestDialog(l) {
    const me = state.me;
    if (!me) { location.hash = '#sign-in?next=' + encodeURIComponent('item-' + l.id); return; }
    if (me.status !== 'approved') {
      HH.modal({ title: 'Not yet', body: html`<p class="mt0">${me.status === 'pending' ? 'Your account is waiting for the team to approve it. You can browse and save items meanwhile.' : 'Your account cannot send requests right now. See your account page for details.'}</p>`.toString(),
        foot: '<button class="btn" type="button" data-close>OK</button>' });
      return;
    }
    let mine = [];
    if (l.type === 'exchange') mine = (await api().myListings().catch(() => [])).filter((x) => ['live', 'pending'].includes(x.status) && x.id !== l.id);
    const body = html`<form class="form" id="rq-form" novalidate>
      <div class="row" style="gap:12px;align-items:flex-start">${HH.thumb(l)}<div><strong>${l.title}</strong><div class="muted small">${HH.priceLabel(l)} · ${l.seller ? l.seller.full_name : ''}</div></div></div>
      ${l.type === 'sell' ? html`<div class="field"><label for="rq-price">Your offer (PKR) <span class="req" aria-hidden="true">*</span></label>
        <div class="input-group"><span class="addon">PKR</span><input class="input" id="rq-price" name="offer_price" type="number" inputmode="numeric" min="1" step="50" value="${l.price}" required></div>
        <span class="hint">Asking price ${HH.pkr(l.price)}. You pay in person when you meet.</span></div>` : ''}
      ${l.type === 'exchange' ? html`<fieldset><legend>What do you offer?</legend>
          <div class="segmented"><label><input type="radio" name="mode" value="listing" ${mine.length ? raw('checked') : raw('disabled')}><span>One of my items</span></label><label><input type="radio" name="mode" value="text" ${mine.length ? '' : raw('checked')}><span>Describe it</span></label></div></fieldset>
        <div class="field" id="rq-mine" ${mine.length ? '' : raw('hidden')}><label for="rq-ex">My item</label><select class="input" id="rq-ex" name="exchange_listing_id">${mine.map((m) => html`<option value="${m.id}">${m.title}${m.status === 'pending' ? ' (waiting for approval)' : ''}</option>`)}</select></div>
        <div class="field" id="rq-text" ${mine.length ? raw('hidden') : ''}><label for="rq-ext">Describe what you offer</label><input class="input" id="rq-ext" name="exchange_text" maxlength="300" placeholder="e.g. Engineering drawing set, used one semester"></div>
        <div class="field"><label for="rq-cash">Extra cash (optional)</label><div class="input-group"><span class="addon">PKR</span><input class="input" id="rq-cash" name="extra_cash" type="number" min="0" step="50" inputmode="numeric"></div></div>` : ''}
      <div class="field"><label for="rq-note">${l.type === 'donate' ? 'Why would this help you? (optional)' : 'Message to the seller (optional)'}</label>
        <textarea class="input" id="rq-note" name="note" maxlength="500" placeholder="${l.type === 'donate' ? 'e.g. I am a first-year student moving into Rumi hostel.' : 'e.g. I can pick it up from C1 tomorrow evening.'}"></textarea></div>
      <div class="notice">${raw(icon('lock'))}<p class="small mt0">Your phone number and hostel stay hidden. If the seller accepts, you both see each other’s number and can chat here. ${t('safety1')} ${t('safety3')}</p></div>
      <p class="form-error" aria-live="assertive"></p></form>`;
    HH.modal({
      title: l.type === 'sell' ? 'Make an offer' : l.type === 'exchange' ? 'Offer an exchange' : 'Request this item', body: body.toString(),
      foot: `<button class="btn btn-ghost" type="button" data-close>Cancel</button><button class="btn" type="submit" form="rq-form">${icon('send')}Send request</button>`,
      onMount(d, close) {
        const form = d.querySelector('#rq-form');
        form.addEventListener('change', (e) => {
          if (e.target.name === 'mode') { d.querySelector('#rq-mine').hidden = e.target.value !== 'listing'; d.querySelector('#rq-text').hidden = e.target.value !== 'text'; }
        });
        form.addEventListener('submit', async (e) => {
          e.preventDefault(); HH.clearErrors(form);
          const v = HH.formData(form);
          const req = { listing_id: l.id, note: v.note };
          if (l.type === 'sell') {
            if (!(Number(v.offer_price) >= 1)) { HH.fieldError(form, 'offer_price', 'Enter your offer.'); return HH.focusFirstError(form); }
            Object.assign(req, { kind: 'offer', offer_price: v.offer_price });
          } else if (l.type === 'exchange') {
            req.kind = 'exchange'; req.extra_cash = v.extra_cash;
            if (v.mode === 'listing') req.exchange_listing_id = v.exchange_listing_id;
            else { if (String(v.exchange_text || '').trim().length < 2) { HH.fieldError(form, 'exchange_text', 'Describe what you offer.'); return HH.focusFirstError(form); } req.exchange_text = v.exchange_text; }
          } else req.kind = 'donation';
          try {
            await HH.busy(d.querySelector('button[type="submit"]'), () => api().createRequest(req));
            close(true);
            HH.toast('Request sent. You will get an alert when the seller replies.', 'ok');
            HH.rerender();
          } catch (err) { HH.formError(form, err.message); }
        });
      }
    });
  }
  HH.requestDialog = requestDialog;

  HH.reportDialog = function (target) {
    if (!state.me) { location.hash = '#sign-in'; return; }
    HH.modal({
      title: target.listing_id ? 'Report this listing' : 'Report this student',
      body: html`<form class="form" id="rp-form"><p class="mt0 muted small">Reports go only to the Hostel Hub360 team. ${target.title ? html`<br><strong>${target.title}</strong>` : ''}</p>
        <fieldset><legend>Reason <span class="req" aria-hidden="true">*</span></legend><div class="filter-list">${HH.REPORT_REASONS.map((r, i) => html`<label><input type="radio" name="reason" value="${r.id}" ${i === 0 ? raw('required') : ''}> ${r.en}</label>`)}</div></fieldset>
        <div class="field"><label for="rp-d">Details (optional)</label><textarea class="input" id="rp-d" name="details" maxlength="1000"></textarea></div>
        <p class="form-error" aria-live="assertive"></p></form>`.toString(),
      foot: `<button class="btn btn-ghost" type="button" data-close>Cancel</button><button class="btn btn-danger" type="submit" form="rp-form">${icon('flag')}Send report</button>`,
      onMount(d, close) {
        const form = d.querySelector('#rp-form');
        form.addEventListener('submit', async (e) => {
          e.preventDefault();
          const v = HH.formData(form);
          if (!v.reason) return HH.formError(form, 'Choose a reason.');
          try {
            await HH.busy(d.querySelector('button[type="submit"]'), () => api().report(Object.assign({ reason: v.reason, details: v.details }, target.listing_id ? { listing_id: target.listing_id } : { reported_user_id: target.user_id })));
            close(true); HH.toast('Thank you. The team will look at it.', 'ok');
          } catch (err) { HH.formError(form, err.message); }
        });
      }
    });
  };

  // ================================================================ SELLER
  V.seller = async function (route, main) {
    const r = await api().sellerProfile(route.arg);
    if (!r) { V.notFound(route, main, 'Profile not available', 'This student is not active on Hostel Hub360.'); return 'Not found'; }
    const p = r.profile, me = state.me, own = me && me.id === p.id;
    main.innerHTML = html`<div class="page-head band-sand"><div class="wrap"><div class="row" style="gap:20px;align-items:flex-start">
        ${HH.avatar(p, true)}
        <div style="flex:1;min-width:240px"><p class="eyebrow">${t('seller')}</p><h1 class="h1" style="font-size:clamp(1.8rem,5vw,3.4rem)">${p.full_name}</h1>
          <div class="row" style="gap:8px;margin-top:14px">${p.status === 'approved' ? HH.verifiedBadge() : ''}<span class="badge">${p.school}${p.school_self_selected ? ' · self-selected' : ''}</span>${HH.sellerBadgesHtml(p)}</div>
          <p style="margin:14px 0 0">${HH.ratingLine(p)} · <strong>${p.deals_done}</strong> completed ${t(p.deals_done === 1 ? 'deal' : 'deals')} · ${t('memberSince')} ${HH.fmtDate(p.created_at, { month: 'long', year: 'numeric' })}</p></div>
        ${me && !own ? html`<div class="row"><button class="btn btn-ghost btn-sm" type="button" id="sp-report">${raw(icon('flag'))}${t('report')}</button>
          <button class="btn btn-ghost btn-sm" type="button" id="sp-block">${raw(icon('block'))}${r.blocked ? 'Unblock' : 'Block'}</button></div>` : ''}
      </div></div></div>
      <div class="wrap section" style="padding-top:36px">
        <h2 class="h3" style="margin-bottom:18px">Live listings (${r.listings.length})</h2>
        ${r.listings.length ? html`<div class="grid">${r.listings.map((l) => HH.card(l))}</div>` : html`<p class="muted">No live listings right now.</p>`}
        <h2 class="h3" style="margin:48px 0 18px">Ratings</h2>
        ${r.ratings.length ? html`<div class="rows">${r.ratings.map((x) => html`<div class="panel-flat"><div class="spread">${HH.stars(x.stars)}<span class="small muted">${HH.fmtDate(x.created_at)}</span></div>
          ${x.comment ? html`<p style="margin:8px 0 0">“${x.comment}”</p>` : ''}<p class="small muted" style="margin:6px 0 0">${x.rater ? x.rater.full_name + ' · ' + x.rater.school : 'Former student'}</p></div>`)}</div>` : html`<p class="muted">No ratings yet.</p>`}
      </div>`;
    const rep = $('#sp-report'); if (rep) rep.addEventListener('click', () => HH.reportDialog({ user_id: p.id, title: p.full_name }));
    const blk = $('#sp-block');
    if (blk) blk.addEventListener('click', async () => {
      if (!r.blocked && !(await HH.confirmDialog('Block ' + p.full_name + '?', 'You will not be able to send requests or messages to each other, and they will not get alerts about your listings. You can unblock them later from your profile.', 'Block', true))) return;
      try { await HH.busy(blk, () => (r.blocked ? api().unblock(p.id) : api().block(p.id))); HH.toast(r.blocked ? 'Unblocked.' : 'Blocked.', 'ok'); HH.rerender(); } catch (e) { HH.errorToast(e); }
    });
    return p.full_name + ' — Hostel Hub360';
  };

  // ================================================================ HOW IT WORKS
  V.how = async function (route, main) {
    main.innerHTML = html`<div class="page-head"><div class="wrap"><p class="eyebrow">Guide</p><h1 class="h1">${t('howTitle')}</h1>
        <p class="lead" style="margin-top:16px">Hostel Hub360 is a student-to-student marketplace for NUST hostels. Every person and every listing is checked, and nobody sees your phone number until you agree to a deal.</p></div></div>
      <section class="section"><div class="wrap">${steps()}</div></section>
      <section class="section band-dark" id="how-trust" aria-labelledby="ht"><div class="wrap">
        <h2 class="h2" id="ht">${t('trust')}</h2>
        <div class="checks" style="margin-top:32px">
          <div><span class="vtag">${raw(icon('shieldCheck'))}${t('c1tag')}</span><h3 class="h3">${t('c1t')}</h3><p>${t('c1b')}</p><p>Any NUST address works: name@seecs.edu.pk, @smme.nust.edu.pk, @nbs.nust.edu.pk, @student.nust.edu.pk and every other school. Gmail, Yahoo and other addresses cannot join.</p></div>
          <div><span class="vtag">${raw(icon('check'))}${t('c2tag')}</span><h3 class="h3">${t('c2t')}</h3><p>${t('c2b')}</p><p>Editing a live listing sends it back to the team. Listings hide after 60 days unless you renew them, so nothing stale stays up.</p></div>
          <div><span class="vtag">${raw(icon('shield'))}${t('c3tag')}</span><h3 class="h3">${t('c3t')}</h3><p>${t('c3b')}</p>${HH.rubricBars(null)}<p class="small" style="margin-top:14px">Each part is scored 0–10, then weighted into one score out of 10.</p></div>
        </div></div></section>
      <section class="section" aria-labelledby="hp"><div class="wrap narrow prose">
        <h2 class="h2" id="hp" style="font-size:clamp(1.6rem,4vw,2.6rem);margin:0 0 20px">Your privacy</h2>
        <ul><li><strong>Everyone sees:</strong> your name, school, Verified badge, join date, rating and completed deals.</li>
          <li><strong>Only you and the team see:</strong> your e-mail and registration number.</li>
          <li><strong>Only the other student in an accepted deal sees:</strong> your phone number and hostel. You can also just use in-app chat.</li></ul>
        <h2>Requests and deals</h2>
        <ol><li>Send an offer, an exchange (one of your items or a description, plus optional cash) or a request for a free item.</li>
          <li>The seller accepts or declines. Accepting reserves the item and opens chat.</li>
          <li>Meet on campus, check the item, pay in person.</li>
          <li>The seller marks the deal complete. You rate the seller from 1 to 5 stars.</li></ol>
        <p><a href="#safety">${t('safetyRules')}</a> · <a href="#prohibited">${t('prohibited')}</a> · <a href="#terms">${t('terms')}</a> · <a href="#privacy">${t('privacy')}</a></p>
      </div></section>
      <section class="section band-sand" id="how-desks"><div class="wrap">${desks('hd')}</div></section>`;
    if (route.sub) setTimeout(() => { const el = $('#how-' + route.sub); if (el) el.scrollIntoView(); }, 50);
    return t('howTitle') + ' — Hostel Hub360';
  };

  // ================================================================ DONATION DRIVE
  V.donate = async function (route, main) {
    main.innerHTML = html`<section class="hero"><div class="wrap" style="padding-block:clamp(36px,6vw,80px)">
        <p class="eyebrow">${t('donationDrive')} · ${t('forJuniors')}</p>
        <h1 class="h1" style="margin:12px 0 18px">${t('freeTitle')}</h1>
        <div class="row" style="gap:24px;align-items:flex-end"><span class="big-count" id="dn-count">—</span><p class="lead" style="margin:0 0 10px">${t('donatedCount')}. Leaving NUST? Give your mattress, books and kitchen things to a junior instead of the bin.</p></div>
        <div class="row" style="margin-top:24px"><a class="btn" href="#sell?type=donate">${raw(icon('gift'))}Donate an item</a><a class="btn btn-ghost" href="#moving-out">${t('movingCta')}</a></div>
      </div></section>
      <div class="wrap section" id="dn-groups"><div class="grid">${HH.skeletonCards(8)}</div></div>`;
    api().publicStats().then((s) => { const el = $('#dn-count'); if (el) el.textContent = s.donated; }).catch(() => {});
    try {
      const r = await api().search({ type: 'donate' }, { limit: 60 });
      const box = $('#dn-groups');
      if (!r.items.length) { box.innerHTML = HH.empty('No free items right now', 'Check back during move-out week, or post a wanted item.', html`<a class="btn" href="#wanted">${t('wanted')}</a>`, 'box').toString(); return; }
      const groups = {};
      r.items.forEach((l) => { (groups[l.category] = groups[l.category] || []).push(l); });
      box.innerHTML = HH.CATEGORIES.filter((c) => groups[c.id]).map((c) => html`<section style="margin-bottom:56px" aria-labelledby="dg-${c.id}">
        <div class="section-head" style="margin-bottom:18px"><h2 class="h3" id="dg-${c.id}">${HH.lang() === 'ur' ? c.ur : c.en} <span class="muted">(${groups[c.id].length})</span></h2></div>
        <div class="grid">${groups[c.id].map((l) => HH.card(l))}</div></section>`.toString()).join('');
    } catch (e) { HH.errorToast(e); }
    return t('donationDrive') + ' — Hostel Hub360';
  };

  // ================================================================ WANTED
  V.wanted = async function (route, main) {
    const me = state.me;
    main.innerHTML = html`<div class="page-head"><div class="wrap spread" style="align-items:flex-end"><div><p class="eyebrow">Wanted</p><h1 class="h1">${t('wantedTitle')}</h1><p class="lead" style="margin-top:14px">${t('wantedLead')}</p></div>
        <button class="btn" type="button" id="w-post">${raw(icon('plus'))}${t('postWanted')}</button></div></div>
      <div class="wrap section" style="padding-top:28px"><div class="wanted-list" id="w-list"><div class="skeleton" style="height:160px"></div><div class="skeleton" style="height:160px"></div><div class="skeleton" style="height:160px"></div></div></div>`;
    const list = $('#w-list');
    try {
      const ws = await api().wantedList();
      list.innerHTML = ws.map(wantedCard).join('') || HH.empty('No wanted posts yet', 'Looking for something? Post it and sellers can reply with a listing.', '', 'backpack').toString();
      if (!ws.length) list.style.display = 'block';
    } catch (e) { HH.errorToast(e); }
    const post = () => {
      if (!me) { location.hash = '#sign-in?next=wanted'; return; }
      if (me.status !== 'approved') { HH.toast('Your account must be approved to post a wanted item.', 'bad'); return; }
      HH.modal({
        title: t('postWanted'),
        body: html`<form class="form" id="wf"><div class="field"><label for="wf-t">What are you looking for? <span class="req" aria-hidden="true">*</span></label><input class="input" id="wf-t" name="title" maxlength="90" required placeholder="e.g. Mini fridge"></div>
          <div class="form-grid"><div class="field"><label for="wf-c">${t('category')}</label><select class="input" id="wf-c" name="category">${HH.options(HH.CATEGORIES, 'other')}</select></div>
          <div class="field"><label for="wf-m">Up to (PKR, optional)</label><input class="input" id="wf-m" name="max_price" type="number" min="0" step="100" inputmode="numeric"></div></div>
          <div class="field"><label for="wf-d">Details (optional)</label><textarea class="input" id="wf-d" name="details" maxlength="500"></textarea></div><p class="form-error" aria-live="assertive"></p></form>`.toString(),
        foot: '<button class="btn btn-ghost" type="button" data-close>Cancel</button><button class="btn" type="submit" form="wf">Post</button>',
        onMount(d, close) {
          d.querySelector('#wf').addEventListener('submit', async (e) => {
            e.preventDefault();
            const form = e.target;
            try { await HH.busy(d.querySelector('[type="submit"]'), () => api().createWanted(HH.formData(form))); close(true); HH.toast('Posted. You will get an alert when someone replies.', 'ok'); HH.rerender(); }
            catch (err) { HH.formError(form, err.message); }
          });
        }
      });
    };
    $('#w-post').addEventListener('click', post);
    if (route.query.post) { history.replaceState(null, '', '#wanted'); HH.currentRoute = HH.parseHash('#wanted'); post(); }
    return t('wanted') + ' — Hostel Hub360';
  };

  // Reply to a wanted post (used on home and wanted pages)
  document.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-reply-wanted]');
    if (!b) return;
    const me = state.me;
    if (!me) { location.hash = '#sign-in?next=wanted'; return; }
    if (me.status !== 'approved') { HH.toast('Your account must be approved first.', 'bad'); return; }
    const wid = b.dataset.replyWanted;
    const mine = (await api().myListings().catch(() => [])).filter((x) => ['live', 'pending'].includes(x.status));
    HH.modal({
      title: 'Reply with a listing',
      body: html`<p class="mt0">Looking for: <strong>${b.dataset.title}</strong></p>
        ${mine.length ? html`<form class="form" id="wr"><div class="field"><label for="wr-l">Choose one of your listings</label><select class="input" id="wr-l" name="listing">${mine.map((m) => html`<option value="${m.id}">${m.title} — ${HH.priceLabel(m)}</option>`)}</select></div><p class="form-error"></p></form>`
          : html`<p class="muted">You have no active listings yet.</p>`}
        <p><a href="#sell?wanted=${wid}&title=${encodeURIComponent(b.dataset.title)}" data-close>List a new item for this →</a></p>`.toString(),
      foot: mine.length ? '<button class="btn btn-ghost" type="button" data-close>Cancel</button><button class="btn" type="submit" form="wr">Send reply</button>' : '<button class="btn" type="button" data-close>Close</button>',
      onMount(d, close) {
        const f = d.querySelector('#wr');
        if (f) f.addEventListener('submit', async (ev) => {
          ev.preventDefault();
          try { await HH.busy(d.querySelector('[type="submit"]'), () => api().replyWanted(wid, f.listing.value)); close(true); HH.toast('Reply sent.', 'ok'); }
          catch (err) { HH.formError(f, err.message); }
        });
      }
    });
  });

  // ================================================================ LEGAL & SAFETY
  const LEGAL = {
    terms: { title: 'Terms of use', body: `
      <p>Hostel Hub360 is a student project that helps NUST students buy, sell, exchange and donate used items. It is not an official NUST service. By creating an account you agree to these terms.</p>
      <h2>Who can join</h2><ul><li>Only current NUST students with a NUST university e-mail address.</li><li>One account per person. Your details must be true, including your registration number.</li><li>The team may approve, reject or suspend accounts to keep the community safe.</li></ul>
      <h2>Listings</h2><ul><li>List only items you own and are allowed to sell or give away.</li><li>Describe items honestly and use your own photos.</li><li>Every listing is reviewed before it goes live. The team can ask for changes, reject or remove listings.</li><li>Listings hide after 60 days unless you renew them.</li><li>Never list anything on the <a href="#prohibited">prohibited-items list</a>.</li></ul>
      <h2>Deals</h2><ul><li>Hostel Hub360 does not handle money. Payments happen in person between students.</li><li>Meet in public campus places and check items before you pay.</li><li>Be respectful. Harassment, scams and no-shows can lead to suspension.</li><li>The team’s Verified &amp; Rated score is an honest opinion at the time of inspection, not a warranty.</li></ul>
      <h2>Your account</h2><ul><li>Keep your password private. You are responsible for activity on your account.</li><li>You can delete your account at any time from My account → Profile.</li></ul>
      <h2>Changes</h2><p>We may update these terms. We will show a notice on the site when we do.</p>` },
    privacy: { title: 'Privacy policy', body: `
      <p>This page explains what Hostel Hub360 stores about you and who can see it.</p>
      <h2>What we collect</h2><ul><li>Full name, university e-mail, school, registration number, phone number, where you live (campus hostel or off-campus area) and hostel name.</li><li>Your listings, photos, requests, messages, ratings, saved items and reports.</li></ul>
      <h2>Who sees what</h2><ul><li><strong>Everyone:</strong> your name, school, Verified badge, join date, rating, completed deals and live listings.</li><li><strong>Only you and the team:</strong> your e-mail and registration number.</li><li><strong>Only the other student in an accepted deal:</strong> your phone number and hostel.</li><li><strong>Messages:</strong> only the two students in the deal.</li></ul>
      <h2>Why</h2><p>To check you are a NUST student, to run the marketplace, to send the e-mails you ask for (codes, approvals, requests, saved-search alerts) and to keep the community safe.</p>
      <h2>Visit counts</h2><p>We count page visits anonymously with Vercel Web Analytics to see which pages are used. It sets no cookies and does not record who you are.</p>
      <h2>Where it is stored</h2><p>Data is stored with our database provider (Supabase) and e-mails are sent through our e-mail provider. Security rules in the database stop other students from reading your private details.</p>
      <h2>Your choices</h2><ul><li>Edit your phone, hostel and area from My account → Profile.</li><li>Turn e-mail alerts off from My account → Profile.</li><li>Delete your account: this removes your profile, listings, photos, requests and messages.</li></ul>` },
    prohibited: { title: 'Prohibited items', body: `
      <p>To keep hostels safe and legal, these items cannot be listed. Listings that break these rules are removed, and repeated attempts lead to suspension.</p>
      <ul><li>Weapons, knives meant as weapons, replicas, fireworks and explosives.</li><li>Alcohol, tobacco, vapes, drugs and drug paraphernalia, and medicines (including prescription medicines).</li><li>Gas cylinders, open-coil heaters and other items banned in NUST hostels.</li><li>Stolen goods, or items you do not own.</li><li>Counterfeit or pirated goods, cracked software, exam papers and assignment solutions.</li><li>University property: hostel furniture, lab equipment, library books, ID cards, mess cards.</li><li>Used undergarments and innerwear, used cosmetics, and food (except sealed, unexpired packaged food).</li><li>Animals.</li><li>Adult content, hateful material, or anything illegal in Pakistan.</li><li>Services, jobs, rentals, or anything that is not a physical item.</li></ul>
      <p>Not sure? Ask at a help desk before you list it.</p>` },
    safety: { title: 'Safety rules', body: `
      <ul><li><strong>Meet in public campus places</strong> during the day: a hostel gate, C1–C3, the Central Library, the Student Centre.</li><li><strong>Check before you pay.</strong> Switch appliances on, look for damage, count bundle items.</li><li><strong>Pay in person.</strong> Never send money in advance or share bank details in chat.</li><li><strong>Keep chats in the app</strong> so the team can help if something goes wrong.</li><li><strong>Bring a friend</strong> for large items, and do not go to private rooms alone.</li><li><strong>Report</strong> anything that feels wrong from the listing or the student’s profile. You can also block a student.</li><li><strong>Hygiene:</strong> wash bedding and clothes before use. Verified &amp; Rated items marked “Sterilised” were cleaned by the team.</li></ul>` }
  };
  ['terms', 'privacy', 'prohibited', 'safety'].forEach((k) => {
    V[k] = async function (route, main) {
      main.innerHTML = `<div class="page-head"><div class="wrap"><p class="eyebrow">Hostel Hub360</p><h1 class="h1">${HH.esc(LEGAL[k].title)}</h1></div></div>
        <div class="wrap section" style="padding-top:32px"><div class="prose">${LEGAL[k].body}<p class="muted small" style="margin-top:32px">Questions? E-mail <a href="mailto:${HH.esc((window.HH_CONFIG || {}).SUPPORT_EMAIL || '')}">${HH.esc((window.HH_CONFIG || {}).SUPPORT_EMAIL || '')}</a>.</p></div></div>`;
      return LEGAL[k].title + ' — Hostel Hub360';
    };
  });
  HH.LEGAL = LEGAL;

  V.notFound = function (route, main, title, body) {
    main.innerHTML = html`<div class="wrap section">${HH.empty(title || 'Page not found', body || 'The link may be broken or the page has moved.', html`<a class="btn" href="#home">Go home</a> <a class="btn btn-ghost" href="#browse">${t('browse')}</a>`, 'box')}</div>`.toString();
    return 'Not found — Hostel Hub360';
  };
})();
