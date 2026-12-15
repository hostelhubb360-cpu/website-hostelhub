/* Hostel Hub360 — team (admin) panel */
(function () {
  'use strict';
  const HH = (window.HH = window.HH || {});
  const { html, raw, icon, state, $, $$ } = HH;
  const V = (HH.views = HH.views || {});
  const api = () => HH.api;
  const catName = (id) => HH.label(HH.CATEGORIES, id);

  const TABS = [
    ['overview', 'Overview'], ['students', 'Students'], ['listings', 'Listings'], ['payments', 'Payments'], ['inspections', 'Inspections'],
    ['requests', 'Requests'], ['reports', 'Reports'], ['wanted', 'Wanted'], ['domains', 'Email domains'], ['log', 'Activity log'], ['settings', 'Settings']
  ];

  V.team = async function (route, main) {
    const tab = TABS.find((x) => x[0] === route.sub) ? route.sub : 'overview';
    let ov = {};
    try { ov = await api().adminOverview(); } catch (e) { HH.errorToast(e); }
    const badge = { students: ov.pending_students, listings: ov.pending_listings, payments: ov.pending_payments, inspections: ov.inspections, requests: ov.open_requests, reports: ov.open_reports };
    main.innerHTML = html`<div class="page-head band-dark" style="border:0"><div class="wrap spread" style="align-items:flex-end">
        <div><p class="eyebrow">Team only</p><h1 class="h1">Team panel</h1></div>
        <div class="row"><span class="badge badge-light">${raw(icon('shield'))}Signed in as ${state.me.full_name}</span></div></div></div>
      <div class="wrap" style="padding-top:12px;padding-bottom:72px">
        <nav class="tabs" aria-label="Team sections">${TABS.map(([k, l]) => html`<a href="#team/${k}" ${k === tab ? raw('aria-current="page"') : ''}>${l}${badge[k] ? html`<span class="n">${badge[k]}</span>` : ''}</a>`)}</nav>
        <div id="team-body"><div class="skeleton" style="height:200px"></div></div></div>`;
    await T[tab]($('#team-body'), route, ov);
    return 'Team — ' + TABS.find((x) => x[0] === tab)[1];
  };

  const exportCsv = (name, rows) => {
    if (!rows.length) { HH.toast('Nothing to export.', 'bad'); return; }
    HH.download('hostelhub360-' + name + '-' + new Date().toISOString().slice(0, 10) + '.csv', HH.toCSV(rows));
  };
  function subTabs(base, current, list) {
    return html`<div class="chips" role="list" style="margin-bottom:16px">${list.map(([k, l, n]) => html`<a role="listitem" class="chip ${k === current ? 'is-on' : ''}" href="${base}?s=${k}" ${k === current ? raw('aria-current="page"') : ''}>${l}${n != null ? html` <span>(${n})</span>` : ''}</a>`)}</div>`;
  }
  function selection(root) {
    const boxes = () => $$('input.sel', root);
    const ids = () => boxes().filter((b) => b.checked).map((b) => b.value);
    const bar = $('.bulkbar', root);
    const upd = () => { const n = ids().length; if (bar) { bar.querySelector('[data-count]').textContent = n + ' selected'; $$('button', bar).forEach((b) => { b.disabled = !n; }); } };
    root.addEventListener('change', (e) => {
      if (e.target.matches('[data-select-all]')) boxes().forEach((b) => { b.checked = e.target.checked; });
      upd();
    });
    upd();
    return ids;
  }

  const T = {
    // ============================================================ PAYMENTS (team only)
    async payments(body, route) {
      const all = await api().adminPayments();
      const s = route.query.s || 'submitted';
      const tabs = ['submitted', 'confirmed', 'rejected', 'refunded'];
      const list = s === 'all' ? all : all.filter((p) => p.status === s);
      const total = all.filter((p) => p.status === 'confirmed').reduce((a, p) => a + p.amount, 0);
      body.innerHTML = html`
        ${subTabs('#team/payments', s, tabs.map((k) => [k, { submitted: 'To check', confirmed: 'Confirmed', rejected: 'Not confirmed', refunded: 'Refunded' }[k], all.filter((p) => p.status === k).length]).concat([['all', 'All', all.length]]))}
        <div class="toolbar"><span class="muted small">Confirmed so far: <strong>${HH.pkr(total)}</strong>. Check each payment in your ${(state.settings.payment_account || {}).method || 'bank'} app before confirming.</span>
          <button class="btn btn-sm btn-ghost" type="button" id="pay-export">${raw(icon('download'))}Export CSV</button></div>
        ${list.length ? html`<div class="rows">${list.map((p) => html`<article class="row-card">
          <button class="thumb-btn" type="button" data-proof="${p.id}" aria-label="View payment screenshot"><div class="thumb"><img data-proof-img="${p.id}" alt=""></div><span class="thumb-zoom" aria-hidden="true">${raw(icon('search'))}</span></button>
          <div style="min-width:0"><strong style="font-size:17px">${HH.pkr(p.amount)}</strong> · ${p.days} days ${HH.statusBadge(HH.PAYMENT_STATUS, p.status)}
            <p class="small" style="margin:6px 0 0">For ${p.listing ? html`<a href="#item-${p.listing.id}">${p.listing.title}</a> <span class="muted">#${p.listing.id} · ${HH.LISTING_STATUS[HH.displayStatus(p.listing)].en}</span>` : 'a deleted listing'}</p>
            <p class="small" style="margin:4px 0 0">${p.user ? html`<a href="#seller-${p.user_id}">${p.user.full_name}</a> · ${p.user.school}` : 'Unknown student'}${p.user_email ? ' · ' + p.user_email : ''}${p.user_phone ? ' · ' + p.user_phone : ''}</p>
            <p class="small muted" style="margin:4px 0 0">Transaction ID: ${p.txn_id || '—'} · sent ${HH.timeAgo(p.created_at)}${p.decided_at ? ' · handled ' + HH.timeAgo(p.decided_at) : ''}${p.listing && p.status === 'confirmed' && p.listing.paid_until ? ' · paid until ' + HH.fmtDate(p.listing.paid_until) : ''}</p>
            ${p.admin_note ? html`<p class="note">Note: ${p.admin_note}</p>` : ''}</div>
          <div class="actions">
            <button class="btn btn-sm btn-ghost" type="button" data-proof="${p.id}">${raw(icon('eye'))}Screenshot</button>
            ${p.status === 'submitted' ? html`<button class="btn btn-sm btn-ok" type="button" data-pay="confirm" data-id="${p.id}">${raw(icon('check'))}Confirm &amp; publish</button>
              <button class="btn btn-sm btn-ghost btn-danger" type="button" data-pay="reject" data-id="${p.id}">Not received</button>` : ''}
            ${p.status === 'confirmed' ? html`<button class="btn btn-sm btn-ghost" type="button" data-pay="refund" data-id="${p.id}">Mark refunded</button>` : ''}
          </div></article>`)}</div>` : HH.empty('Nothing here', s === 'submitted' ? 'No payments waiting. Nice work!' : '', '', 'box')}`.toString();
      // load the private screenshots (short-lived links)
      list.forEach(async (p) => {
        try { const u = await api().proofUrl(p.proof_path); const img = body.querySelector(`[data-proof-img="${p.id}"]`); if (img) img.src = u; } catch (e) { /* shown on click */ }
      });
      $('#pay-export').addEventListener('click', () => exportCsv('payments', all.map((p) => ({ id: p.id, status: p.status, amount: p.amount, days: p.days, txn_id: p.txn_id || '',
        listing_id: p.listing_id, listing: p.listing ? p.listing.title : '', student: p.user ? p.user.full_name : '', email: p.user_email || '', sent: p.created_at, handled: p.decided_at || '', note: p.admin_note || '' }))));
      body.onclick = async (e) => {
        const v = e.target.closest('[data-proof]');
        if (v) {
          const p = all.find((x) => String(x.id) === v.dataset.proof);
          try { HH.photoViewer([await api().proofUrl(p.proof_path)], 0, 'Payment ' + HH.pkr(p.amount) + ' — ' + (p.user ? p.user.full_name : '')); } catch (ex) { HH.errorToast(ex); }
          return;
        }
        const b = e.target.closest('[data-pay]'); if (!b) return;
        const p = all.find((x) => String(x.id) === b.dataset.id);
        const act = b.dataset.pay;
        let note = null;
        if (act === 'confirm') {
          if (!(await HH.confirmDialog('Confirm this payment?', 'Only confirm if ' + HH.pkr(p.amount) + ' is in your account. "' + (p.listing ? p.listing.title : '') + '" goes live for ' + p.days + ' days.', 'Confirm & publish'))) return;
        } else {
          note = await HH.promptDialog(act === 'reject' ? 'Payment not received' : 'Mark as refunded', act === 'reject' ? 'Note for the student' : 'How was it refunded?',
            { required: true, multiline: true, ok: act === 'reject' ? 'Send' : 'Mark refunded', danger: act === 'refund',
              hint: act === 'reject' ? 'e.g. We did not receive Rs 150. Please check the number and send the screenshot again.' : 'e.g. Sent Rs 150 back by SadaPay on 15 Dec. If the listing is live, it comes down.' });
          if (note == null) return;
        }
        try {
          await HH.busy(b, () => api().adminDecidePayment(p.id, act, note));
          HH.toast({ confirm: 'Confirmed. The listing is live.', reject: 'Student told the payment was not received.', refund: 'Marked as refunded.' }[act], 'ok');
          HH.rerender();
        } catch (ex) { HH.errorToast(ex); }
      };
    },

    // ============================================================ OVERVIEW
    async overview(body, route, ov) {
      const st = await api().adminStats();
      const max = Math.max(1, ...st.signups_weekly.map((w) => w.count));
      const cmax = Math.max(1, ...st.top_categories.map((c) => c.count));
      body.innerHTML = html`
        <div class="stat-grid">
          <a class="stat" href="#team/students?s=pending"><span class="n">${ov.pending_students || 0}</span><span class="l">Students waiting</span></a>
          <a class="stat" href="#team/listings?s=pending"><span class="n">${ov.pending_listings || 0}</span><span class="l">Listings waiting</span></a>
          <a class="stat" href="#team/payments"><span class="n">${ov.pending_payments || 0}</span><span class="l">Payments to check</span></a>
          <a class="stat" href="#team/inspections"><span class="n">${ov.inspections || 0}</span><span class="l">Inspections to do</span></a>
          <a class="stat" href="#team/requests"><span class="n">${ov.open_requests || 0}</span><span class="l">Open requests</span></a>
          <a class="stat" href="#team/reports"><span class="n">${ov.open_reports || 0}</span><span class="l">Open reports</span></a>
        </div>
        <div class="two-col" style="margin-top:24px">
          <section class="panel" aria-labelledby="ch1"><h2 class="h4" id="ch1">Sign-ups per week</h2>
            <div class="chart" role="img" aria-label="Sign-ups per week for the last 8 weeks: ${st.signups_weekly.map((w) => w.count).join(', ')}">
              ${st.signups_weekly.map((w) => html`<div class="bar"><span class="v">${w.count}</span><i style="height:${(w.count / max) * 100}%"></i><small>${HH.fmtDate(w.week, { day: 'numeric', month: 'short' })}</small></div>`)}</div></section>
          <section class="panel" aria-labelledby="ch2"><h2 class="h4" id="ch2" style="margin-bottom:14px">Deals done</h2>
            <div class="stat-grid" style="grid-template-columns:repeat(3,1fr)">
              <div><span class="big-count" style="font-size:44px">${st.sold}</span><p class="small muted">Sold</p></div>
              <div><span class="big-count" style="font-size:44px">${st.donated}</span><p class="small muted">Donated</p></div>
              <div><span class="big-count" style="font-size:44px">${st.exchanged}</span><p class="small muted">Exchanged</p></div></div>
            <h2 class="h4" style="margin:18px 0 12px">Top categories</h2>
            <div class="hbars">${st.top_categories.map((c) => html`<div class="hbar"><span>${catName(c.category)}</span><i style="width:${(c.count / cmax) * 100}%"></i><strong>${c.count}</strong></div>`)}</div></section>
        </div>
        <section class="panel" style="margin-top:24px"><h2 class="h4" style="margin-bottom:12px">Export to a spreadsheet (CSV)</h2>
          <div class="row"><button class="btn btn-ghost btn-sm" data-export="students">${raw(icon('download'))}Students</button><button class="btn btn-ghost btn-sm" data-export="listings">${raw(icon('download'))}Listings</button>
          <button class="btn btn-ghost btn-sm" data-export="requests">${raw(icon('download'))}Requests</button><button class="btn btn-ghost btn-sm" data-export="reports">${raw(icon('download'))}Reports</button><button class="btn btn-ghost btn-sm" data-export="log">${raw(icon('download'))}Activity log</button></div></section>`.toString();
      body.onclick = async (e) => {
        const b = e.target.closest('[data-export]'); if (!b) return;
        await HH.busy(b, () => EXPORTS[b.dataset.export]()).catch(HH.errorToast);
      };
    },

    // ============================================================ STUDENTS
    async students(body, route) {
      const all = await api().adminStudents();
      const s = route.query.s || 'pending';
      const q = (route.query.q || '').toLowerCase();
      const count = (k) => all.filter((p) => p.status === k).length;
      let list = s === 'all' ? all : all.filter((p) => p.status === s);
      if (q) list = list.filter((p) => (p.full_name + ' ' + (p.private.email || '') + ' ' + (p.private.reg_no || '')).toLowerCase().includes(q));
      const manual = !!state.settings.manual_approval;
      body.innerHTML = html`
        <div class="panel-flat spread" style="margin-bottom:16px"><label class="switch"><input type="checkbox" id="manual-sw" ${manual ? raw('checked') : ''}><span class="track" aria-hidden="true"></span>
          <span><strong>Approve students manually</strong><br><span class="small muted">${manual ? 'On: new students wait for the team after entering their code.' : 'Off: students are approved as soon as they enter their e-mail code.'}</span></span></label></div>
        ${subTabs('#team/students', s, [['pending', 'Waiting', count('pending')], ['approved', 'Approved', count('approved')], ['rejected', 'Rejected', count('rejected')], ['suspended', 'Suspended', count('suspended')], ['unconfirmed', 'Code not entered', count('unconfirmed')], ['all', 'All', all.length]])}
        <div class="toolbar"><form class="row" id="st-search" role="search"><label class="sr-only" for="st-q">Search students</label><input class="input" id="st-q" value="${route.query.q || ''}" placeholder="Name, e-mail or reg. no." style="min-height:40px;width:260px;max-width:100%"><button class="btn btn-sm btn-ghost" type="submit">Search</button></form>
          <button class="btn btn-sm btn-ghost" type="button" id="st-export">${raw(icon('download'))}Export CSV</button></div>
        ${list.length ? html`<div class="bulkbar"><label class="check" style="font-size:14px"><input type="checkbox" data-select-all> Select all</label><span data-count class="muted"></span>
          <button class="btn btn-sm btn-ok" type="button" data-bulk="approved">Approve selected</button><button class="btn btn-sm btn-ghost" type="button" data-bulk="rejected">Reject selected</button></div>
        <div class="rows">${list.map((p) => html`<article class="row-card has-check" style="grid-template-columns:auto 1fr auto">
          <input type="checkbox" class="sel" value="${p.id}" aria-label="Select ${p.full_name}">
          <div style="min-width:0"><div class="row" style="gap:8px"><a class="title" href="#seller-${p.id}">${p.full_name}</a>${HH.statusBadge(HH.STUDENT_STATUS, p.status)}${p.is_admin ? html`<span class="badge badge-dark">Team</span>` : ''}</div>
            <dl class="kv small" style="margin-top:8px;grid-template-columns:130px 1fr">
              <dt>E-mail</dt><dd>${p.private.email}</dd><dt>Reg. no.</dt><dd>${p.private.reg_no}</dd>
              <dt>School</dt><dd>${p.school}${p.school_self_selected ? html` <span class="badge badge-warn">self-selected</span>` : ''}</dd>
              <dt>Phone</dt><dd>${p.private.phone}</dd><dt>Lives</dt><dd>${p.private.living === 'campus' ? 'Hostelite' + (p.private.hostel ? ' · ' + p.private.hostel : '') + (p.private.area && p.private.area !== 'NUST campus' ? ', ' + p.private.area : '') : 'Day scholar'}</dd>
              <dt>Joined</dt><dd>${HH.fmtDate(p.created_at)}</dd>
              ${p.private.status_reason ? html`<dt>Reason given</dt><dd>${p.private.status_reason}</dd>` : ''}</dl></div>
          <div class="actions">
            ${p.status !== 'approved' && p.status !== 'unconfirmed' ? html`<button class="btn btn-sm btn-ok" type="button" data-st="approved" data-id="${p.id}">${p.status === 'suspended' ? 'Unsuspend' : 'Approve'}</button>` : ''}
            ${['pending', 'unconfirmed'].includes(p.status) ? html`<button class="btn btn-sm btn-ghost" type="button" data-st="rejected" data-id="${p.id}">Reject</button>` : ''}
            ${p.status === 'approved' && !p.is_admin ? html`<button class="btn btn-sm btn-ghost btn-danger" type="button" data-st="suspended" data-id="${p.id}">Suspend</button>` : ''}
            <button class="btn btn-sm btn-ghost" type="button" data-school="${p.id}" data-cur="${p.school}">Change school</button>
          </div></article>`)}</div>` : HH.empty('No students here', '', '', 'user')}`.toString();
      const ids = selection(body);
      $('#manual-sw').addEventListener('change', async (e) => {
        try { await api().adminSetSetting('manual_approval', e.target.checked); state.settings.manual_approval = e.target.checked; HH.toast(e.target.checked ? 'Manual approval is on.' : 'Students are approved automatically.', 'ok'); HH.rerender(); }
        catch (ex) { e.target.checked = !e.target.checked; HH.errorToast(ex); }
      });
      $('#st-search').addEventListener('submit', (e) => { e.preventDefault(); location.hash = '#team/students' + HH.buildQuery({ s, q: $('#st-q').value.trim() }); });
      $('#st-export').addEventListener('click', () => EXPORTS.students());
      const setStatus = async (list, status, btn) => {
        let reason = null;
        if (status !== 'approved') {
          reason = await HH.promptDialog(status === 'rejected' ? 'Reject ' + list.length + ' student(s)' : 'Suspend student', 'Reason the student will see', { required: true, multiline: true, ok: status === 'rejected' ? 'Reject' : 'Suspend', danger: true,
            hint: status === 'suspended' ? 'Their live listings are removed and open requests cancelled.' : '' });
          if (reason == null) return;
        }
        const n = await HH.busy(btn, () => api().adminSetStudentStatus(list, status, reason));
        HH.toast(n + ' student(s) updated.', 'ok'); await HH.refreshMe(); HH.rerender();
      };
      body.onclick = async (e) => {
        const b = e.target.closest('button'); if (!b) return;
        try {
          if (b.dataset.st) await setStatus([b.dataset.id], b.dataset.st, b);
          if (b.dataset.bulk) await setStatus(ids(), b.dataset.bulk, b);
          if (b.dataset.school) {
            const schools = Array.from(new Set(HH.SCHOOLS.concat(((await api().domains()) || []).map((d) => d.school).filter(Boolean)))).sort();
            HH.modal({ title: 'Change school', body: html`<form id="sc-f" class="form"><div class="field"><label for="sc-s">School</label><select class="input" id="sc-s">${HH.options(schools, b.dataset.cur)}</select></div></form>`.toString(),
              foot: '<button class="btn btn-ghost" type="button" data-close>Cancel</button><button class="btn" type="submit" form="sc-f">Save</button>',
              onMount(d, close) { d.querySelector('#sc-f').addEventListener('submit', async (ev) => { ev.preventDefault(); try { await api().adminSetSchool(b.dataset.school, d.querySelector('#sc-s').value); close(); HH.toast('School changed.', 'ok'); HH.rerender(); } catch (ex) { HH.errorToast(ex); } }); } });
          }
        } catch (ex) { HH.errorToast(ex); }
      };
    },

    // ============================================================ LISTINGS
    async listings(body, route) {
      const all = await api().adminListings();
      const s = route.query.s || 'pending';
      const tabs = ['pending', 'payment', 'live', 'changes', 'rejected', 'removed', 'done', 'expired'];
      const ds = (l) => HH.displayStatus(l);
      const list = s === 'all' ? all : all.filter((l) => ds(l) === s);
      body.innerHTML = html`
        ${subTabs('#team/listings', s, tabs.map((k) => [k, HH.LISTING_STATUS[k].en.replace(' — renew to show again', ''), all.filter((l) => ds(l) === k).length]).concat([['all', 'All', all.length]]))}
        <div class="toolbar"><span class="muted small">Newest first.</span><button class="btn btn-sm btn-ghost" type="button" id="ls-export">${raw(icon('download'))}Export CSV</button></div>
        ${list.length ? html`${s === 'pending' ? html`<div class="bulkbar"><label class="check" style="font-size:14px"><input type="checkbox" data-select-all> Select all</label><span data-count class="muted"></span>
          <button class="btn btn-sm btn-ok" type="button" data-bulk="live">Approve selected</button></div>` : ''}
        <div class="rows">${list.map((l) => html`<article class="row-card ${s === 'pending' ? 'has-check' : ''}">
          ${s === 'pending' ? html`<input type="checkbox" class="sel" value="${l.id}" aria-label="Select ${l.title}">` : ''}${l.photos.length ? html`<button class="thumb-btn" type="button" data-view-photos="${l.id}" aria-label="View ${l.photos.length} photo(s) of ${l.title}">${HH.thumb(l)}<span class="thumb-zoom" aria-hidden="true">${raw(icon('search'))}${l.photos.length > 1 ? ' ' + l.photos.length : ''}</span></button>` : HH.thumb(l)}
          <div style="min-width:0"><a class="title" href="#item-${l.id}">${l.title}</a> <span class="small muted">#${l.id}</span>
            <div class="row small" style="gap:8px;margin-top:6px">${HH.statusBadge(HH.LISTING_STATUS, ds(l))}<span>${HH.priceLabel(l)}</span><span>${catName(l.category)}</span><span>${HH.label(HH.CONDITIONS, l.condition)}</span>${l.is_bundle ? html`<span class="badge">Bundle ×${l.bundle_items.length}</span>` : ''}${l.inspection_requested && !l.inspected_at ? html`<span class="badge badge-warn">Inspection requested</span>` : ''}${l.score != null ? html`<span class="badge badge-verified">${Number(l.score).toFixed(1)}/10</span>` : ''}</div>
            <p class="small" style="margin:6px 0 0">${l.seller ? html`<a href="#seller-${l.seller_id}">${l.seller.full_name}</a> · ${l.seller.school}` : 'Unknown seller'}${l.seller_email ? ' · ' + l.seller_email : ''} · ${HH.timeAgo(l.created_at)} · ${l.photos.length} photo(s) · ${l.area} · ${l.pickup_point}</p>
            ${l.description ? html`<p class="small muted" style="margin:6px 0 0">${l.description.slice(0, 220)}${l.description.length > 220 ? '…' : ''}</p>` : ''}
            ${l.type === 'exchange' ? html`<p class="small" style="margin:6px 0 0">Wants: ${l.exchange_for}</p>` : ''}
            ${l.admin_note ? html`<p class="note">Note: ${l.admin_note}</p>` : ''}</div>
          <div class="actions">
            <a class="btn btn-sm btn-ghost" href="#item-${l.id}">${raw(icon('eye'))}View full listing</a>
            ${['pending', 'changes', 'rejected', 'removed'].includes(l.status) ? html`<button class="btn btn-sm btn-ok" type="button" data-ls="live" data-id="${l.id}">${HH.isPaidType(l) && !(l.paid_until && new Date(l.paid_until) > new Date()) ? 'Approve → ask for payment' : 'Approve'}</button>` : ''}
            ${['pending', 'live'].includes(l.status) ? html`<button class="btn btn-sm btn-ghost" type="button" data-ls="changes" data-id="${l.id}">Ask for changes</button>` : ''}
            ${l.status === 'pending' ? html`<button class="btn btn-sm btn-ghost" type="button" data-ls="rejected" data-id="${l.id}">Reject</button>` : ''}
            ${['live', 'changes', 'pending', 'payment'].includes(l.status) ? html`<button class="btn btn-sm btn-ghost btn-danger" type="button" data-ls="removed" data-id="${l.id}">Remove</button>` : ''}
            ${['pending', 'live'].includes(l.status) ? html`<button class="btn btn-sm btn-ghost" type="button" data-inspect="${l.id}" data-title="${l.title}">${raw(icon('shield'))}${l.score != null ? 'Re-score' : 'Inspect'}</button>` : ''}
          </div></article>`)}</div>` : HH.empty('Nothing here', s === 'pending' ? 'All listings are reviewed. Nice work!' : '', '', 'box')}`.toString();
      const ids = selection(body);
      $('#ls-export').addEventListener('click', () => EXPORTS.listings());
      body.addEventListener('click', (e) => {
        const b = e.target.closest('[data-view-photos]'); if (!b) return;
        const l = all.find((x) => String(x.id) === b.dataset.viewPhotos);
        if (l) HH.photoViewer(l.photos, 0, l.title);
      });
      const setStatus = async (list, status, btn) => {
        let note = null;
        if (status !== 'live') {
          note = await HH.promptDialog({ changes: 'Ask for changes', rejected: 'Reject listing', removed: 'Remove listing' }[status], 'Note for the student', { required: true, multiline: true, ok: 'Send', danger: status !== 'changes',
            hint: status === 'changes' ? 'e.g. Please add a clear photo and say whether it was washed.' : 'The student sees this note.' });
          if (note == null) return;
        }
        const n = await HH.busy(btn, () => api().adminSetListingStatus(list, status, note));
        HH.toast(n + ' listing(s) updated.', 'ok'); HH.rerender();
      };
      body.onclick = async (e) => {
        const b = e.target.closest('button'); if (!b) return;
        try {
          if (b.dataset.ls) await setStatus([b.dataset.id], b.dataset.ls, b);
          if (b.dataset.bulk) await setStatus(ids(), 'live', b);
          if (b.dataset.inspect) inspectDialog(b.dataset.inspect, b.dataset.title);
        } catch (ex) { HH.errorToast(ex); }
      };
    },

    // ============================================================ INSPECTIONS
    async inspections(body) {
      const all = await api().adminListings();
      const todo = all.filter((l) => l.inspection_requested && !l.inspected_at && ['pending', 'live'].includes(l.status));
      const done = all.filter((l) => l.inspected_at).sort((a, b) => new Date(b.inspected_at) - new Date(a.inspected_at));
      const row = (l) => html`<article class="row-card">${HH.thumb(l)}<div style="min-width:0"><a class="title" href="#item-${l.id}">${l.title}</a> <span class="small muted">#${l.id}</span>
          <div class="row small" style="gap:8px;margin-top:6px">${HH.statusBadge(HH.LISTING_STATUS, HH.displayStatus(l))}<span>${l.seller ? l.seller.full_name : ''}</span>${l.score != null ? html`<span class="badge badge-verified">${raw(icon('shieldCheck'))}${Number(l.score).toFixed(1)}/10${l.sterilised ? ' · sterilised' : ''}</span>` : ''}</div></div>
        <div class="actions"><button class="btn btn-sm ${l.score != null ? 'btn-ghost' : ''}" type="button" data-inspect="${l.id}" data-title="${l.title}">${raw(icon('shield'))}${l.score != null ? 'Re-score' : 'Score item'}</button></div></article>`;
      body.innerHTML = html`
        <div class="panel-flat" style="margin-bottom:20px"><h2 class="h4" style="margin-bottom:10px">How the score works</h2>
          <p class="small muted" style="margin:0 0 12px">Score each part 0–10. The Verified &amp; Rated score is the weighted total out of 10.</p>${HH.rubricBars(null)}
          <form class="row" id="ins-any" style="margin-top:16px"><label for="ins-id" class="small">Inspect any listing by number</label><input class="input" id="ins-id" inputmode="numeric" style="width:120px;min-height:40px" placeholder="e.g. 104"><button class="btn btn-sm" type="submit">Open</button></form></div>
        <h2 class="h3" style="margin-bottom:14px">Waiting for inspection (${todo.length})</h2>
        ${todo.length ? html`<div class="rows">${todo.map(row)}</div>` : html`<p class="muted">No requests right now.</p>`}
        <h2 class="h3" style="margin:36px 0 14px">Inspected (${done.length})</h2>
        ${done.length ? html`<div class="rows">${done.map(row)}</div>` : html`<p class="muted">None yet.</p>`}`.toString();
      body.onclick = (e) => { const b = e.target.closest('[data-inspect]'); if (b) inspectDialog(b.dataset.inspect, b.dataset.title); };
      $('#ins-any').addEventListener('submit', (e) => {
        e.preventDefault();
        const id = Number($('#ins-id').value);
        const l = all.find((x) => x.id === id);
        if (!l) return HH.toast('No listing with that number.', 'bad');
        inspectDialog(l.id, l.title);
      });
    },

    // ============================================================ REQUESTS
    async requests(body, route) {
      const all = await api().adminRequests();
      const s = route.query.s || 'open';
      const list = s === 'all' ? all : s === 'open' ? all.filter((r) => ['pending', 'accepted'].includes(r.status)) : all.filter((r) => r.status === s);
      body.innerHTML = html`${subTabs('#team/requests', s, [['open', 'Open', all.filter((r) => ['pending', 'accepted'].includes(r.status)).length], ['completed', 'Completed', all.filter((r) => r.status === 'completed').length], ['declined', 'Declined'], ['cancelled', 'Cancelled'], ['withdrawn', 'Withdrawn'], ['all', 'All', all.length]])}
        <div class="toolbar"><span></span><button class="btn btn-sm btn-ghost" type="button" id="rq-export">${raw(icon('download'))}Export CSV</button></div>
        ${list.length ? html`<div class="table-wrap"><table class="table stackable"><caption class="sr-only">Requests</caption><thead><tr><th scope="col">#</th><th scope="col">Item</th><th scope="col">Buyer</th><th scope="col">Seller</th><th scope="col">Offer</th><th scope="col">Status</th><th scope="col">Sent</th><th scope="col"><span class="sr-only">Actions</span></th></tr></thead><tbody>
          ${list.map((r) => html`<tr><td data-label="#">${r.id}</td><td data-label="Item">${r.listing ? html`<a href="#item-${r.listing.id}">${r.listing.title}</a>` : '—'}</td>
            <td data-label="Buyer">${r.buyer ? r.buyer.full_name : '—'}</td><td data-label="Seller">${r.seller ? r.seller.full_name : '—'}</td>
            <td data-label="Offer">${r.kind === 'offer' ? HH.pkr(r.offer_price) : r.kind === 'exchange' ? 'Exchange' + (r.extra_cash ? ' + ' + HH.pkr(r.extra_cash) : '') : 'Free'}</td>
            <td data-label="Status">${HH.statusBadge(HH.REQUEST_STATUS, r.status)}</td><td data-label="Sent">${HH.fmtDate(r.created_at)}</td>
            <td>${['pending', 'accepted'].includes(r.status) ? html`<button class="btn btn-sm btn-ghost btn-danger" type="button" data-cancel="${r.id}">Cancel</button>` : ''}</td></tr>`)}
        </tbody></table></div>` : HH.empty('No requests here', '', '', 'phone')}`.toString();
      $('#rq-export').addEventListener('click', () => EXPORTS.requests());
      body.onclick = async (e) => {
        const b = e.target.closest('[data-cancel]'); if (!b) return;
        const reason = await HH.promptDialog('Cancel request #' + b.dataset.cancel, 'Reason (both students see it)', { required: true, ok: 'Cancel request', danger: true });
        if (reason == null) return;
        try { await HH.busy(b, () => api().adminCancelRequest(b.dataset.cancel, reason)); HH.toast('Request cancelled.', 'ok'); HH.rerender(); } catch (ex) { HH.errorToast(ex); }
      };
    },

    // ============================================================ REPORTS
    async reports(body, route) {
      const all = await api().adminReports();
      const s = route.query.s || 'open';
      const list = s === 'all' ? all : all.filter((r) => r.status === s);
      body.innerHTML = html`${subTabs('#team/reports', s, [['open', 'Open', all.filter((r) => r.status === 'open').length], ['resolved', 'Resolved'], ['dismissed', 'Dismissed'], ['all', 'All', all.length]])}
        ${list.length ? html`<div class="rows">${list.map((r) => html`<article class="panel-flat">
          <div class="spread"><div class="row" style="gap:8px"><span class="badge badge-bad">${(HH.byId(HH.REPORT_REASONS, r.reason) || {}).en}</span>${HH.statusBadge({ open: { en: 'Open', tone: 'warn' }, resolved: { en: 'Resolved', tone: 'ok' }, dismissed: { en: 'Dismissed', tone: 'muted' } }, r.status)}<span class="small muted">#${r.id} · ${HH.timeAgo(r.created_at)}</span></div></div>
          <p style="margin:10px 0 6px">${r.listing ? html`Listing: <a href="#item-${r.listing.id}">${r.listing.title}</a> (${r.listing.status})` : ''}${r.reported_user ? html`Student: <a href="#seller-${r.reported_user.id}">${r.reported_user.full_name}</a> (${r.reported_user.status})` : ''}${!r.listing && !r.reported_user ? 'Target was deleted' : ''}</p>
          ${r.details ? html`<p class="small" style="margin:0 0 6px">“${r.details}”</p>` : ''}
          <p class="small muted" style="margin:0">Reported by ${r.reporter ? r.reporter.full_name : 'a former student'}${r.admin_note ? ' · Team note: ' + r.admin_note : ''}</p>
          ${r.status === 'open' ? html`<div class="row" style="margin-top:12px">
            ${r.listing && ['live', 'pending', 'changes'].includes(r.listing.status) ? html`<button class="btn btn-sm btn-danger" type="button" data-remove-listing="${r.listing.id}" data-report="${r.id}">Remove listing</button>` : ''}
            ${r.reported_user && r.reported_user.status === 'approved' ? html`<button class="btn btn-sm btn-danger" type="button" data-suspend="${r.reported_user.id}" data-report="${r.id}">Suspend student</button>` : ''}
            <button class="btn btn-sm btn-ok" type="button" data-resolve="resolved" data-report="${r.id}">Mark resolved</button>
            <button class="btn btn-sm btn-ghost" type="button" data-resolve="dismissed" data-report="${r.id}">Dismiss</button></div>` : html`<div class="row" style="margin-top:10px"><button class="btn btn-sm btn-ghost" type="button" data-resolve="open" data-report="${r.id}">Reopen</button></div>`}
        </article>`)}</div>` : HH.empty('No reports here', s === 'open' ? 'All clear.' : '', '', 'box')}`.toString();
      body.onclick = async (e) => {
        const b = e.target.closest('button'); if (!b) return;
        try {
          if (b.dataset.removeListing) {
            const note = await HH.promptDialog('Remove listing', 'Note for the seller', { required: true, ok: 'Remove', danger: true }); if (note == null) return;
            await HH.busy(b, () => api().adminSetListingStatus([b.dataset.removeListing], 'removed', note));
            await api().adminResolveReport(b.dataset.report, 'resolved', 'Listing removed: ' + note);
          } else if (b.dataset.suspend) {
            const note = await HH.promptDialog('Suspend student', 'Reason the student will see', { required: true, ok: 'Suspend', danger: true }); if (note == null) return;
            await HH.busy(b, () => api().adminSetStudentStatus([b.dataset.suspend], 'suspended', note));
            await api().adminResolveReport(b.dataset.report, 'resolved', 'Student suspended: ' + note);
          } else if (b.dataset.resolve) {
            let note = null;
            if (b.dataset.resolve !== 'open') { note = await HH.promptDialog(b.dataset.resolve === 'resolved' ? 'Mark resolved' : 'Dismiss report', 'Team note (optional)', { ok: 'Save' }); if (note == null) return; }
            await HH.busy(b, () => api().adminResolveReport(b.dataset.report, b.dataset.resolve, note));
          } else return;
          HH.toast('Report updated.', 'ok'); HH.rerender();
        } catch (ex) { HH.errorToast(ex); }
      };
    },

    // ============================================================ WANTED
    async wanted(body) {
      const ws = await api().adminWanted();
      body.innerHTML = ws.length ? html`<div class="table-wrap"><table class="table stackable"><caption class="sr-only">Wanted posts</caption><thead><tr><th scope="col">Title</th><th scope="col">Student</th><th scope="col">Category</th><th scope="col">Status</th><th scope="col">Posted</th><th scope="col"><span class="sr-only">Actions</span></th></tr></thead><tbody>
        ${ws.map((w) => html`<tr><td data-label="Title">${w.title}</td><td data-label="Student">${w.user ? w.user.full_name : '—'}</td><td data-label="Category">${catName(w.category)}</td><td data-label="Status">${w.status}</td><td data-label="Posted">${HH.fmtDate(w.created_at)}</td>
          <td>${w.status === 'open' ? html`<button class="btn btn-sm btn-ghost btn-danger" type="button" data-rm-wanted="${w.id}">Remove</button>` : ''}</td></tr>`)}</tbody></table></div>`.toString()
        : HH.empty('No wanted posts', '', '', 'backpack').toString();
      body.onclick = async (e) => {
        const b = e.target.closest('[data-rm-wanted]'); if (!b) return;
        const note = await HH.promptDialog('Remove wanted post', 'Reason (for the log)', { ok: 'Remove', danger: true }); if (note == null) return;
        try { await HH.busy(b, () => api().adminRemoveWanted(b.dataset.rmWanted, note)); HH.rerender(); } catch (ex) { HH.errorToast(ex); }
      };
    },

    // ============================================================ DOMAINS
    async domains(body) {
      const ds = await api().domains();
      const schools = Array.from(new Set(HH.SCHOOLS.concat(ds.map((d) => d.school).filter(Boolean)))).sort();
      body.innerHTML = html`<div class="two-col">
        <section class="panel" aria-labelledby="dm-t"><h2 class="h4" id="dm-t" style="margin-bottom:10px">Allowed e-mail domains</h2>
          <p class="small muted">Every address ending in <strong>nust.edu.pk</strong> can always join. Domains listed here map to a school automatically; others can be added (like seecs.edu.pk). If a domain has no school, the student picks one (“self-selected”).</p>
          <div class="table-wrap"><table class="table"><caption class="sr-only">Domains</caption><thead><tr><th scope="col">Domain</th><th scope="col">School</th><th scope="col"><span class="sr-only">Actions</span></th></tr></thead><tbody>
            ${ds.map((d) => html`<tr><td class="break">@${d.domain}</td><td>${d.school || html`<span class="muted">Student picks</span>`}</td><td><button class="btn btn-sm btn-ghost btn-danger" type="button" data-rm-domain="${d.domain}" aria-label="Remove ${d.domain}">${raw(icon('trash'))}</button></td></tr>`)}
          </tbody></table></div></section>
        <section class="panel" aria-labelledby="da-t"><h2 class="h4" id="da-t" style="margin-bottom:14px">Add or update a domain</h2>
          <form class="form" id="dm-f" novalidate>
            <div class="field"><label for="dm-d">Domain</label><div class="input-group"><span class="addon">@</span><input class="input" id="dm-d" name="domain" placeholder="e.g. smme.nust.edu.pk" required></div></div>
            <div class="field"><label for="dm-s">School</label><input class="input" id="dm-s" name="school" list="dm-sl" maxlength="20" placeholder="Leave empty to let students pick"><datalist id="dm-sl">${schools.map((x) => html`<option value="${x}">`)}</datalist>
              <span class="hint">Type a new school code to add it.</span></div>
            <p class="form-error"></p><button class="btn" type="submit" style="justify-self:start">Save domain</button></form></section></div>`.toString();
      $('#dm-f').addEventListener('submit', async (e) => {
        e.preventDefault(); const f = e.target;
        try { await HH.busy(f.querySelector('[type=submit]'), () => api().adminAddDomain(f.domain.value, f.school.value.trim().toUpperCase())); state.domains = await api().domains(); HH.toast('Domain saved.', 'ok'); HH.rerender(); } catch (ex) { HH.formError(f, ex.message); }
      });
      body.onclick = async (e) => {
        const b = e.target.closest('[data-rm-domain]'); if (!b) return;
        if (!(await HH.confirmDialog('Remove @' + b.dataset.rmDomain + '?', b.dataset.rmDomain.endsWith('nust.edu.pk') ? 'Students on this domain can still join, but they will have to pick their school.' : 'New students with this domain will no longer be able to join.', 'Remove', true))) return;
        try { await api().adminRemoveDomain(b.dataset.rmDomain); state.domains = await api().domains(); HH.rerender(); } catch (ex) { HH.errorToast(ex); }
      };
    },

    // ============================================================ LOG
    async log(body) {
      const rows = await api().adminLog();
      body.innerHTML = html`<div class="toolbar"><span class="muted small">Every approval, rejection, removal, inspection and setting change.</span><button class="btn btn-sm btn-ghost" type="button" id="lg-export">${raw(icon('download'))}Export CSV</button></div>
        ${rows.length ? html`<div class="table-wrap"><table class="table stackable"><caption class="sr-only">Activity log</caption><thead><tr><th scope="col">When</th><th scope="col">Who</th><th scope="col">Action</th><th scope="col">What</th></tr></thead><tbody>
        ${rows.map((r) => html`<tr><td data-label="When" class="nowrap">${new Date(r.created_at).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}</td><td data-label="Who">${r.admin_name || '—'}</td>
          <td data-label="Action"><span class="badge">${r.action.replace(/_/g, ' ')}</span></td><td data-label="What" class="break">${r.target_type} ${r.target_type === 'listing' ? html`<a href="#item-${r.target_id}">#${r.target_id}</a>` : ''} ${r.details || ''}</td></tr>`)}</tbody></table></div>` : HH.empty('Nothing logged yet', '', '', 'books')}`.toString();
      $('#lg-export').addEventListener('click', () => EXPORTS.log());
    },

    // ============================================================ SETTINGS
    async settings(body) {
      const s = await api().settings();
      body.innerHTML = html`<div class="two-col">
        <section class="panel"><h2 class="h4" style="margin-bottom:14px">Students</h2>
          <label class="switch"><input type="checkbox" data-setting="manual_approval" ${s.manual_approval ? raw('checked') : ''}><span class="track" aria-hidden="true"></span><span><strong>Approve students manually</strong><br><span class="small muted">Off: the NUST e-mail code is enough and students are approved straight away. On: accounts wait for the team.</span></span></label></section>
        <section class="panel"><h2 class="h4" style="margin-bottom:14px">Semester-end “Moving out” mode</h2>
          <label class="switch"><input type="checkbox" data-setting="moving_out_mode" ${s.moving_out_mode ? raw('checked') : ''}><span class="track" aria-hidden="true"></span><span><strong>Show the moving-out banner</strong><br><span class="small muted">Adds a banner, a home-page section and the quick multi-item form.</span></span></label>
          <form class="form" id="mo-msg" style="margin-top:16px"><div class="field"><label for="mo-m">Banner message</label><input class="input" id="mo-m" maxlength="160" value="${s.moving_out_message || ''}"></div><button class="btn btn-sm" type="submit" style="justify-self:start">Save message</button></form></section></div>`.toString();
      body.addEventListener('change', async (e) => {
        const k = e.target.dataset.setting; if (!k) return;
        try { await api().adminSetSetting(k, e.target.checked); state.settings[k] = e.target.checked; HH.renderBanner(); HH.toast('Saved.', 'ok'); } catch (ex) { e.target.checked = !e.target.checked; HH.errorToast(ex); }
      });
      $('#mo-msg').addEventListener('submit', async (e) => {
        e.preventDefault();
        try { const v = $('#mo-m').value.trim(); await api().adminSetSetting('moving_out_message', v); state.settings.moving_out_message = v; HH.renderBanner(); HH.toast('Saved.', 'ok'); } catch (ex) { HH.errorToast(ex); }
      });
    }
  };

  // ---------------------------------------------------------------- inspection dialog
  async function inspectDialog(id, title) {
    const cur = await api().adminGetInspection(id).catch(() => null);
    const v = (k) => (cur ? cur[k] : 8);
    HH.modal({
      title: 'Inspect: ' + title, wide: true,
      body: html`<form class="rubric-form" id="ins-f">
        ${HH.RUBRIC.map((r) => html`<div class="r"><label for="ins-${r.id}">${r.en} <span class="muted small">(${Math.round(r.weight * 100)}%)</span></label>
          <input type="range" id="ins-${r.id}" name="${r.id}" min="0" max="10" step="0.5" value="${v(r.id)}"><output for="ins-${r.id}" id="o-${r.id}">${Number(v(r.id)).toFixed(1)}</output></div>`)}
        <label class="check"><input type="checkbox" name="sterilised" ${cur && cur.sterilised ? raw('checked') : ''}> Sterilised / cleaned by the team</label>
        <div class="field"><label for="ins-n">Notes (shown on the item page)</label><textarea class="input" id="ins-n" name="notes" maxlength="1000">${cur ? cur.notes || '' : ''}</textarea></div>
        <div class="score-pill" aria-live="polite">Verified &amp; Rated score <strong id="ins-score">—</strong>/10</div><p class="form-error"></p></form>`.toString(),
      foot: '<button class="btn btn-ghost" type="button" data-close>Cancel</button><button class="btn" type="submit" form="ins-f">Save score</button>',
      onMount(d, close) {
        const f = d.querySelector('#ins-f');
        const calc = () => {
          let s = 0;
          HH.RUBRIC.forEach((r) => { const x = Number(f[r.id].value); d.querySelector('#o-' + r.id).textContent = x.toFixed(1); s += x * r.weight; });
          d.querySelector('#ins-score').textContent = (Math.round(s * 10) / 10).toFixed(1);
        };
        f.addEventListener('input', calc); calc();
        f.addEventListener('submit', async (e) => {
          e.preventDefault();
          const sc = {}; HH.RUBRIC.forEach((r) => { sc[r.id] = Number(f[r.id].value); });
          try { const score = await HH.busy(d.querySelector('[type=submit]'), () => api().adminSaveInspection(id, sc, f.sterilised.checked, f.notes.value)); close(); HH.toast('Saved: ' + Number(score).toFixed(1) + '/10', 'ok'); HH.rerender(); }
          catch (ex) { HH.formError(f, ex.message); }
        });
      }
    });
  }

  // ---------------------------------------------------------------- CSV exports
  const EXPORTS = {
    async students() {
      const rows = await api().adminStudents();
      exportCsv('students', rows.map((p) => ({ id: p.id, name: p.full_name, email: p.private.email, reg_no: p.private.reg_no, school: p.school,
        school_self_selected: p.school_self_selected, status: p.status, phone: p.private.phone, living: p.private.living, area: p.private.area,
        hostel: p.private.hostel, deals: p.deals_done, rating: HH.rating(p), joined: p.created_at, team: p.is_admin })));
    },
    async listings() {
      const rows = await api().adminListings();
      exportCsv('listings', rows.map((l) => ({ id: l.id, title: l.title, type: l.type, price: l.price, category: l.category, condition: l.condition,
        status: HH.displayStatus(l), seller: l.seller ? l.seller.full_name : '', seller_email: l.seller_email || '', area: l.area, pickup: l.pickup_point,
        score: l.score, sterilised: l.sterilised, bundle: l.is_bundle ? l.bundle_items : '', moving_out: l.moving_out, created: l.created_at, expires: l.expires_at, admin_note: l.admin_note })));
    },
    async requests() {
      const rows = await api().adminRequests();
      exportCsv('requests', rows.map((r) => ({ id: r.id, item: r.listing ? r.listing.title : '', buyer: r.buyer ? r.buyer.full_name : '', seller: r.seller ? r.seller.full_name : '',
        kind: r.kind, offer: r.offer_price, extra_cash: r.extra_cash, exchange_text: r.exchange_text, status: r.status, sent: r.created_at, completed: r.completed_at })));
    },
    async reports() {
      const rows = await api().adminReports();
      exportCsv('reports', rows.map((r) => ({ id: r.id, reason: r.reason, details: r.details, status: r.status, listing: r.listing ? r.listing.title : '',
        student: r.reported_user ? r.reported_user.full_name : '', reporter: r.reporter ? r.reporter.full_name : '', created: r.created_at, note: r.admin_note })));
    },
    async log() {
      const rows = await api().adminLog();
      exportCsv('activity-log', rows.map((r) => ({ when: r.created_at, who: r.admin_name, action: r.action, type: r.target_type, target: r.target_id, details: r.details })));
    }
  };
})();
