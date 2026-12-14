/* Hostel Hub360 — shared helpers and constants */
(function () {
  'use strict';
  const HH = (window.HH = window.HH || {});

  // ---------- safe HTML templating ----------
  const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ESC[c]);
  class Raw { constructor(s) { this.s = s; } toString() { return this.s; } }
  const raw = (s) => new Raw(String(s == null ? '' : s));
  function renderVal(v) {
    if (v == null || v === false || v === true) return '';
    if (v instanceof Raw) return v.s;
    if (Array.isArray(v)) return v.map(renderVal).join('');
    return esc(v);
  }
  function html(strings, ...vals) {
    let out = '';
    for (let i = 0; i < strings.length; i++) {
      out += strings[i];
      if (i < vals.length) out += renderVal(vals[i]);
    }
    return new Raw(out);
  }

  // ---------- constants ----------
  const CATEGORIES = [
    { id: 'bedding', en: 'Bedding', ur: 'بستر' },
    { id: 'cooling', en: 'Coolers & heaters', ur: 'کولر اور ہیٹر' },
    { id: 'kitchen', en: 'Kitchen', ur: 'کچن کا سامان' },
    { id: 'books', en: 'Books & notes', ur: 'کتابیں اور نوٹس' },
    { id: 'electronics', en: 'Electronics', ur: 'الیکٹرانکس' },
    { id: 'furniture', en: 'Furniture', ur: 'فرنیچر' },
    { id: 'clothes', en: 'Clothes & shoes', ur: 'کپڑے اور جوتے' },
    { id: 'study', en: 'Study supplies', ur: 'پڑھائی کا سامان' },
    { id: 'sports', en: 'Sports & fitness', ur: 'کھیل اور فٹنس' },
    { id: 'other', en: 'Other', ur: 'دیگر' }
  ];
  const TYPES = [
    { id: 'sell', en: 'For sale', ur: 'برائے فروخت', short: 'Buy' },
    { id: 'exchange', en: 'Exchange', ur: 'تبادلہ', short: 'Exchange' },
    { id: 'donate', en: 'Free', ur: 'مفت', short: 'Free' }
  ];
  const CONDITIONS = [
    { id: 'new', en: 'New', ur: 'نیا' },
    { id: 'like_new', en: 'Like new', ur: 'نئے جیسا' },
    { id: 'good', en: 'Good', ur: 'اچھا' },
    { id: 'fair', en: 'Fair', ur: 'ٹھیک' },
    { id: 'needs_repair', en: 'Needs repair', ur: 'مرمت طلب' }
  ];
  const AREAS = ['NUST campus', 'H-12', 'H-13', 'G-11', 'Other'];
  const OFF_CAMPUS_AREAS = ['H-12', 'H-13', 'G-11', 'Other'];
  const PICKUP_POINTS = [
    'C1 — Concordia 1', 'C2 — Concordia 2', 'C3 — Concordia 3', 'Central Library',
    'Gate 1', 'Gate 2', 'Gate 4', 'Student Centre', 'My hostel gate', 'Off campus — agree in chat'
  ];
  const HOSTELS = [
    'Rumi Hostel', 'Ghazali Hostel', 'Razi Hostel', 'Attar Hostel', 'Liaquat Hostel', 'Beruni Hostel',
    'Johar Hostel', 'Hajveri Hostel', 'Zakariya Hostel', 'Fatima Hostel', 'Zainab Hostel', 'Ayesha Hostel',
    'Khadija Hostel', 'Amna Hostel'
  ];
  const SCHOOLS = ['SEECS', 'SMME', 'SCEE', 'SCME', 'S3H', 'SADA', 'ASAB', 'SNS', 'SINES', 'IGIS', 'NLS',
    'JSPPL', 'CIPS', 'NSHS', 'CEME', 'NBS'];
  const DEFAULT_DOMAINS = [
    ['seecs.nust.edu.pk', 'SEECS'], ['seecs.edu.pk', 'SEECS'], ['smme.nust.edu.pk', 'SMME'],
    ['scee.nust.edu.pk', 'SCEE'], ['scme.nust.edu.pk', 'SCME'], ['s3h.nust.edu.pk', 'S3H'],
    ['sada.nust.edu.pk', 'SADA'], ['asab.nust.edu.pk', 'ASAB'], ['sns.nust.edu.pk', 'SNS'],
    ['sines.nust.edu.pk', 'SINES'], ['igis.nust.edu.pk', 'IGIS'], ['nls.nust.edu.pk', 'NLS'],
    ['jsppl.nust.edu.pk', 'JSPPL'], ['cips.nust.edu.pk', 'CIPS'], ['nshs.nust.edu.pk', 'NSHS'],
    ['ceme.nust.edu.pk', 'CEME'], ['nbs.nust.edu.pk', 'NBS'],
    ['student.nust.edu.pk', null], ['nust.edu.pk', null]
  ].map(([domain, school]) => ({ domain, school }));
  const REPORT_REASONS = [
    { id: 'scam', en: 'Scam or fraud' },
    { id: 'prohibited', en: 'Prohibited item' },
    { id: 'offensive', en: 'Offensive content' },
    { id: 'wrong_info', en: 'Wrong or misleading details' },
    { id: 'harassment', en: 'Harassment or unsafe behaviour' },
    { id: 'spam', en: 'Spam' },
    { id: 'other', en: 'Something else' }
  ];
  const RUBRIC = [
    { id: 'functional', en: 'Functional operation', weight: 0.30 },
    { id: 'structure', en: 'Structure & physical integrity', weight: 0.25 },
    { id: 'cleanliness', en: 'Cleanliness & hygiene', weight: 0.25 },
    { id: 'aesthetics', en: 'Aesthetics', weight: 0.10 },
    { id: 'completeness', en: 'Completeness', weight: 0.10 }
  ];
  const HELP_DESKS = [
    { place: 'Concordia 1', when: 'Move-in and move-out weeks' },
    { place: 'Concordia 2', when: 'Move-in and move-out weeks' },
    { place: 'Concordia 3', when: 'Move-in and move-out weeks' },
    { place: 'Gate 2', when: 'Orientation and exam weeks' },
    { place: 'Gate 4', when: 'Orientation and exam weeks' }
  ];
  const LISTING_STATUS = {
    pending: { en: 'Waiting for approval', tone: 'wait' },
    payment: { en: 'Approved — pay to publish', tone: 'warn' },
    live: { en: 'Live', tone: 'ok' },
    changes: { en: 'Changes needed', tone: 'warn' },
    rejected: { en: 'Rejected', tone: 'bad' },
    removed: { en: 'Removed', tone: 'bad' },
    done: { en: 'Done', tone: 'muted' },
    expired: { en: 'Expired — renew to show again', tone: 'warn' }
  };
  const REQUEST_STATUS = {
    pending: { en: 'Waiting for reply', tone: 'wait' },
    accepted: { en: 'Accepted', tone: 'ok' },
    declined: { en: 'Declined', tone: 'bad' },
    withdrawn: { en: 'Withdrawn', tone: 'muted' },
    cancelled: { en: 'Cancelled', tone: 'bad' },
    completed: { en: 'Completed', tone: 'muted' }
  };
  const STUDENT_STATUS = {
    unconfirmed: { en: 'Code not entered', tone: 'muted' },
    pending: { en: 'Waiting for approval', tone: 'wait' },
    approved: { en: 'Approved', tone: 'ok' },
    rejected: { en: 'Rejected', tone: 'bad' },
    suspended: { en: 'Suspended', tone: 'bad' }
  };

  const byId = (list, id) => list.find((x) => x.id === id);
  const lang = () => (document.documentElement.lang === 'ur' ? 'ur' : 'en');
  const label = (list, id) => {
    const x = byId(list, id);
    if (!x) return id || '';
    return (lang() === 'ur' && x.ur) || x.en;
  };

  // ---------- e-mail rules (mirrors the database) ----------
  const emailDomain = (email) => String(email || '').trim().toLowerCase().split('@')[1] || '';
  const EMAIL_RE = /^[a-z0-9._%+\-]+@[a-z0-9\-]+(\.[a-z0-9\-]+)+$/i;
  function emailRule(email, domains) {
    const e = String(email || '').trim().toLowerCase();
    if (!EMAIL_RE.test(e)) return { allowed: false, reason: 'Enter a valid e-mail address.' };
    const d = emailDomain(e);
    const row = (domains || DEFAULT_DOMAINS).find((x) => x.domain === d);
    const nust = d === 'nust.edu.pk' || d.endsWith('.nust.edu.pk');
    if (!nust && !row) {
      return { allowed: false, reason: 'Use your NUST university e-mail (ending in nust.edu.pk or seecs.edu.pk). Gmail, Yahoo and other addresses cannot join.' };
    }
    return { allowed: true, school: row ? row.school : null, domain: d };
  }
  const passwordOk = (p) => typeof p === 'string' && p.length >= 8 && /[A-Za-z]/.test(p) && /\d/.test(p);
  const normPhone = (p) => String(p || '').replace(/[\s\-()]/g, '');
  const phoneOk = (p) => /^\+?\d{10,15}$/.test(normPhone(p));

  // ---------- formatting ----------
  const nf = new Intl.NumberFormat('en-PK');
  const pkr = (n) => 'PKR ' + nf.format(Math.round(Number(n) || 0));
  function priceLabel(l) {
    if (l.type === 'sell') return pkr(l.price);
    if (l.type === 'exchange') return lang() === 'ur' ? 'تبادلہ' : 'Exchange';
    return lang() === 'ur' ? 'مفت' : 'Free';
  }
  function fmtDate(d, opts) {
    if (!d) return '';
    return new Date(d).toLocaleDateString(lang() === 'ur' ? 'ur-PK' : 'en-GB',
      opts || { day: 'numeric', month: 'short', year: 'numeric' });
  }
  function timeAgo(d) {
    if (!d) return '';
    const s = Math.max(0, (Date.now() - new Date(d).getTime()) / 1000);
    if (s < 60) return 'just now';
    if (s < 3600) return Math.floor(s / 60) + ' min ago';
    if (s < 86400) return Math.floor(s / 3600) + ' h ago';
    if (s < 86400 * 30) return Math.floor(s / 86400) + ' d ago';
    return fmtDate(d);
  }
  const daysLeft = (d) => Math.ceil((new Date(d).getTime() - Date.now()) / 86400000);
  const isExpired = (l) => l.status === 'live' && l.expires_at && new Date(l.expires_at) < new Date();
  const displayStatus = (l) => (isExpired(l) ? 'expired' : l.status);
  const PAID_TYPES = ['sell', 'exchange'];
  const isPaidType = (l) => !!l && PAID_TYPES.includes(l.type);
  const DEFAULT_PLANS = [{ days: 7, price: 150 }, { days: 14, price: 250 }];
  const PAYMENT_STATUS = {
    submitted: { en: 'Waiting for the team to check', tone: 'wait' },
    confirmed: { en: 'Confirmed', tone: 'ok' },
    rejected: { en: 'Not confirmed', tone: 'bad' },
    refunded: { en: 'Refunded', tone: 'muted' }
  };

  function rating(p) {
    if (!p || !p.rating_count) return null;
    return Math.round((p.rating_sum / p.rating_count) * 10) / 10;
  }
  function sellerBadges(p) {
    const out = [];
    if (!p) return out;
    if (p.resp_count >= 3 && p.resp_minutes / p.resp_count <= 360) out.push({ id: 'fast', en: 'Fast responder', ur: 'فوری جواب' });
    if (p.deals_done >= 10) out.push({ id: 'deals10', en: '10 deals', ur: '10 سودے' });
    if (p.donations_done >= 5) out.push({ id: 'donor', en: 'Top donor', ur: 'بہترین عطیہ دہندہ' });
    return out;
  }
  const initials = (name) => String(name || '?').trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase();

  // ---------- images ----------
  async function shrinkImage(file, maxSide, quality) {
    maxSide = maxSide || 1280; quality = quality || 0.82;
    if (!/^image\//.test(file.type)) throw new Error('Please choose a photo (JPG, PNG or WebP).');
    if (file.size > 25 * 1024 * 1024) throw new Error('That photo is too large (over 25 MB).');
    let bmp;
    try {
      bmp = await createImageBitmap(file);
    } catch (e) {
      bmp = await new Promise((res, rej) => {
        const img = new Image();
        img.onload = () => res(img);
        img.onerror = () => rej(new Error('Could not read that photo.'));
        img.src = URL.createObjectURL(file);
      });
    }
    const w = bmp.width, h = bmp.height;
    const scale = Math.min(1, maxSide / Math.max(w, h));
    const c = document.createElement('canvas');
    c.width = Math.round(w * scale); c.height = Math.round(h * scale);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(bmp, 0, 0, c.width, c.height);
    const blob = await new Promise((res) => c.toBlob(res, 'image/jpeg', quality));
    return { blob, dataUrl: c.toDataURL('image/jpeg', quality), width: c.width, height: c.height };
  }

  // ---------- misc ----------
  const uid = () => (crypto.randomUUID ? crypto.randomUUID() : 'id-' + Math.random().toString(36).slice(2) + Date.now().toString(36));
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const clamp = (n, a, b) => Math.min(b, Math.max(a, n));
  function debounce(fn, ms) {
    let t;
    return function (...args) { clearTimeout(t); t = setTimeout(() => fn.apply(this, args), ms); };
  }
  function toCSV(rows) {
    if (!rows.length) return '';
    const cols = Object.keys(rows[0]);
    const cell = (v) => {
      if (v == null) return '';
      let s = Array.isArray(v) ? v.join('; ') : typeof v === 'object' ? JSON.stringify(v) : String(v);
      if (/^[=+\-@]/.test(s)) s = "'" + s; // stop spreadsheet formula injection
      return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
    };
    return [cols.join(','), ...rows.map((r) => cols.map((c) => cell(r[c])).join(','))].join('\r\n');
  }
  function download(name, text, type) {
    const blob = new Blob(['﻿' + text], { type: type || 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }
  function parseHash(hash) {
    const h = String(hash || '').replace(/^#\/?/, '');
    const [path, qs] = h.split('?');
    const query = Object.fromEntries(new URLSearchParams(qs || ''));
    const parts = (path || 'home').split('/').filter(Boolean);
    let first = parts[0] || 'home';
    let arg = null;
    const m = first.match(/^(item|seller|chat|edit|wanted|pay)-(.+)$/);
    if (m) { first = m[1]; arg = decodeURIComponent(m[2]); }
    return { name: first, arg, sub: parts[1] || null, query, path: path || 'home' };
  }
  function buildQuery(obj) {
    const p = new URLSearchParams();
    Object.entries(obj).forEach(([k, v]) => { if (v !== '' && v != null && v !== false) p.set(k, v === true ? '1' : v); });
    const s = p.toString();
    return s ? '?' + s : '';
  }

  Object.assign(HH, {
    esc, raw, html, renderVal,
    CATEGORIES, TYPES, CONDITIONS, AREAS, OFF_CAMPUS_AREAS, PICKUP_POINTS, HOSTELS, SCHOOLS, DEFAULT_DOMAINS,
    REPORT_REASONS, RUBRIC, HELP_DESKS, LISTING_STATUS, REQUEST_STATUS, STUDENT_STATUS,
    byId, label, lang, emailDomain, emailRule, passwordOk, normPhone, phoneOk,
    pkr, priceLabel, fmtDate, timeAgo, daysLeft, isExpired, displayStatus, PAID_TYPES, isPaidType, DEFAULT_PLANS, PAYMENT_STATUS, rating, sellerBadges, initials,
    shrinkImage, uid, sleep, clamp, debounce, toCSV, download, parseHash, buildQuery
  });
})();
