/* Hostel Hub360 — app start-up and router */
(function () {
  'use strict';
  const HH = window.HH;
  const { $, state, t, html, raw, icon } = HH;
  const cfg = window.HH_CONFIG || {};

  const ROUTES = {
    home: {}, browse: {}, item: {}, seller: {}, how: {}, donate: {}, wanted: {},
    terms: {}, privacy: {}, prohibited: {}, safety: {},
    join: {}, verify: {}, 'sign-in': {}, 'team-sign-in': {}, forgot: {}, reset: {},
    sell: { auth: 'user' }, edit: { auth: 'user' }, pay: { auth: 'user' }, 'moving-out': { auth: 'user' }, account: { auth: 'user' }, chat: { auth: 'user' },
    team: { auth: 'admin' }
  };

  function looksSecret(k) {
    if (/^sb_secret_/.test(k || '')) return true;
    try {
      const p = JSON.parse(atob(String(k).split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
      return p.role === 'service_role';
    } catch (e) { return false; }
  }

  // Admins get a clearly labelled "Team panel" button in the top bar on every page and screen size.
  const baseRenderHeader = HH.renderHeader;
  HH.renderHeader = function (route) {
    baseRenderHeader(route);
    const me = state.me;
    if (!me || !me.is_admin) return;
    const right = document.querySelector('#site-header .header-right');
    if (!right || right.querySelector('.team-link')) return;
    const old = right.querySelector('a.icon-btn[href="#team"]');
    if (old) old.remove();
    const a = document.createElement('a');
    a.className = 'btn btn-sm team-link';
    a.href = '#team';
    a.style.cssText = 'margin-inline-end:6px;white-space:nowrap;gap:6px';
    if (route && route.name === 'team') a.setAttribute('aria-current', 'page');
    a.innerHTML = icon('shield') + '<span>' + (innerWidth < 521 ? 'Team' : 'Team panel') + '</span>';
    right.insertBefore(a, right.firstChild);
    // keep the logo visible on small phones: search is still on the Browse page
    const search = right.querySelector('.icon-btn.show-md');
    if (search && innerWidth < 521) search.style.display = 'none';
  };

  async function refreshMe() {
    try { state.me = await HH.api.me(); } catch (e) { state.me = null; console.warn(e); }
    try { state.saved = await HH.api.savedIds(); } catch (e) { state.saved = new Set(); }
    try { state.unread = state.me ? await HH.api.unreadCount() : 0; } catch (e) { state.unread = 0; }
  }
  HH.refreshMe = refreshMe;

  let leaveFns = [];
  HH.onLeave = (f) => leaveFns.push(f);
  let token = 0;
  let lastName = null;


  // ---- gentle reveal-on-scroll (skipped for reduced motion) ----
  const RV_SEL = '.section-head, .card, .cat-tile, .step, .checks > *, .wanted-card, .panel-flat, .band-sand > .wrap, .page-head .wrap';
  let rvIO = null;
  function reveal(root) {
    if (!('IntersectionObserver' in window) || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (!rvIO) rvIO = new IntersectionObserver((es) => es.forEach((e) => {
      if (e.isIntersecting) { e.target.classList.add('in'); rvIO.unobserve(e.target); }
    }), { rootMargin: '0px 0px -6% 0px', threshold: 0.06 });
    let i = 0;
    root.querySelectorAll(RV_SEL).forEach((el) => {
      if (el.dataset.rv) return;
      el.dataset.rv = '1';
      const r = el.getBoundingClientRect();
      if (r.top < innerHeight * 0.92 && r.bottom > 0) return; // already on screen: no hide/flash
      el.classList.add('rv');
      el.style.setProperty('--rv-d', ((i++ % 4) * 70) + 'ms');
      rvIO.observe(el);
    });
  }
  HH.reveal = reveal;

  function progress(on) {
    let bar = document.getElementById('top-progress');
    if (!bar) { bar = document.createElement('div'); bar.id = 'top-progress'; bar.setAttribute('aria-hidden', 'true'); document.body.appendChild(bar); }
    clearTimeout(bar._t);
    if (on) { bar.className = 'go'; }
    else { bar.className = 'done'; bar._t = setTimeout(() => { bar.className = ''; }, 450); }
  }
  async function render(opts) {
    opts = opts || {};
    const route = HH.parseHash(location.hash);
    HH.currentRoute = route;
    leaveFns.forEach((f) => { try { f(); } catch (e) { /* ignore */ } });
    leaveFns = [];
    HH.closeDrawer();
    HH.renderHeader(route);
    const main = $('#main');
    const def = ROUTES[route.name];
    const me = state.me;
    if (def && def.auth && !me) {
      const next = location.hash.replace(/^#/, '');
      location.replace((def.auth === 'admin' ? '#team-sign-in' : '#sign-in') + '?next=' + encodeURIComponent(next));
      return;
    }
    const my = ++token;
    progress(true);
    const el = document.createElement('div');
    el.className = 'view';
    if (!opts.keep) el.innerHTML = '<div class="boot"><div class="boot-mark" aria-hidden="true"></div><p>Loading…</p></div>';
    else if (main.firstElementChild) el.innerHTML = main.firstElementChild.innerHTML;
    main.replaceChildren(el);
    main.setAttribute('aria-busy', 'true');
    let title;
    try {
      if (!def) title = HH.views.notFound(route, el);
      else if (def.auth === 'admin' && !me.is_admin) {
        el.innerHTML = HH.empty('Team members only', 'This page is for the Hostel Hub360 team.', html`<a class="btn" href="#home">Go home</a>`, 'box').toString();
        title = 'Team only';
      } else title = await HH.views[route.name](route, el);
    } catch (e) {
      if (my !== token) return;
      console.error(e);
      el.innerHTML = html`<div class="wrap section">${HH.empty('Something went wrong', e.message || String(e), html`<button class="btn" type="button" onclick="location.reload()">Try again</button>`, 'box')}</div>`.toString();
      title = 'Error';
    }
    if (my !== token) return;
    main.removeAttribute('aria-busy');
    try {
      if (window.va && HH.api && HH.api.mode !== 'demo') {
        const path = '/' + (location.hash.replace(/^#/, '').split('?')[0] || 'home');
        window.va('pageview', { route: '/' + route.name + (route.arg ? '/[id]' : ''), path });
      }
    } catch (e) { /* analytics must never break the site */ }
    progress(false);
    requestAnimationFrame(() => reveal(el));
    if (title) document.title = title;
    if (!opts.keep) {
      const sameView = lastName === route.name && route.name === 'browse';
      if (!sameView) window.scrollTo(0, 0);
      const h1 = el.querySelector('h1');
      if (h1 && lastName !== null) { h1.setAttribute('tabindex', '-1'); h1.focus({ preventScroll: true }); }
      $('#route-announcer').textContent = title || '';
    }
    lastName = route.name;
  }
  HH.rerender = () => render({ keep: true });

  function renderDemoBar() {
    const slot = $('#demo-bar-slot');
    if (HH.api.mode !== 'demo') { slot.innerHTML = ''; document.body.classList.remove('has-demo-bar'); return; }
    document.body.classList.add('has-demo-bar');
    const me = state.me;
    slot.innerHTML = html`<div class="demo-bar" role="region" aria-label="Demo controls">
      <span><strong>Demo mode.</strong> Data is saved in this browser only, and codes appear on screen instead of by e-mail.${me ? html` Signed in as <strong>${me.full_name}</strong>.` : ''}</span>
      <button class="btn btn-sm" type="button" data-demo-login="student">Try as a student</button>
      <button class="btn btn-sm" type="button" data-demo-login="admin">Try as the team</button>
      <button class="btn btn-sm btn-ghost" type="button" id="demo-reset">Reset demo data</button></div>`.toString();
    $('#demo-reset').addEventListener('click', async () => {
      if (!(await HH.confirmDialog('Reset the demo?', 'All demo changes in this browser are wiped and the sample data comes back.', 'Reset', true))) return;
      HH.api.demo.reset(); await refreshMe(); renderDemoBar(); HH.toast('Demo data reset.', 'ok'); location.hash = '#home'; render();
    });
  }

  function toggleTheme() {
    const root = document.documentElement;
    const dark = root.dataset.theme === 'dark';
    root.dataset.theme = dark ? 'light' : 'dark';
    try { localStorage.setItem('hh360-theme', root.dataset.theme); } catch (e) { /* ignore */ }
    HH.toast(dark ? 'Light mode' : 'Dark mode', 'ok');
  }

  function bindGlobal() {
    document.addEventListener('click', async (e) => {
      if (e.target.closest('.skip-link')) {
        e.preventDefault();
        const m = $('#main'); m.setAttribute('tabindex', '-1'); m.focus(); return;
      }
      const save = e.target.closest('[data-save]');
      if (save) {
        e.preventDefault();
        if (!state.me) { location.hash = '#sign-in?next=' + encodeURIComponent(location.hash.slice(1)); return; }
        try {
          const id = Number(save.dataset.save);
          const on = await HH.api.toggleSave(id);
          on ? state.saved.add(id) : state.saved.delete(id);
          document.querySelectorAll(`[data-save="${id}"]`).forEach((b) => {
            b.setAttribute('aria-pressed', String(on));
            if (b.classList.contains('card-save')) b.setAttribute('aria-label', (on ? 'Remove from saved' : 'Save') + ': ' + (b.getAttribute('aria-label') || '').split(': ').slice(1).join(': '));
            const sp = b.querySelector('span'); if (sp) sp.textContent = on ? t('unsave') : t('save');
          });
          HH.renderHeader(HH.currentRoute);
          HH.toast(on ? 'Saved to your list.' : 'Removed from saved.', 'ok');
        } catch (err) { HH.errorToast(err); }
        return;
      }
      if (e.target.closest('[data-theme-toggle]')) { toggleTheme(); HH.closeDrawer(); return; }
      if (e.target.closest('[data-lang-toggle]')) {
        HH.setLang(HH.lang() === 'ur' ? 'en' : 'ur');
        HH.closeDrawer(); HH.renderFooter(); HH.renderBanner(); render({ keep: false });
        return;
      }
      if (e.target.closest('[data-install]') && HH.installPrompt) {
        HH.installPrompt.prompt(); HH.installPrompt = null; HH.closeDrawer(); return;
      }
      const demo = e.target.closest('[data-demo-login]');
      if (demo && HH.api.demo) {
        HH.api.demo.loginAs(demo.dataset.demoLogin);
        await refreshMe(); renderDemoBar();
        HH.toast(demo.dataset.demoLogin === 'admin' ? 'Signed in as the Hub team.' : 'Signed in as Ayesha (SEECS student).', 'ok');
        const target = demo.dataset.demoLogin === 'admin' ? '#team' : '#account';
        if (location.hash === target) render(); else location.hash = target;
      }
    });
    window.addEventListener('hashchange', () => render());
    window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); HH.installPrompt = e; });
  }

  function fatal(title, body) {
    $('#main').innerHTML = `<div class="wrap section"><div class="empty"><h1 class="h3">${HH.esc(title)}</h1><p>${body}</p></div></div>`;
  }

  async function boot() {
    const live = !cfg.DEMO_MODE && cfg.SUPABASE_URL && cfg.SUPABASE_PUBLISHABLE_KEY;
    if (live && looksSecret(cfg.SUPABASE_PUBLISHABLE_KEY)) {
      fatal('Stop: secret key in config.js', 'config.js contains a <strong>secret / service_role</strong> key. Anyone could read it and take over your database. Replace it with the <strong>publishable</strong> (anon) key, and rotate the secret key in Supabase → Project Settings → API Keys.');
      return;
    }
    HH.api = live ? HH.SupabaseAPI : HH.DemoAPI;
    try { await HH.api.init(); }
    catch (e) { fatal('Could not start', HH.esc(e.message || String(e))); return; }
    try { state.settings = await HH.api.settings(); } catch (e) { state.settings = {}; }
    try { state.domains = await HH.api.domains(); } catch (e) { state.domains = null; }
    await refreshMe();
    HH.renderFooter(); HH.renderBanner(); renderDemoBar();
    bindGlobal();
    HH.api.onChange(async () => { await refreshMe(); renderDemoBar(); render({ keep: true }); });
    if (!location.hash) history.replaceState(null, '', '#home');
    await render();
    if (HH.api.linkEvent === 'signup') HH.toast('E-mail confirmed. Welcome to Hostel Hub360!', 'ok');
    if (HH.api.linkEvent === 'recovery') HH.toast('Choose a new password.', 'ok');
    if (HH.api.linkError) HH.toast(HH.api.linkError, 'bad');

    // keep the alert badge fresh
    setInterval(async () => {
      if (!state.me || document.visibilityState !== 'visible') return;
      try {
        const n = await HH.api.unreadCount();
        if (n !== state.unread) { state.unread = n; HH.renderHeader(HH.currentRoute); }
      } catch (e) { /* offline */ }
    }, 45000);

    if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
      navigator.serviceWorker.register('sw.js').catch(() => {});
    }
  }

  new MutationObserver(() => { clearTimeout(HH._rvT); HH._rvT = setTimeout(() => reveal(document.getElementById('main')), 60); }).observe(document.getElementById('main'), { childList: true, subtree: true });
  boot();
})();
