/* Hostel Hub360 — DEMO backend.
 * Keeps everything in this browser (localStorage). It follows the same rules
 * as the real database (schema.sql) so the demo behaves like the live site.
 * Verification codes are shown on screen instead of being e-mailed. */
(function () {
  'use strict';
  const HH = (window.HH = window.HH || {});
  const KEY = 'hh360-demo-v1';
  const SKEY = 'hh360-demo-session';
  const DAY = 86400000;
  const iso = (ms) => new Date(ms).toISOString();
  const now = () => new Date().toISOString();
  const clone = (x) => JSON.parse(JSON.stringify(x));
  class AppError extends Error { constructor(m, code) { super(m); this.code = code; } }
  const fail = (m, code) => { throw new AppError(m, code); };

  let S = null;            // state
  let sessionId = null;    // signed-in user id
  const listeners = new Set();

  // ---------------------------------------------------------------- seed
  function seed() {
    const t = Date.now();
    const P = (id, full_name, school, extra) => Object.assign({
      id, full_name, school, school_self_selected: false, status: 'approved', is_admin: false,
      deals_done: 0, donations_done: 0, rating_sum: 0, rating_count: 0, resp_count: 0, resp_minutes: 0,
      created_at: iso(t - 120 * DAY), approved_at: iso(t - 120 * DAY)
    }, extra || {});
    const PV = (id, email, reg_no, phone, living, area, hostel) => ({
      id, email, reg_no, phone, living, area, hostel, email_notifications: true, status_reason: null, agreed_terms_at: iso(t - 120 * DAY)
    });
    const profiles = [
      P('u-ayesha', 'Ayesha Malik', 'SEECS', { deals_done: 4, donations_done: 1, rating_sum: 19, rating_count: 4, resp_count: 5, resp_minutes: 600, created_at: iso(t - 200 * DAY) }),
      P('u-team', 'Hub Team', 'SEECS', { is_admin: true, created_at: iso(t - 400 * DAY) }),
      P('u-hamza', 'Hamza Tariq', 'SMME', { deals_done: 12, rating_sum: 55, rating_count: 12, resp_count: 14, resp_minutes: 1400 }),
      P('u-zara', 'Zara Ahmed', 'NBS', { deals_done: 3, donations_done: 6, rating_sum: 14, rating_count: 3, resp_count: 4, resp_minutes: 2600 }),
      P('u-bilal', 'Bilal Khan', 'SCME', { deals_done: 6, rating_sum: 26, rating_count: 6, resp_count: 7, resp_minutes: 900 }),
      P('u-fatima', 'Fatima Noor', 'S3H', { deals_done: 2, donations_done: 5, rating_sum: 10, rating_count: 2 }),
      P('u-usman', 'Usman Iqbal', 'SINES', { deals_done: 1, rating_sum: 4, rating_count: 1 }),
      P('u-sana', 'Sana Javed', 'SADA', { school_self_selected: true }),
      P('u-ali', 'Ali Raza', 'CEME', { status: 'pending', approved_at: null, created_at: iso(t - 1 * DAY) }),
      P('u-maryam', 'Maryam Siddiqui', 'ASAB', { status: 'pending', approved_at: null, created_at: iso(t - 2 * DAY) }),
      P('u-omer', 'Omer Farooq', 'SNS', { status: 'unconfirmed', approved_at: null, created_at: iso(t - 3 * DAY), school_self_selected: true }),
      P('u-kamran', 'Kamran Shah', 'IGIS', { status: 'rejected', approved_at: null, created_at: iso(t - 9 * DAY) })
    ];
    const priv = [
      PV('u-ayesha', 'ayesha.malik@seecs.edu.pk', '2022-SEECS-0412', '03001234567', 'campus', 'NUST campus', 'Fatima Hostel'),
      PV('u-team', 'team@seecs.nust.edu.pk', 'TEAM-001', '03000000000', 'campus', 'NUST campus', 'Hub office'),
      PV('u-hamza', 'hamza.tariq@smme.nust.edu.pk', '2021-SMME-0098', '03111234567', 'campus', 'NUST campus', 'Rumi Hostel'),
      PV('u-zara', 'zara.ahmed@nbs.nust.edu.pk', '2023-NBS-0221', '03211234567', 'campus', 'H-13', 'Sunrise Girls Hostel'),
      PV('u-bilal', 'bilal.khan@scme.nust.edu.pk', '2022-SCME-0310', '03331234567', 'campus', 'G-11', 'Al-Noor Hostel'),
      PV('u-fatima', 'fatima.noor@s3h.nust.edu.pk', '2021-S3H-0044', '03451234567', 'campus', 'NUST campus', 'Zainab Hostel'),
      PV('u-usman', 'usman.iqbal@sines.nust.edu.pk', '2023-SINES-0012', '03011112222', 'campus', 'NUST campus', 'Ghazali Hostel'),
      PV('u-sana', 'sana.javed@student.nust.edu.pk', '2024-SADA-0101', '03022223333', 'campus', 'NUST campus', 'Ayesha Hostel'),
      PV('u-ali', 'ali.raza@ceme.nust.edu.pk', '2024-CEME-0777', '03033334444', 'campus', 'H-12', 'Green View Hostel'),
      PV('u-maryam', 'maryam.s@asab.nust.edu.pk', '2024-ASAB-0150', '03044445555', 'campus', 'NUST campus', 'Khadija Hostel'),
      PV('u-omer', 'omer.farooq@nust.edu.pk', '2024-SNS-0033', '03055556666', 'campus', 'NUST campus', 'Razi Hostel'),
      PV('u-kamran', 'kamran.shah@igis.nust.edu.pk', '2020-IGIS-0009', '03066667777', 'campus', 'NUST campus', 'Attar Hostel')
    ];
    priv.find((p) => p.id === 'u-kamran').status_reason = 'Registration number does not match NUST records. Visit a help desk with your student card.';
    const users = priv.map((p) => ({ id: p.id, email: p.email, password: 'demo1234', confirmed: p.id !== 'u-omer', code: p.id === 'u-omer' ? '482913' : null }));

    let lid = 101;
    const L = (seller_id, o) => Object.assign({
      id: lid++, seller_id, type: 'sell', description: '', condition: 'good', price: null, exchange_for: null,
      is_bundle: false, bundle_items: [], area: 'NUST campus', pickup_point: 'C1 — Concordia 1', photos: [],
      inspection_requested: false, status: 'live', admin_note: null, reserved: false, moving_out: false,
      score: null, sterilised: false, inspected_at: null, expires_at: iso(t + 50 * DAY),
      created_at: iso(t - 3 * DAY), updated_at: iso(t - 3 * DAY), approved_at: iso(t - 3 * DAY)
    }, o);
    const listings = [
      L('u-bilal', { title: 'Room air cooler, 40 L', category: 'cooling', price: 9500, condition: 'good', area: 'G-11', pickup_point: 'Gate 4', description: 'Super General 40 litre cooler. Cools a single room well. Water pump replaced last summer. Wheels work.', score: 8.7, sterilised: true, inspected_at: iso(t - 2 * DAY), inspection_requested: true, approved_at: iso(t - 2.2 * DAY), reserved: true }),
      L('u-hamza', { title: 'Single foam mattress with cover', category: 'bedding', price: 3500, condition: 'like_new', pickup_point: 'C2 — Concordia 2', description: '6 inch Diamond foam, one year old. Washable zip cover included. Steam cleaned by the Hub team.', score: 9.6, sterilised: true, inspected_at: iso(t - 1 * DAY), inspection_requested: true, approved_at: iso(t - 0.5 * DAY) }),
      L('u-ayesha', { type: 'exchange', title: 'Casio fx-991ES Plus calculator', category: 'study', exchange_for: 'Engineering drawing set or a desk lamp', condition: 'like_new', pickup_point: 'Central Library', description: 'Works perfectly, new battery. Allowed in NUST exams.', approved_at: iso(t - 0.3 * DAY) }),
      L('u-zara', { type: 'donate', title: 'Melamine dinner plates (set of 4)', category: 'kitchen', area: 'H-13', pickup_point: 'Off campus — agree in chat', moving_out: true, description: 'Graduating! Clean and unchipped.', approved_at: iso(t - 1.2 * DAY) }),
      L('u-usman', { type: 'exchange', title: 'NUST hoodie, size M', category: 'clothes', exchange_for: 'Size L hoodie', condition: 'good', pickup_point: 'Gate 2', approved_at: iso(t - 1.5 * DAY) }),
      L('u-fatima', { type: 'donate', title: 'First-year calculus and physics textbooks', category: 'books', condition: 'good', pickup_point: 'Central Library', description: 'Thomas Calculus (12th ed.) and Halliday Physics. Some pencil notes inside.', approved_at: iso(t - 2.5 * DAY) }),
      L('u-hamza', { title: 'Electric kettle, 1.7 L', category: 'kitchen', price: 1800, condition: 'good', area: 'H-13', pickup_point: 'Gate 2', score: 8.8, sterilised: true, inspected_at: iso(t - 4 * DAY), inspection_requested: true, approved_at: iso(t - 4 * DAY) }),
      L('u-ayesha', { title: 'Adjustable study lamp', category: 'electronics', price: 1200, condition: 'good', area: 'NUST campus', pickup_point: 'My hostel gate', description: 'LED lamp with 3 brightness levels. USB powered.', approved_at: iso(t - 5 * DAY) }),
      L('u-bilal', { title: 'Wooden study chair', category: 'furniture', price: 4000, condition: 'fair', area: 'G-11', pickup_point: 'Gate 4', approved_at: iso(t - 6 * DAY) }),
      L('u-usman', { type: 'donate', title: 'Running shoes, size 42', category: 'clothes', condition: 'fair', pickup_point: 'Gate 2', approved_at: iso(t - 6.5 * DAY) }),
      L('u-zara', { title: 'Oil-filled heater, 9 fins', category: 'cooling', price: 6500, condition: 'good', area: 'H-13', pickup_point: 'Off campus — agree in chat', score: 7.9, sterilised: false, inspected_at: iso(t - 7 * DAY), approved_at: iso(t - 7 * DAY) }),
      L('u-hamza', { title: 'Study table with drawer', category: 'furniture', price: 5500, condition: 'good', pickup_point: 'C1 — Concordia 1', approved_at: iso(t - 8 * DAY) }),
      L('u-fatima', { title: 'Pedestal fan', category: 'cooling', price: 3000, condition: 'good', pickup_point: 'C3 — Concordia 3', approved_at: iso(t - 9 * DAY) }),
      L('u-bilal', { title: 'Small room cooler', category: 'cooling', price: 6500, area: 'G-11', pickup_point: 'Gate 4', moving_out: true, description: 'Works well, cools a single room. Moving out after finals.', approved_at: iso(t - 1 * DAY) }),
      L('u-sana', { title: 'Sony wireless headphones', category: 'electronics', price: 7500, condition: 'like_new', pickup_point: 'Student Centre', approved_at: iso(t - 10 * DAY) }),
      L('u-zara', { type: 'donate', title: 'Winter quilt (razai)', category: 'bedding', condition: 'good', area: 'H-13', pickup_point: 'Off campus — agree in chat', moving_out: true, score: 8.2, sterilised: true, inspected_at: iso(t - 2 * DAY), approved_at: iso(t - 2 * DAY) }),
      L('u-usman', { title: 'Dumbbell set, 2 × 5 kg', category: 'sports', price: 2500, condition: 'good', pickup_point: 'Gate 2', approved_at: iso(t - 11 * DAY) }),
      L('u-hamza', { type: 'exchange', title: 'Engineering drawing set', category: 'study', exchange_for: 'Scientific calculator', condition: 'good', pickup_point: 'C2 — Concordia 2', approved_at: iso(t - 12 * DAY) }),
      L('u-sana', { title: 'Steam iron', category: 'electronics', price: 1500, condition: 'good', pickup_point: 'Student Centre', approved_at: iso(t - 13 * DAY) }),
      L('u-fatima', { title: 'Backpack, laptop pocket', category: 'other', price: 1400, condition: 'good', pickup_point: 'C3 — Concordia 3', approved_at: iso(t - 14 * DAY) }),
      // waiting for the team
      L('u-hamza', { title: 'Mini bookshelf, 3 shelves', category: 'furniture', price: 2200, status: 'pending', approved_at: null, created_at: iso(t - 0.2 * DAY), inspection_requested: true }),
      L('u-usman', { title: 'HP laptop charger 65 W', category: 'electronics', price: 2000, status: 'pending', approved_at: null, created_at: iso(t - 0.1 * DAY) }),
      L('u-sana', { type: 'donate', title: 'Plastic shoe rack', category: 'furniture', status: 'pending', approved_at: null, created_at: iso(t - 0.4 * DAY) }),
      // Ayesha's own other states
      L('u-ayesha', { title: 'Pillow and bedsheet set', category: 'bedding', price: 900, status: 'changes', admin_note: 'Please add a clear photo of the bedsheet and say if it was washed.', approved_at: null, created_at: iso(t - 1 * DAY) }),
      L('u-ayesha', { title: 'Mug and cereal bowl', category: 'kitchen', price: 300, status: 'live', expires_at: iso(t - 2 * DAY), created_at: iso(t - 62 * DAY), approved_at: iso(t - 62 * DAY) }),
      // sold history (for price suggestions + stats)
      L('u-hamza', { title: 'Air cooler, 35 L', category: 'cooling', price: 8000, status: 'done', created_at: iso(t - 40 * DAY), approved_at: iso(t - 40 * DAY) }),
      L('u-bilal', { title: 'Room cooler with stand', category: 'cooling', price: 10000, status: 'done', created_at: iso(t - 30 * DAY), approved_at: iso(t - 30 * DAY) }),
      L('u-ayesha', { title: 'Foam mattress single', category: 'bedding', price: 3000, status: 'done', created_at: iso(t - 50 * DAY), approved_at: iso(t - 50 * DAY) }),
      L('u-zara', { type: 'donate', title: 'Old notes bundle', category: 'books', status: 'done', created_at: iso(t - 20 * DAY), approved_at: iso(t - 20 * DAY) }),
      L('u-fatima', { type: 'donate', title: 'Hangers and laundry basket', category: 'other', status: 'done', created_at: iso(t - 25 * DAY), approved_at: iso(t - 25 * DAY) })
    ];
    const byTitle = (s) => listings.find((l) => l.title.startsWith(s)).id;
    const inspections = [
      { listing_id: byTitle('Room air cooler'), inspector_id: 'u-team', functional: 9, structure: 8, cleanliness: 9, aesthetics: 7, completeness: 10, sterilised: true, notes: 'Pump replaced, tank cleaned.', inspected_at: iso(t - 2 * DAY) },
      { listing_id: byTitle('Single foam'), inspector_id: 'u-team', functional: 10, structure: 9.5, cleanliness: 9.5, aesthetics: 9, completeness: 10, sterilised: true, notes: 'Steam cleaned.', inspected_at: iso(t - 1 * DAY) },
      { listing_id: byTitle('Electric kettle'), inspector_id: 'u-team', functional: 9, structure: 9, cleanliness: 9, aesthetics: 8, completeness: 8, sterilised: true, notes: 'Descaled.', inspected_at: iso(t - 4 * DAY) },
      { listing_id: byTitle('Oil-filled'), inspector_id: 'u-team', functional: 9, structure: 8, cleanliness: 7, aesthetics: 6, completeness: 8, sterilised: false, notes: '', inspected_at: iso(t - 7 * DAY) },
      { listing_id: byTitle('Winter quilt'), inspector_id: 'u-team', functional: 9, structure: 8, cleanliness: 8, aesthetics: 7, completeness: 8, sterilised: true, notes: 'Washed and sun-dried.', inspected_at: iso(t - 2 * DAY) }
    ].map((i) => Object.assign(i, { score: scoreOf(i) }));
    let rid = 1;
    const R = (o) => Object.assign({ id: rid++, kind: 'offer', offer_price: null, exchange_listing_id: null, exchange_text: null, extra_cash: null, note: null, status: 'pending', status_note: null, rated: false, created_at: iso(t - 1 * DAY), responded_at: null, completed_at: null }, o);
    const requests = [
      R({ listing_id: byTitle('Adjustable study lamp'), buyer_id: 'u-hamza', seller_id: 'u-ayesha', offer_price: 1000, note: 'Can collect from Fatima hostel gate tonight.', created_at: iso(t - 0.2 * DAY) }),
      R({ listing_id: byTitle('Casio'), buyer_id: 'u-hamza', seller_id: 'u-ayesha', kind: 'exchange', exchange_listing_id: byTitle('Engineering drawing'), note: 'Swap for my drawing set?', created_at: iso(t - 0.1 * DAY) }),
      R({ listing_id: byTitle('Room air cooler'), buyer_id: 'u-ayesha', seller_id: 'u-bilal', offer_price: 9000, note: 'Is 9,000 OK? I can pick up this weekend.', status: 'accepted', created_at: iso(t - 1 * DAY), responded_at: iso(t - 0.8 * DAY) }),
      R({ listing_id: byTitle('First-year calculus'), buyer_id: 'u-ayesha', seller_id: 'u-fatima', kind: 'donation', note: 'My younger brother joins SEECS next month. Would love these!', created_at: iso(t - 0.5 * DAY) }),
      R({ listing_id: byTitle('Foam mattress single'), buyer_id: 'u-usman', seller_id: 'u-ayesha', offer_price: 3000, status: 'completed', rated: true, created_at: iso(t - 50 * DAY), responded_at: iso(t - 50 * DAY), completed_at: iso(t - 48 * DAY) }),
      R({ listing_id: byTitle('Air cooler, 35'), buyer_id: 'u-ayesha', seller_id: 'u-hamza', offer_price: 8000, status: 'completed', rated: false, created_at: iso(t - 40 * DAY), responded_at: iso(t - 40 * DAY), completed_at: iso(t - 38 * DAY) }),
      R({ listing_id: byTitle('Oil-filled'), buyer_id: 'u-usman', seller_id: 'u-zara', offer_price: 6000, status: 'pending', created_at: iso(t - 0.7 * DAY) })
    ];
    const coolerReq = requests[2].id;
    const messages = [
      { id: 1, request_id: coolerReq, sender_id: 'u-bilal', body: 'Yes, 9,000 is fine. Saturday 5 pm at Gate 4?', created_at: iso(t - 0.8 * DAY), read_at: iso(t - 0.7 * DAY) },
      { id: 2, request_id: coolerReq, sender_id: 'u-ayesha', body: 'Perfect. I will bring a friend to help carry it.', created_at: iso(t - 0.7 * DAY), read_at: iso(t - 0.6 * DAY) },
      { id: 3, request_id: coolerReq, sender_id: 'u-bilal', body: 'Great. I will fill the tank so you can test it there.', created_at: iso(t - 0.1 * DAY), read_at: null }
    ];
    const ratings = [{ request_id: requests[4].id, rater_id: 'u-usman', seller_id: 'u-ayesha', stars: 5, comment: 'Mattress exactly as shown. Very friendly.', created_at: iso(t - 47 * DAY) }];
    const wanted = [
      { id: 1, user_id: 'u-usman', title: 'Mini fridge', details: 'Small bar fridge for a shared room. Up to PKR 12,000.', category: 'electronics', max_price: 12000, status: 'open', created_at: iso(t - 1 * DAY), expires_at: iso(t + 59 * DAY) },
      { id: 2, user_id: 'u-zara', title: 'Engineering drawing set', details: 'For a junior starting at SMME.', category: 'study', max_price: 1500, status: 'open', created_at: iso(t - 2 * DAY), expires_at: iso(t + 58 * DAY) },
      { id: 3, user_id: 'u-ayesha', title: 'Bicycle for campus', details: 'Any working bicycle, gears not needed.', category: 'sports', max_price: 15000, status: 'open', created_at: iso(t - 3 * DAY), expires_at: iso(t + 57 * DAY) }
    ];
    const reports = [
      { id: 1, reporter_id: 'u-fatima', listing_id: byTitle('Sony wireless'), reported_user_id: null, reason: 'wrong_info', details: 'The model in the photo looks different from the description.', status: 'open', admin_note: null, created_at: iso(t - 0.3 * DAY), resolved_at: null, resolved_by: null }
    ];
    const notifications = [
      { id: 1, user_id: 'u-ayesha', kind: 'request_accepted', title: 'Request accepted: "Room air cooler, 40 L"', body: 'The seller accepted. You can now see each other’s phone number and chat in the app.', link: '#chat-' + coolerReq, created_at: iso(t - 0.8 * DAY), read_at: null },
      { id: 2, user_id: 'u-ayesha', kind: 'request_new', title: 'New request on "Adjustable study lamp"', body: 'Hamza Tariq sent you a request.', link: '#account/received', created_at: iso(t - 0.2 * DAY), read_at: null },
      { id: 3, user_id: 'u-ayesha', kind: 'listing_changes', title: 'Changes needed: "Pillow and bedsheet set"', body: 'Please add a clear photo of the bedsheet and say if it was washed.', link: '#account/listings', created_at: iso(t - 0.9 * DAY), read_at: null }
    ];
    const admin_log = [
      { id: 1, admin_id: 'u-team', admin_name: 'Hub Team', action: 'listing_live', target_type: 'listing', target_id: String(byTitle('Single foam')), details: 'Single foam mattress with cover', created_at: iso(t - 0.5 * DAY) },
      { id: 2, admin_id: 'u-team', admin_name: 'Hub Team', action: 'inspection_saved', target_type: 'listing', target_id: String(byTitle('Room air cooler')), details: 'Room air cooler, 40 L — 8.7/10', created_at: iso(t - 2 * DAY) },
      { id: 3, admin_id: 'u-team', admin_name: 'Hub Team', action: 'student_rejected', target_type: 'student', target_id: 'u-kamran', details: 'Kamran Shah — Registration number does not match NUST records.', created_at: iso(t - 8 * DAY) },
      { id: 4, admin_id: 'u-team', admin_name: 'Hub Team', action: 'listing_changes', target_type: 'listing', target_id: String(byTitle('Pillow and bedsheet')), details: 'Pillow and bedsheet set — Please add a clear photo of the bedsheet.', created_at: iso(t - 0.9 * DAY) }
    ];
    // spread sign-up dates for the weekly chart
    const spread = [1, 3, 6, 9, 12, 16, 20, 23, 27, 33, 38, 45];
    profiles.forEach((p, i) => { if (!['u-ali', 'u-maryam', 'u-omer', 'u-kamran'].includes(p.id)) p.created_at = iso(t - spread[i % spread.length] * 4 * DAY); });

    return {
      v: 1, created_at: now(),
      settings: { manual_approval: false, moving_out_mode: true, moving_out_message: 'Semester ends soon. List everything you are leaving behind in one go.',
        listing_plans: clone(HH.DEFAULT_PLANS), payment_account: { method: 'SadaPay', number: '03008727444', name: 'Umar Alvi' } },
      payments: [],
      domains: clone(HH.DEFAULT_DOMAINS), users, profiles, priv, listings, inspections,
      saved: [{ user_id: 'u-ayesha', listing_id: byTitle('Single foam') }, { user_id: 'u-ayesha', listing_id: byTitle('Sony wireless') }],
      blocks: [], requests, messages, ratings, reports, wanted, wanted_replies: [],
      saved_searches: [{ id: 1, user_id: 'u-ayesha', name: 'Bicycles under 15k', q: 'bicycle', type: 'sell', category: null, area: null, max_price: 15000, verified_only: false, created_at: iso(t - 3 * DAY) }],
      notifications, admin_log,
      seq: { payment: 1, listing: lid, request: rid, message: 4, report: 2, wanted: 4, saved_search: 2, notification: 4, log: 5 }
    };
  }

  function scoreOf(i) {
    return Math.round((i.functional * 0.3 + i.structure * 0.25 + i.cleanliness * 0.25 + i.aesthetics * 0.1 + i.completeness * 0.1) * 10) / 10;
  }

  // ---------------------------------------------------------------- persistence
  function load() {
    try { S = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { S = null; }
    if (!S || S.v !== 1) { S = seed(); persist(); }
    // older demo data: add what paid listings need
    if (!S.payments) {
      S.payments = []; S.seq.payment = 1;
      S.settings.listing_plans = S.settings.listing_plans || clone(HH.DEFAULT_PLANS);
      S.settings.payment_account = S.settings.payment_account || { method: 'SadaPay', number: '03008727444', name: 'Umar Alvi' };
      persist();
    }
    S.listings.forEach((l) => { if (l.paid_until === undefined) l.paid_until = HH.isPaidType(l) && l.status === 'live' ? l.expires_at : null; });
    try { sessionId = localStorage.getItem(SKEY) || null; } catch (e) { sessionId = null; }
    if (sessionId && !S.profiles.find((p) => p.id === sessionId)) sessionId = null;
  }
  function persist() {
    try { localStorage.setItem(KEY, JSON.stringify(S)); }
    catch (e) { fail('The demo storage in this browser is full. Use fewer or smaller photos, or reset the demo.'); }
  }
  function setSession(id) {
    sessionId = id;
    try { id ? localStorage.setItem(SKEY, id) : localStorage.removeItem(SKEY); } catch (e) { /* ignore */ }
    listeners.forEach((f) => { try { f(); } catch (e) { console.error(e); } });
  }
  const wait = () => HH.sleep(90 + Math.random() * 120);
  const next = (k) => S.seq[k]++;

  // ---------------------------------------------------------------- helpers
  const prof = (id) => S.profiles.find((p) => p.id === id);
  const pv = (id) => S.priv.find((p) => p.id === id);
  const me = () => (sessionId ? prof(sessionId) : null);
  const isAdmin = () => !!(me() && me().is_admin);
  const isApproved = (id) => !!(prof(id || sessionId) && prof(id || sessionId).status === 'approved');
  const requireUser = () => me() || fail('Please sign in first.', 'auth');
  const requireApproved = (what) => { requireUser(); if (!isApproved()) fail('Your account must be approved before you can ' + what + '.'); };
  const requireAdmin = () => { if (!isAdmin()) fail('Team members only.', 'forbidden'); };
  const blocked = (a, b) => S.blocks.some((x) => (x.blocker_id === a && x.blocked_id === b) || (x.blocker_id === b && x.blocked_id === a));
  const pubProfile = (p) => p && (p.status === 'approved' || p.id === sessionId || isAdmin()) ? {
    id: p.id, full_name: p.full_name, school: p.school, school_self_selected: p.school_self_selected, status: p.status,
    is_admin: p.is_admin, deals_done: p.deals_done, donations_done: p.donations_done, rating_sum: p.rating_sum,
    rating_count: p.rating_count, resp_count: p.resp_count, resp_minutes: p.resp_minutes, created_at: p.created_at
  } : null;
  const liveVisible = (l) => l.status === 'live' && new Date(l.expires_at) > new Date();
  function canSeeListing(l) {
    if (!l) return false;
    if (liveVisible(l)) return true;
    if (!sessionId) return false;
    return l.seller_id === sessionId || isAdmin() || S.requests.some((r) => r.listing_id === l.id && r.buyer_id === sessionId);
  }
  const withSeller = (l) => Object.assign(clone(l), { seller: pubProfile(prof(l.seller_id)) });
  function notify(user_id, kind, title, body, link) {
    S.notifications.push({ id: next('notification'), user_id, kind, title, body, link, created_at: now(), read_at: null });
  }
  function log(action, target_type, target_id, details) {
    S.admin_log.push({ id: next('log'), admin_id: sessionId, admin_name: me() ? me().full_name : null, action, target_type, target_id: String(target_id), details, created_at: now() });
  }
  function matchSavedSearches(l) {
    const seen = new Set();
    S.saved_searches.forEach((s) => {
      if (s.user_id === l.seller_id || seen.has(s.user_id)) return;
      if (s.type && s.type !== l.type) return;
      if (s.category && s.category !== l.category) return;
      if (s.area && s.area !== l.area) return;
      if (s.max_price != null && l.type === 'sell' && l.price > s.max_price) return;
      if (s.verified_only && l.score == null) return;
      if (s.q && !(l.title + ' ' + l.description).toLowerCase().includes(s.q.toLowerCase())) return;
      if (blocked(s.user_id, l.seller_id)) return;
      seen.add(s.user_id);
      notify(s.user_id, 'saved_search', 'New match for "' + s.name + '"', l.title + ' — ' + (l.type === 'sell' ? HH.pkr(l.price) : l.type === 'donate' ? 'Free' : 'Exchange'), '#item-' + l.id);
    });
  }
  function validateListing(d) {
    const title = String(d.title || '').trim();
    if (title.length < 3 || title.length > 90) fail('Give the item a title of 3 to 90 characters.');
    if (!['sell', 'exchange', 'donate'].includes(d.type)) fail('Choose sell, exchange or donate.');
    if (!HH.byId(HH.CATEGORIES, d.category)) fail('Choose a category.');
    if (!HH.byId(HH.CONDITIONS, d.condition)) fail('Choose the condition.');
    if (d.type === 'sell' && !(Number(d.price) >= 1 && Number(d.price) <= 1000000)) fail('Enter a price between PKR 1 and 1,000,000.');
    if (d.type === 'exchange' && String(d.exchange_for || '').trim().length < 2) fail('Say what you want in exchange.');
    if (d.is_bundle && (d.bundle_items || []).filter(Boolean).length < 2) fail('A bundle needs at least 2 items.');
    if (String(d.description || '').length > 2000) fail('The description is too long (2,000 characters max).');
    if (!d.area) fail('Choose the area.');
    if (!d.pickup_point) fail('Choose a pickup point.');
    return {
      type: d.type, title, description: String(d.description || '').trim(), category: d.category, condition: d.condition,
      price: d.type === 'sell' ? Math.round(Number(d.price)) : null,
      exchange_for: d.type === 'exchange' ? String(d.exchange_for).trim() : null,
      is_bundle: !!d.is_bundle, bundle_items: d.is_bundle ? d.bundle_items.map((x) => String(x).trim()).filter(Boolean).slice(0, 10) : [],
      area: d.area, pickup_point: d.pickup_point, inspection_requested: !!d.inspection_requested, moving_out: !!d.moving_out
    };
  }
  function enrichRequest(r) {
    const l = S.listings.find((x) => x.id === r.listing_id);
    const ex = r.exchange_listing_id ? S.listings.find((x) => x.id === r.exchange_listing_id) : null;
    const unread = S.messages.filter((m) => m.request_id === r.id && m.sender_id !== sessionId && !m.read_at).length;
    return Object.assign(clone(r), {
      listing: l ? withSeller(l) : null, exchange_listing: ex ? clone(ex) : null,
      buyer: pubProfile(prof(r.buyer_id)), seller: pubProfile(prof(r.seller_id)), unread
    });
  }

  // ---------------------------------------------------------------- API
  const api = {
    mode: 'demo',
    async init() { load(); },
    onChange(f) { listeners.add(f); return () => listeners.delete(f); },
    session() { return sessionId; },

    async me() {
      await HH.sleep(10);
      const p = me();
      if (!p) return null;
      return Object.assign(clone(p), { private: clone(pv(p.id)) });
    },
    async settings() { return clone(S.settings); },
    async domains() { return clone(S.domains); },
    async checkEmail(email) {
      const r = HH.emailRule(email, S.domains);
      const schools = Array.from(new Set(HH.SCHOOLS.concat(S.domains.map((d) => d.school).filter(Boolean)))).sort();
      return Object.assign(r, { schools });
    },

    // ----- auth
    async signUp(d) {
      await wait();
      const email = String(d.email || '').trim().toLowerCase();
      const rule = HH.emailRule(email, S.domains);
      if (!rule.allowed) fail(rule.reason);
      if (!HH.passwordOk(d.password)) fail('Use at least 8 characters with a letter and a number.');
      if (!d.agreed) fail('Please agree to the terms of use, privacy policy and prohibited-items list.');
      if (String(d.full_name || '').trim().length < 2) fail('Enter your full name.');
      if (String(d.reg_no || '').trim().length < 3) fail('Enter your registration number.');
      if (!HH.phoneOk(d.phone)) fail('Enter a valid phone number, for example 0300 1234567.');
      let school = rule.school, self = false;
      if (!school) { school = d.school; self = true; if (!school) fail('Please choose your school.'); }
      const existing = S.users.find((u) => u.email === email);
      if (existing && existing.confirmed) fail('An account with this e-mail already exists. Sign in instead.');
      if (existing) { // re-sign-up before confirming: replace
        S.users = S.users.filter((u) => u !== existing);
        S.profiles = S.profiles.filter((p) => p.id !== existing.id);
        S.priv = S.priv.filter((p) => p.id !== existing.id);
      }
      const id = HH.uid();
      const code = String(Math.floor(100000 + Math.random() * 900000));
      S.users.push({ id, email, password: d.password, confirmed: false, code, code_expires: Date.now() + 3600000 });
      S.profiles.push({ id, full_name: d.full_name.trim(), school, school_self_selected: self, status: 'unconfirmed', is_admin: false,
        deals_done: 0, donations_done: 0, rating_sum: 0, rating_count: 0, resp_count: 0, resp_minutes: 0, created_at: now(), approved_at: null });
      S.priv.push({ id, email, reg_no: d.reg_no.trim(), phone: HH.normPhone(d.phone), living: d.living,
        area: (d.living === 'campus' ? (HH.AREAS.includes(d.hostel_area) ? d.hostel_area : 'NUST campus') : 'Day scholar'), hostel: d.living === 'campus' ? (d.hostel || '').trim() || null : null, email_notifications: true,
        status_reason: null, agreed_terms_at: now() });
      persist();
      return { email, demoCode: code };
    },
    async resendCode(email, type) {
      await wait();
      const u = S.users.find((x) => x.email === String(email).trim().toLowerCase());
      if (!u) fail('No account found for that e-mail.');
      const code = String(Math.floor(100000 + Math.random() * 900000));
      if (type === 'recovery') { u.reset_code = code; u.reset_expires = Date.now() + 3600000; }
      else { if (u.confirmed) fail('This e-mail is already confirmed. Sign in instead.'); u.code = code; u.code_expires = Date.now() + 3600000; }
      persist();
      return { demoCode: code };
    },
    async verifyCode(email, code, type) {
      await wait();
      const u = S.users.find((x) => x.email === String(email).trim().toLowerCase());
      code = String(code || '').trim();
      if (!u) fail('No account found for that e-mail.');
      if (type === 'recovery') {
        if (!u.reset_code || u.reset_code !== code || Date.now() > u.reset_expires) fail('That code is wrong or has expired. Ask for a new one.');
        u.reset_code = null; persist(); setSession(u.id); return { type };
      }
      if (u.confirmed) { setSession(u.id); return { type, already: true }; }
      if (u.code !== code || Date.now() > (u.code_expires || 0)) fail('That code is wrong or has expired. Ask for a new one.');
      u.confirmed = true; u.code = null;
      const p = prof(u.id);
      if (p.status === 'unconfirmed') {
        p.status = S.settings.manual_approval ? 'pending' : 'approved';
        p.approved_at = p.status === 'approved' ? now() : null;
        notify(u.id, p.status === 'approved' ? 'welcome' : 'account_pending',
          p.status === 'approved' ? 'Welcome! You are a Verified NUST Student.' : 'E-mail confirmed. Your account is waiting for the team.',
          p.status === 'approved' ? 'You can now list items and send requests.' : 'You can browse and save items meanwhile.', '#account');
      }
      persist(); setSession(u.id);
      return { type, status: p.status };
    },
    async signIn(email, password) {
      await wait();
      const u = S.users.find((x) => x.email === String(email).trim().toLowerCase());
      if (!u || u.password !== password) fail('Wrong e-mail or password.');
      if (!u.confirmed) fail('Please confirm your e-mail with the 6-digit code first.', 'unconfirmed');
      setSession(u.id);
    },
    async signOut() { setSession(null); },
    async forgotPassword(email) {
      await wait();
      const u = S.users.find((x) => x.email === String(email).trim().toLowerCase());
      if (!u) return { demoCode: null }; // same answer either way: do not reveal accounts
      u.reset_code = String(Math.floor(100000 + Math.random() * 900000)); u.reset_expires = Date.now() + 3600000;
      persist();
      return { demoCode: u.reset_code };
    },
    async updatePassword(pw) {
      await wait();
      requireUser();
      if (!HH.passwordOk(pw)) fail('Use at least 8 characters with a letter and a number.');
      S.users.find((u) => u.id === sessionId).password = pw; persist();
    },
    async updateProfile(d) {
      await wait();
      requireUser();
      const p = pv(sessionId);
      if (!HH.phoneOk(d.phone)) fail('Enter a valid phone number.');
      p.phone = HH.normPhone(d.phone); p.living = d.living;
      p.area = (d.living === 'campus' ? (HH.AREAS.includes(d.hostel_area) ? d.hostel_area : 'NUST campus') : 'Day scholar');
      p.hostel = (d.hostel || '').trim() || null;
      p.email_notifications = !!d.email_notifications;
      persist();
    },
    async deleteAccount() {
      await wait();
      requireUser();
      const id = sessionId;
      const mine = S.listings.filter((l) => l.seller_id === id).map((l) => l.id);
      S.listings = S.listings.filter((l) => l.seller_id !== id);
      S.requests = S.requests.filter((r) => r.buyer_id !== id && r.seller_id !== id && !mine.includes(r.listing_id));
      const reqIds = new Set(S.requests.map((r) => r.id));
      S.messages = S.messages.filter((m) => reqIds.has(m.request_id));
      ['saved', 'saved_searches', 'notifications', 'wanted', 'payments'].forEach((k) => { S[k] = S[k].filter((x) => x.user_id !== id); });
      S.payments = S.payments.filter((p) => !mine.includes(p.listing_id));
      S.saved = S.saved.filter((x) => !mine.includes(x.listing_id));
      S.blocks = S.blocks.filter((b) => b.blocker_id !== id && b.blocked_id !== id);
      S.ratings = S.ratings.filter((r) => r.seller_id !== id);
      S.users = S.users.filter((u) => u.id !== id);
      S.profiles = S.profiles.filter((p) => p.id !== id);
      S.priv = S.priv.filter((p) => p.id !== id);
      persist(); setSession(null);
    },

    // ----- listings
    async search(f, page) {
      await wait();
      f = f || {}; page = page || {};
      const q = String(f.q || '').trim().toLowerCase();
      let items = S.listings.filter((l) => liveVisible(l)
        && (!f.type || l.type === f.type) && (!f.category || l.category === f.category) && (!f.area || l.area === f.area)
        && (!f.max_price || l.type !== 'sell' || l.price <= Number(f.max_price))
        && (!f.verified_only || l.score != null) && (!f.moving_out || l.moving_out)
        && (!q || (l.title + ' ' + l.description + ' ' + l.bundle_items.join(' ')).toLowerCase().includes(q)));
      const by = {
        price_asc: (a, b) => (a.price || 0) - (b.price || 0),
        price_desc: (a, b) => (b.price || 0) - (a.price || 0),
        score: (a, b) => (b.score == null ? -1 : b.score) - (a.score == null ? -1 : a.score)
      }[f.sort];
      items.sort((a, b) => (by ? by(a, b) : 0) || (new Date(b.approved_at) - new Date(a.approved_at)) || b.id - a.id);
      const off = page.offset || 0, lim = page.limit || 12;
      return { items: items.slice(off, off + lim).map(withSeller), hasMore: items.length > off + lim, total: items.length };
    },
    async getListing(id) {
      await wait();
      const l = S.listings.find((x) => x.id === Number(id));
      if (!canSeeListing(l)) return null;
      const out = withSeller(l);
      const ins = S.inspections.find((i) => i.listing_id === l.id);
      out.inspection = ins ? clone(ins) : null;
      return out;
    },
    async myListings() {
      await wait(); requireUser();
      return S.listings.filter((l) => l.seller_id === sessionId).sort((a, b) => b.id - a.id).map((l) => {
        const o = withSeller(l);
        o.request_count = S.requests.filter((r) => r.listing_id === l.id && ['pending', 'accepted'].includes(r.status)).length;
        return o;
      });
    },
    async createListing(d, photos) {
      await wait();
      requireApproved('list items');
      if (S.listings.filter((l) => l.seller_id === sessionId && l.status === 'pending').length >= 25) fail('You have too many listings waiting for approval.');
      const v = validateListing(d);
      const l = Object.assign({ id: next('listing'), seller_id: sessionId }, v, {
        photos: (photos || []).slice(0, 4).map((p) => p.dataUrl), status: 'pending', admin_note: null, reserved: false,
        score: null, sterilised: false, inspected_at: null, expires_at: iso(Date.now() + 60 * DAY),
        created_at: now(), updated_at: now(), approved_at: null
      });
      S.listings.push(l); persist();
      return withSeller(l);
    },
    async updateListing(id, d, keep, photos) {
      await wait(); requireUser();
      const l = S.listings.find((x) => x.id === Number(id));
      if (!l || l.seller_id !== sessionId) fail('Not your listing.');
      if (['done', 'removed'].includes(l.status)) fail('This listing is closed and cannot be edited.');
      if (!isApproved()) fail('Your account must be approved to edit listings.');
      const v = validateListing(d);
      const newPhotos = (keep || []).concat((photos || []).map((p) => p.dataUrl)).slice(0, 4);
      const changed = ['type', 'title', 'description', 'category', 'condition', 'price', 'exchange_for', 'is_bundle', 'area', 'pickup_point']
        .some((k) => l[k] !== v[k]) || JSON.stringify(l.bundle_items) !== JSON.stringify(v.bundle_items) || JSON.stringify(l.photos) !== JSON.stringify(newPhotos);
      Object.assign(l, v, { photos: newPhotos, updated_at: now() });
      if (changed) { l.status = 'pending'; l.reserved = false; }
      persist();
      return { resubmitted: changed };
    },
    async deleteListing(id) {
      await wait(); requireUser();
      const l = S.listings.find((x) => x.id === Number(id));
      if (!l || l.seller_id !== sessionId) fail('Not your listing.');
      if (l.status === 'done') fail('Completed deals stay in your history.');
      S.listings = S.listings.filter((x) => x !== l);
      S.requests = S.requests.filter((r) => r.listing_id !== l.id);
      S.saved = S.saved.filter((s) => s.listing_id !== l.id);
      persist();
    },
    async renewListing(id) {
      await wait(); requireUser();
      const l = S.listings.find((x) => x.id === Number(id));
      if (l && l.seller_id === sessionId && HH.isPaidType(l)) fail('Sell and Exchange listings are extended by paying for 7 or 14 more days.');
      if (!l || l.seller_id !== sessionId || l.status !== 'live') fail('Only your live listings can be renewed.');
      l.expires_at = iso(Date.now() + 60 * DAY); persist();
    },
    async setReserved(id, on) {
      await wait(); requireUser();
      const l = S.listings.find((x) => x.id === Number(id));
      if (!l || l.seller_id !== sessionId) fail('Not your listing.');
      if (l.status !== 'live') fail('Only live listings can be marked as reserved.');
      l.reserved = !!on; persist();
    },
    async priceSuggestion(category, title) {
      const words = String(title || '').toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length >= 4);
      const sold = S.listings.filter((l) => l.status === 'done' && l.type === 'sell' && l.category === category && l.price);
      const similar = sold.filter((l) => words.some((w) => l.title.toLowerCase().includes(w)));
      const pick = (similar.length ? similar : sold).map((l) => l.price).sort((a, b) => a - b);
      if (!pick.length) return { count: 0 };
      const mid = pick.length / 2;
      const median = pick.length % 2 ? pick[Math.floor(mid)] : Math.round((pick[mid - 1] + pick[mid]) / 2);
      return { count: pick.length, median, low: pick[0], high: pick[pick.length - 1] };
    },
    async publicStats() {
      return {
        donated: S.listings.filter((l) => l.status === 'done' && l.type === 'donate').length,
        free_live: S.listings.filter((l) => liveVisible(l) && l.type === 'donate').length,
        live: S.listings.filter(liveVisible).length,
        deals: S.listings.filter((l) => l.status === 'done').length
      };
    },
    async sellerProfile(uid) {
      await wait();
      const p = pubProfile(prof(uid));
      if (!p) return null;
      const listings = S.listings.filter((l) => l.seller_id === uid && liveVisible(l)).map(withSeller);
      const ratings = S.ratings.filter((r) => r.seller_id === uid).map((r) => Object.assign(clone(r), { rater: pubProfile(prof(r.rater_id)) }));
      return { profile: p, listings, ratings, blocked: !!S.blocks.find((b) => b.blocker_id === sessionId && b.blocked_id === uid) };
    },

    // ----- saved items
    async savedIds() { return new Set(sessionId ? S.saved.filter((s) => s.user_id === sessionId).map((s) => s.listing_id) : []); },
    async toggleSave(id) {
      requireUser();
      id = Number(id);
      const i = S.saved.findIndex((s) => s.user_id === sessionId && s.listing_id === id);
      if (i >= 0) { S.saved.splice(i, 1); persist(); return false; }
      S.saved.push({ user_id: sessionId, listing_id: id, created_at: now() }); persist(); return true;
    },
    async listSaved() {
      await wait(); requireUser();
      return S.saved.filter((s) => s.user_id === sessionId).map((s) => S.listings.find((l) => l.id === s.listing_id))
        .filter((l) => l && canSeeListing(l)).map(withSeller);
    },

    // ----- requests
    async createRequest(d) {
      await wait();
      requireApproved('send requests');
      const l = S.listings.find((x) => x.id === Number(d.listing_id));
      if (!l || !liveVisible(l)) fail('This item is no longer available.');
      if (l.reserved) fail('This item is reserved for another deal right now.');
      if (l.seller_id === sessionId) fail('You cannot send a request on your own item.');
      if (blocked(l.seller_id, sessionId)) fail('You cannot send a request to this student.');
      if (S.requests.some((r) => r.listing_id === l.id && r.buyer_id === sessionId && ['pending', 'accepted'].includes(r.status))) fail('You already have an open request on this item.');
      if (S.requests.filter((r) => r.buyer_id === sessionId && r.status === 'pending').length >= 30) fail('You have too many open requests. Wait for some replies first.');
      const r = { id: next('request'), listing_id: l.id, buyer_id: sessionId, seller_id: l.seller_id, kind: 'donation', offer_price: null,
        exchange_listing_id: null, exchange_text: null, extra_cash: null, note: String(d.note || '').trim().slice(0, 500) || null,
        status: 'pending', status_note: null, rated: false, created_at: now(), responded_at: null, completed_at: null };
      if (l.type === 'sell') {
        if (!(Number(d.offer_price) >= 1)) fail('Please enter your offer price.');
        r.kind = 'offer'; r.offer_price = Math.round(Number(d.offer_price));
      } else if (l.type === 'exchange') {
        r.kind = 'exchange';
        if (d.exchange_listing_id) {
          const x = S.listings.find((y) => y.id === Number(d.exchange_listing_id));
          if (!x || x.seller_id !== sessionId || !['live', 'pending'].includes(x.status)) fail('You can only offer one of your own active items.');
          r.exchange_listing_id = x.id;
        } else if (String(d.exchange_text || '').trim().length < 2) fail('Describe what you offer in exchange.');
        else r.exchange_text = String(d.exchange_text).trim().slice(0, 300);
        r.extra_cash = Number(d.extra_cash) > 0 ? Math.round(Number(d.extra_cash)) : null;
      }
      S.requests.push(r);
      notify(l.seller_id, 'request_new', 'New request on "' + l.title + '"', me().full_name + ' sent you a request. Open your account to accept or decline.', '#account/received');
      persist();
      return enrichRequest(r);
    },
    async requestsReceived() { await wait(); requireUser(); return S.requests.filter((r) => r.seller_id === sessionId).sort((a, b) => b.id - a.id).map(enrichRequest); },
    async requestsSent() { await wait(); requireUser(); return S.requests.filter((r) => r.buyer_id === sessionId).sort((a, b) => b.id - a.id).map(enrichRequest); },
    async getRequest(id) {
      await wait(); requireUser();
      const r = S.requests.find((x) => x.id === Number(id));
      if (!r || (r.buyer_id !== sessionId && r.seller_id !== sessionId)) return null;
      return enrichRequest(r);
    },
    async openRequestFor(listingId) {
      if (!sessionId) return null;
      const r = S.requests.find((x) => x.listing_id === Number(listingId) && x.buyer_id === sessionId && ['pending', 'accepted'].includes(x.status));
      return r ? clone(r) : null;
    },
    async respondRequest(id, accept, note) {
      await wait(); requireUser();
      const r = S.requests.find((x) => x.id === Number(id));
      if (!r || r.seller_id !== sessionId) fail('Not your request.');
      if (r.status !== 'pending') fail('This request was already answered.');
      const l = S.listings.find((x) => x.id === r.listing_id);
      if (accept && !liveVisible(l)) fail('This listing is not live any more.');
      r.status = accept ? 'accepted' : 'declined'; r.status_note = note || null; r.responded_at = now();
      const p = me(); p.resp_count++; p.resp_minutes += Math.max(0, Math.round((Date.now() - new Date(r.created_at)) / 60000));
      if (accept) {
        l.reserved = true;
        notify(r.buyer_id, 'request_accepted', 'Request accepted: "' + l.title + '"', 'The seller accepted. You can now see each other’s phone number and chat in the app.', '#chat-' + r.id);
      } else notify(r.buyer_id, 'request_declined', 'Request declined: "' + l.title + '"', note || 'The seller declined this request.', '#account/sent');
      persist();
    },
    async withdrawRequest(id) {
      await wait(); requireUser();
      const r = S.requests.find((x) => x.id === Number(id));
      if (!r || r.buyer_id !== sessionId) fail('Not your request.');
      if (!['pending', 'accepted'].includes(r.status)) fail('This request is already closed.');
      const was = r.status;
      r.status = 'withdrawn'; r.responded_at = r.responded_at || now();
      const l = S.listings.find((x) => x.id === r.listing_id);
      if (was === 'accepted' && l && !S.requests.some((x) => x.listing_id === l.id && x.status === 'accepted')) l.reserved = false;
      notify(r.seller_id, 'request_withdrawn', 'A request was withdrawn', null, '#account/received');
      persist();
    },
    async completeRequest(id) {
      await wait(); requireUser();
      const r = S.requests.find((x) => x.id === Number(id));
      if (!r || r.seller_id !== sessionId) fail('Only the seller can mark a deal complete.');
      if (r.status !== 'accepted') fail('Only accepted requests can be completed.');
      const l = S.listings.find((x) => x.id === r.listing_id);
      r.status = 'completed'; r.completed_at = now();
      l.status = 'done'; l.reserved = false;
      const declineOn = (lid) => S.requests.forEach((x) => {
        if (x.listing_id === lid && x.id !== r.id && ['pending', 'accepted'].includes(x.status)) {
          x.status = 'declined'; x.status_note = 'The item went to someone else.'; x.responded_at = now();
        }
      });
      declineOn(l.id);
      if (r.exchange_listing_id) {
        const x = S.listings.find((y) => y.id === r.exchange_listing_id);
        if (x && x.seller_id === r.buyer_id && ['live', 'pending'].includes(x.status)) { x.status = 'done'; x.reserved = false; declineOn(x.id); }
      }
      const s = prof(r.seller_id); s.deals_done++; if (l.type === 'donate') s.donations_done++;
      const b = prof(r.buyer_id); if (b) b.deals_done++;
      notify(r.buyer_id, 'rate_seller', 'Deal complete: "' + l.title + '"', 'How did it go? Rate the seller.', '#account/sent');
      persist();
    },
    async rateSeller(id, stars, comment) {
      await wait(); requireUser();
      const r = S.requests.find((x) => x.id === Number(id));
      if (!r || r.buyer_id !== sessionId) fail('Only the buyer can rate this deal.');
      if (r.status !== 'completed') fail('You can rate after the deal is complete.');
      if (r.rated) fail('You already rated this deal.');
      stars = Number(stars);
      if (!(stars >= 1 && stars <= 5)) fail('Choose 1 to 5 stars.');
      S.ratings.push({ request_id: r.id, rater_id: sessionId, seller_id: r.seller_id, stars, comment: String(comment || '').trim().slice(0, 300) || null, created_at: now() });
      r.rated = true;
      const s = prof(r.seller_id); if (s) { s.rating_sum += stars; s.rating_count++; }
      persist();
    },
    async getContact(id) {
      await wait(); requireUser();
      const r = S.requests.find((x) => x.id === Number(id));
      if (!r || (r.buyer_id !== sessionId && r.seller_id !== sessionId)) fail('Not your deal.');
      if (!['accepted', 'completed'].includes(r.status)) fail('Contact details appear after the request is accepted.');
      const other = r.buyer_id === sessionId ? r.seller_id : r.buyer_id;
      const p = prof(other), q = pv(other);
      if (!p) fail('This student has left Hostel Hub360.');
      return { full_name: p.full_name, school: p.school, phone: q.phone, living: q.living, area: q.area, hostel: q.hostel };
    },
    async messages(id) {
      requireUser();
      const r = S.requests.find((x) => x.id === Number(id));
      if (!r || (r.buyer_id !== sessionId && r.seller_id !== sessionId)) fail('Not your chat.');
      return S.messages.filter((m) => m.request_id === r.id).map(clone);
    },
    async sendMessage(id, body) {
      await HH.sleep(60); requireUser();
      body = String(body || '').trim();
      if (!body) fail('Type a message first.');
      if (body.length > 1000) fail('Messages can be up to 1,000 characters.');
      const r = S.requests.find((x) => x.id === Number(id));
      if (!r || (r.buyer_id !== sessionId && r.seller_id !== sessionId)) fail('Not your chat.');
      if (!['accepted', 'completed'].includes(r.status) || blocked(r.buyer_id, r.seller_id)) fail('Chat is open only while a request is accepted.');
      const m = { id: next('message'), request_id: r.id, sender_id: sessionId, body, created_at: now(), read_at: null };
      S.messages.push(m);
      const to = sessionId === r.buyer_id ? r.seller_id : r.buyer_id;
      if (!S.notifications.some((n) => n.user_id === to && n.link === '#chat-' + r.id && !n.read_at)) notify(to, 'message', 'New message', me().full_name + ' sent you a message.', '#chat-' + r.id);
      persist();
      return clone(m);
    },
    async markRead(id) {
      if (!sessionId) return;
      S.messages.forEach((m) => { if (m.request_id === Number(id) && m.sender_id !== sessionId && !m.read_at) m.read_at = now(); });
      S.notifications.forEach((n) => { if (n.user_id === sessionId && n.link === '#chat-' + id && !n.read_at) n.read_at = now(); });
      persist();
    },

    // ----- reports & blocks
    async report(d) {
      await wait(); requireUser();
      if (!HH.byId(HH.REPORT_REASONS, d.reason)) fail('Choose a reason.');
      if (d.reported_user_id === sessionId) fail('You cannot report yourself.');
      if (S.reports.filter((r) => r.reporter_id === sessionId && Date.now() - new Date(r.created_at) < DAY).length >= 10) fail('Too many reports today. Please contact a help desk.');
      S.reports.push({ id: next('report'), reporter_id: sessionId, listing_id: d.listing_id ? Number(d.listing_id) : null, reported_user_id: d.reported_user_id || null,
        reason: d.reason, details: String(d.details || '').trim().slice(0, 1000) || null, status: 'open', admin_note: null, created_at: now(), resolved_at: null, resolved_by: null });
      persist();
    },
    async blocks() {
      requireUser();
      return S.blocks.filter((b) => b.blocker_id === sessionId).map((b) => Object.assign(clone(b), { profile: pubProfile(prof(b.blocked_id)) }));
    },
    async block(uid) {
      await wait(); requireUser();
      if (uid === sessionId) fail('You cannot block yourself.');
      if (!S.blocks.some((b) => b.blocker_id === sessionId && b.blocked_id === uid)) S.blocks.push({ blocker_id: sessionId, blocked_id: uid, created_at: now() });
      persist();
    },
    async unblock(uid) { await wait(); requireUser(); S.blocks = S.blocks.filter((b) => !(b.blocker_id === sessionId && b.blocked_id === uid)); persist(); },

    // ----- wanted
    async wantedList() {
      await wait();
      return S.wanted.filter((w) => w.status === 'open' && new Date(w.expires_at) > new Date()).sort((a, b) => b.id - a.id)
        .map((w) => Object.assign(clone(w), { user: pubProfile(prof(w.user_id)) })).filter((w) => w.user);
    },
    async myWanted() {
      await wait(); requireUser();
      return S.wanted.filter((w) => w.user_id === sessionId).sort((a, b) => b.id - a.id).map((w) => Object.assign(clone(w), {
        replies: S.wanted_replies.filter((r) => r.wanted_id === w.id).map((r) => {
          const l = S.listings.find((x) => x.id === r.listing_id); return l && canSeeListing(l) ? withSeller(l) : null;
        }).filter(Boolean)
      }));
    },
    async createWanted(d) {
      await wait(); requireApproved('post a wanted item');
      const title = String(d.title || '').trim();
      if (title.length < 3) fail('Say what you are looking for.');
      if (!HH.byId(HH.CATEGORIES, d.category)) fail('Choose a category.');
      if (S.wanted.filter((w) => w.user_id === sessionId && w.status === 'open').length >= 10) fail('You can have up to 10 open wanted posts.');
      S.wanted.push({ id: next('wanted'), user_id: sessionId, title: title.slice(0, 90), details: String(d.details || '').trim().slice(0, 500) || null,
        category: d.category, max_price: d.max_price ? Number(d.max_price) : null, status: 'open', created_at: now(), expires_at: iso(Date.now() + 60 * DAY) });
      persist();
    },
    async closeWanted(id) {
      await wait(); requireUser();
      const w = S.wanted.find((x) => x.id === Number(id));
      if (!w || w.user_id !== sessionId) fail('Not your post.');
      w.status = 'closed'; persist();
    },
    async replyWanted(wid, lid) {
      await wait(); requireApproved('reply');
      const w = S.wanted.find((x) => x.id === Number(wid));
      const l = S.listings.find((x) => x.id === Number(lid));
      if (!w || w.status !== 'open') fail('This wanted post is closed.');
      if (!l || l.seller_id !== sessionId || !['live', 'pending'].includes(l.status)) fail('Choose one of your own active listings.');
      if (w.user_id === sessionId) fail('That is your own wanted post.');
      if (blocked(w.user_id, sessionId)) fail('You cannot reply to this student.');
      if (!S.wanted_replies.some((r) => r.wanted_id === w.id && r.listing_id === l.id)) {
        S.wanted_replies.push({ wanted_id: w.id, listing_id: l.id, user_id: sessionId, created_at: now() });
        notify(w.user_id, 'wanted_reply', 'Someone has what you want: "' + w.title + '"', l.title, '#account/wanted');
      }
      persist();
    },

    // ----- saved searches
    async savedSearches() { requireUser(); return S.saved_searches.filter((s) => s.user_id === sessionId).map(clone); },
    async createSavedSearch(d) {
      await wait(); requireUser();
      if (S.saved_searches.filter((s) => s.user_id === sessionId).length >= 10) fail('You can save up to 10 searches.');
      S.saved_searches.push({ id: next('saved_search'), user_id: sessionId, name: String(d.name || 'My search').slice(0, 60), q: d.q || null, type: d.type || null,
        category: d.category || null, area: d.area || null, max_price: d.max_price ? Number(d.max_price) : null, verified_only: !!d.verified_only, created_at: now() });
      persist();
    },
    async deleteSavedSearch(id) { await wait(); requireUser(); S.saved_searches = S.saved_searches.filter((s) => !(s.id === Number(id) && s.user_id === sessionId)); persist(); },

    // ----- notifications
    async notifications() { if (!sessionId) return []; return S.notifications.filter((n) => n.user_id === sessionId).sort((a, b) => b.id - a.id).slice(0, 50).map(clone); },
    async unreadCount() { if (!sessionId) return 0; return S.notifications.filter((n) => n.user_id === sessionId && !n.read_at).length; },
    async markNotificationsRead() { if (!sessionId) return; S.notifications.forEach((n) => { if (n.user_id === sessionId && !n.read_at) n.read_at = now(); }); persist(); },

    // ----- admin
    async adminOverview() {
      await wait(); requireAdmin();
      return {
        pending_students: S.profiles.filter((p) => p.status === 'pending').length,
        pending_listings: S.listings.filter((l) => l.status === 'pending').length,
        pending_payments: S.payments.filter((p) => p.status === 'submitted').length,
        inspections: S.listings.filter((l) => l.inspection_requested && !l.inspected_at && ['pending', 'live'].includes(l.status)).length,
        open_requests: S.requests.filter((r) => ['pending', 'accepted'].includes(r.status)).length,
        open_reports: S.reports.filter((r) => r.status === 'open').length,
        students: S.profiles.filter((p) => p.status === 'approved').length,
        live_listings: S.listings.filter(liveVisible).length
      };
    },
    async adminStats() {
      await wait(); requireAdmin();
      const start = new Date(); start.setHours(0, 0, 0, 0); start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
      const weeks = [];
      for (let i = 7; i >= 0; i--) {
        const w0 = new Date(start.getTime() - i * 7 * DAY), w1 = new Date(w0.getTime() + 7 * DAY);
        weeks.push({ week: w0.toISOString().slice(0, 10), count: S.profiles.filter((p) => new Date(p.created_at) >= w0 && new Date(p.created_at) < w1).length });
      }
      const cats = {};
      S.listings.filter((l) => ['live', 'done'].includes(l.status)).forEach((l) => { cats[l.category] = (cats[l.category] || 0) + 1; });
      return {
        signups_weekly: weeks,
        sold: S.listings.filter((l) => l.status === 'done' && l.type === 'sell').length,
        donated: S.listings.filter((l) => l.status === 'done' && l.type === 'donate').length,
        exchanged: S.listings.filter((l) => l.status === 'done' && l.type === 'exchange').length,
        top_categories: Object.entries(cats).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([category, count]) => ({ category, count }))
      };
    },
    async adminStudents() {
      await wait(); requireAdmin();
      return S.profiles.map((p) => Object.assign(clone(p), { private: clone(pv(p.id)),
        listing_count: S.listings.filter((l) => l.seller_id === p.id).length })).sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
    },
    async adminSetStudentStatus(ids, status, reason) {
      await wait(); requireAdmin();
      if (!['approved', 'rejected', 'suspended', 'pending'].includes(status)) fail('Unknown status.');
      if (['rejected', 'suspended'].includes(status) && String(reason || '').trim().length < 3) fail('Please give a reason the student will see.');
      let n = 0;
      ids.forEach((id) => {
        if (id === sessionId) fail('You cannot change your own status.');
        const p = prof(id); if (!p || p.status === status) return;
        if (p.status === 'unconfirmed' && status === 'approved') fail(p.full_name + ' has not entered their e-mail code yet.');
        p.status = status; if (status === 'approved') p.approved_at = now();
        pv(id).status_reason = status === 'approved' ? null : reason;
        if (status === 'suspended') {
          S.listings.forEach((l) => { if (l.seller_id === id && ['live', 'pending', 'changes'].includes(l.status)) { l.status = 'removed'; l.reserved = false; l.admin_note = 'Account suspended.'; } });
          S.requests.forEach((r) => { if ((r.buyer_id === id || r.seller_id === id) && ['pending', 'accepted'].includes(r.status)) { r.status = 'cancelled'; r.status_note = 'Account suspended.'; } });
        }
        const titles = { approved: 'Your account is approved', rejected: 'Your account was not approved', suspended: 'Your account is suspended', pending: 'Your account is waiting for review' };
        notify(id, 'account_' + status, titles[status], status === 'approved' ? 'You are now a Verified NUST Student. You can list items and send requests.' : reason, '#account');
        log('student_' + status, 'student', id, p.full_name + (reason ? ' — ' + reason : ''));
        n++;
      });
      persist(); return n;
    },
    async adminSetSchool(uid, school) {
      await wait(); requireAdmin();
      const p = prof(uid); if (!p || !school) fail('Choose a school.');
      p.school = school; p.school_self_selected = false;
      log('school_changed', 'student', uid, p.full_name + ' — ' + school); persist();
    },
    async myPayments(listingId) {
      await wait(); requireUser();
      return S.payments.filter((p) => p.user_id === sessionId && (!listingId || p.listing_id === Number(listingId))).sort((a, b) => b.id - a.id).map(clone);
    },
    async submitPayment(listingId, days, proof, txn) {
      await wait(); requireApproved('pay');
      const l = S.listings.find((x) => x.id === Number(listingId) && x.seller_id === sessionId);
      if (!l) fail('Listing not found.');
      if (!HH.isPaidType(l)) fail('This listing is free.');
      if (!['payment', 'live'].includes(l.status)) fail('You can pay once the team has approved the listing.');
      const plan = (S.settings.listing_plans || []).find((p) => p.days === Number(days));
      if (!plan) fail('Choose 7 or 14 days.');
      if (!proof || !proof.dataUrl) fail('Please upload a screenshot of your payment.');
      if (S.payments.some((p) => p.listing_id === l.id && p.status === 'submitted')) fail('You already sent a payment for this listing. The team will check it soon.');
      const p = { id: next('payment'), listing_id: l.id, user_id: sessionId, days: plan.days, amount: plan.price, proof_path: proof.dataUrl,
        txn_id: String(txn || '').trim().slice(0, 64) || null, status: 'submitted', admin_note: null, created_at: now(), decided_at: null, decided_by: null };
      S.payments.push(p);
      S.profiles.filter((x) => x.is_admin).forEach((a) => notify(a.id, 'payment_submitted', 'Payment to check: Rs ' + p.amount + ' for "' + l.title + '"', p.days + ' days', '#team/payments'));
      persist(); return p.id;
    },
    async proofUrl(path) { return path; },
    async adminPayments() {
      await wait(); requireAdmin();
      return S.payments.slice().sort((a, b) => b.id - a.id).map((p) => {
        const l = S.listings.find((x) => x.id === p.listing_id); const u = prof(p.user_id); const v = pv(p.user_id) || {};
        return Object.assign(clone(p), { listing: l ? clone(l) : null, user: u ? pubProfile(u) : null, user_email: v.email || null, user_phone: v.phone || null });
      });
    },
    async adminDecidePayment(id, action, note) {
      await wait(); requireAdmin();
      const p = S.payments.find((x) => x.id === Number(id)); if (!p) fail('Payment not found.');
      const l = S.listings.find((x) => x.id === p.listing_id);
      note = String(note || '').trim();
      if (action === 'confirm') {
        if (p.status !== 'submitted') fail('This payment was already handled.');
        if (!l || !['payment', 'live'].includes(l.status)) fail('The listing is no longer waiting for payment.');
        const from = Math.max(Date.now(), l.paid_until ? new Date(l.paid_until).getTime() : 0);
        const until = iso(from + p.days * DAY);
        const wasWaiting = l.status === 'payment';
        Object.assign(p, { status: 'confirmed', decided_at: now(), decided_by: sessionId, admin_note: note || null });
        Object.assign(l, { status: 'live', paid_until: until, expires_at: until, approved_at: l.approved_at || now(), admin_note: null });
        notify(l.seller_id, 'payment_confirmed', 'Payment confirmed — your listing is live: "' + l.title + '"', 'It shows until ' + HH.fmtDate(until) + '.', '#item-' + l.id);
        if (wasWaiting) matchSavedSearches(l);
        log('payment_confirmed', 'payment', p.id, 'Rs ' + p.amount + ' · ' + p.days + ' days · ' + l.title);
      } else if (action === 'reject') {
        if (p.status !== 'submitted') fail('This payment was already handled.');
        if (note.length < 3) fail('Please add a note for the student.');
        Object.assign(p, { status: 'rejected', decided_at: now(), decided_by: sessionId, admin_note: note });
        notify(p.user_id, 'payment_rejected', 'Payment not confirmed: "' + (l ? l.title : '') + '"', note, '#pay-' + p.listing_id);
        log('payment_rejected', 'payment', p.id, (l ? l.title : '') + ' — ' + note);
      } else if (action === 'refund') {
        if (p.status !== 'confirmed') fail('Only confirmed payments can be refunded.');
        if (note.length < 3) fail('Please add a note (e.g. why and how it was refunded).');
        Object.assign(p, { status: 'refunded', decided_at: now(), decided_by: sessionId, admin_note: note });
        if (l) {
          const wasLive = l.status === 'live';
          l.paid_until = null; l.reserved = false;
          if (wasLive) {
            l.status = 'removed'; l.admin_note = ('Payment refunded: ' + note).slice(0, 500);
            S.requests.forEach((r) => { if (r.listing_id === l.id && ['pending', 'accepted'].includes(r.status)) { r.status = 'cancelled'; r.status_note = 'The listing was taken down.'; } });
          }
        }
        notify(p.user_id, 'payment_refunded', 'Payment refunded: "' + (l ? l.title : '') + '"', note, '#account/listings');
        log('payment_refunded', 'payment', p.id, 'Rs ' + p.amount + ' · ' + (l ? l.title : '') + ' — ' + note);
      } else fail('Unknown action.');
      persist();
    },
    async adminListings() {
      await wait(); requireAdmin();
      return S.listings.slice().sort((a, b) => b.id - a.id).map((l) => Object.assign(withSeller(l), {
        seller_email: (pv(l.seller_id) || {}).email
      }));
    },
    async adminSetListingStatus(ids, status, note) {
      await wait(); requireAdmin();
      if (!['live', 'changes', 'rejected', 'removed'].includes(status)) fail('Unknown status.');
      if (status !== 'live' && String(note || '').trim().length < 3) fail('Please add a note for the student.');
      let n = 0;
      ids.forEach((id) => {
        const l = S.listings.find((x) => x.id === Number(id));
        if (!l || l.status === status || l.status === 'done') return;
        if (status === 'live' && HH.isPaidType(l) && !(l.paid_until && new Date(l.paid_until) > new Date())) {
          if (l.status === 'payment') return;
          l.status = 'payment'; l.admin_note = null; l.approved_at = now(); l.reserved = false;
          S.requests.forEach((r) => { if (r.listing_id === l.id && ['pending', 'accepted'].includes(r.status)) { r.status = 'cancelled'; r.status_note = 'The listing was taken down.'; } });
          notify(l.seller_id, 'listing_payment', 'Approved — pay to publish: "' + l.title + '"', 'Your listing passed the team check. Pay to put it online for 7 or 14 days.', '#pay-' + l.id);
          log('listing_payment_requested', 'listing', l.id, l.title);
          n++; return;
        }
        l.status = status;
        l.admin_note = status === 'live' ? null : note;
        if (status === 'live') { l.approved_at = now(); l.expires_at = HH.isPaidType(l) ? l.paid_until : iso(Date.now() + 60 * DAY); }
        else {
          l.reserved = false;
          S.requests.forEach((r) => { if (r.listing_id === l.id && ['pending', 'accepted'].includes(r.status)) { r.status = 'cancelled'; r.status_note = 'The listing was taken down.'; } });
        }
        const t = { live: 'Your listing is live: "', changes: 'Changes needed: "', rejected: 'Listing not approved: "', removed: 'Listing removed: "' }[status] + l.title + '"';
        notify(l.seller_id, 'listing_' + status, t, note || 'Students can now see it and send requests.', status === 'live' ? '#item-' + l.id : '#account/listings');
        if (status === 'live') matchSavedSearches(l);
        log('listing_' + status, 'listing', l.id, l.title + (note ? ' — ' + note : ''));
        n++;
      });
      persist(); return n;
    },
    async adminGetInspection(lid) { requireAdmin(); const i = S.inspections.find((x) => x.listing_id === Number(lid)); return i ? clone(i) : null; },
    async adminSaveInspection(lid, sc, sterilised, notes) {
      await wait(); requireAdmin();
      const l = S.listings.find((x) => x.id === Number(lid)); if (!l) fail('Listing not found.');
      HH.RUBRIC.forEach((r) => { const v = Number(sc[r.id]); if (!(v >= 0 && v <= 10)) fail('Each score must be between 0 and 10.'); });
      let i = S.inspections.find((x) => x.listing_id === l.id);
      if (!i) { i = { listing_id: l.id }; S.inspections.push(i); }
      HH.RUBRIC.forEach((r) => { i[r.id] = Math.round(Number(sc[r.id]) * 10) / 10; });
      Object.assign(i, { inspector_id: sessionId, sterilised: !!sterilised, notes: String(notes || '').trim() || null, inspected_at: now() });
      i.score = scoreOf(i);
      l.score = i.score; l.sterilised = !!sterilised; l.inspected_at = now();
      notify(l.seller_id, 'inspected', 'Verified & Rated: ' + i.score + '/10', '"' + l.title + '" was inspected by the team.', '#item-' + l.id);
      log('inspection_saved', 'listing', l.id, l.title + ' — ' + i.score + '/10');
      persist(); return i.score;
    },
    async adminRequests() {
      await wait(); requireAdmin();
      return S.requests.slice().sort((a, b) => b.id - a.id).map((r) => {
        const o = enrichRequest(r);
        o.buyer = o.buyer || { full_name: (prof(r.buyer_id) || {}).full_name };
        o.seller = o.seller || { full_name: (prof(r.seller_id) || {}).full_name };
        return o;
      });
    },
    async adminCancelRequest(id, reason) {
      await wait(); requireAdmin();
      const r = S.requests.find((x) => x.id === Number(id));
      if (!r || !['pending', 'accepted'].includes(r.status)) fail('Only open requests can be cancelled.');
      const was = r.status;
      r.status = 'cancelled'; r.status_note = reason || 'Cancelled by the team.';
      const l = S.listings.find((x) => x.id === r.listing_id);
      if (was === 'accepted' && l && !S.requests.some((x) => x.listing_id === l.id && x.status === 'accepted')) l.reserved = false;
      notify(r.buyer_id, 'request_cancelled', 'A request was cancelled by the team', reason, '#account/sent');
      notify(r.seller_id, 'request_cancelled', 'A request was cancelled by the team', reason, '#account/received');
      log('request_cancelled', 'request', r.id, reason || ''); persist();
    },
    async adminAddDomain(domain, school) {
      await wait(); requireAdmin();
      domain = String(domain || '').trim().toLowerCase().replace(/^@/, '');
      if (!/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(domain)) fail('Enter a domain like smme.nust.edu.pk');
      const row = S.domains.find((d) => d.domain === domain);
      if (row) row.school = school || null; else S.domains.push({ domain, school: school || null });
      log('domain_saved', 'domain', domain, school || '(student picks)'); persist();
    },
    async adminRemoveDomain(domain) {
      await wait(); requireAdmin();
      S.domains = S.domains.filter((d) => d.domain !== domain);
      log('domain_removed', 'domain', domain, null); persist();
    },
    async adminReports() {
      await wait(); requireAdmin();
      return S.reports.slice().sort((a, b) => b.id - a.id).map((r) => Object.assign(clone(r), {
        reporter: prof(r.reporter_id) ? { id: r.reporter_id, full_name: prof(r.reporter_id).full_name } : null,
        reported_user: r.reported_user_id && prof(r.reported_user_id) ? { id: r.reported_user_id, full_name: prof(r.reported_user_id).full_name, status: prof(r.reported_user_id).status } : null,
        listing: r.listing_id ? (() => { const l = S.listings.find((x) => x.id === r.listing_id); return l ? { id: l.id, title: l.title, status: l.status, seller_id: l.seller_id } : null; })() : null
      }));
    },
    async adminResolveReport(id, status, note) {
      await wait(); requireAdmin();
      const r = S.reports.find((x) => x.id === Number(id)); if (!r) fail('Report not found.');
      r.status = status; r.admin_note = note || null;
      r.resolved_at = status === 'open' ? null : now(); r.resolved_by = status === 'open' ? null : sessionId;
      log('report_' + status, 'report', r.id, note || ''); persist();
    },
    async adminWanted() { await wait(); requireAdmin(); return S.wanted.slice().sort((a, b) => b.id - a.id).map((w) => Object.assign(clone(w), { user: { full_name: (prof(w.user_id) || {}).full_name } })); },
    async adminRemoveWanted(id, note) {
      await wait(); requireAdmin();
      const w = S.wanted.find((x) => x.id === Number(id)); if (w) w.status = 'removed';
      log('wanted_removed', 'wanted', id, note || ''); persist();
    },
    async adminLog() { await wait(); requireAdmin(); return S.admin_log.slice().sort((a, b) => b.id - a.id).map(clone); },
    async adminSetSetting(key, value) {
      await wait(); requireAdmin();
      if (!['manual_approval', 'moving_out_mode', 'moving_out_message', 'listing_plans', 'payment_account'].includes(key)) fail('Unknown setting.');
      S.settings[key] = value; log('setting_changed', 'setting', key, JSON.stringify(value)); persist();
    },

    // ----- demo helpers
    demo: {
      reset() { localStorage.removeItem(KEY); localStorage.removeItem(SKEY); S = seed(); persist(); setSession(null); },
      loginAs(who) { setSession(who === 'admin' ? 'u-team' : 'u-ayesha'); },
      accounts: [
        { who: 'student', email: 'ayesha.malik@seecs.edu.pk', password: 'demo1234' },
        { who: 'admin', email: 'team@seecs.nust.edu.pk', password: 'demo1234' }
      ]
    }
  };

  HH.DemoAPI = api;
})();
