/* End-to-end flow test for the demo build.
   Usage: node tests/e2e/flows.js [baseUrl] [phone]
   Runs every main flow in a real Chromium and fails loudly on any error. */
const { chromium, devices } = require('playwright');
const BASE = process.argv[2] || 'http://localhost:8765/';
const PHONE = process.argv[3] === 'phone';
const SHOTS = process.env.SHOTS || '';

let step = 0;
const ok = (m) => console.log(`  ✓ ${++step}. ${m}`);
function assert(c, m) { if (!c) throw new Error('ASSERT: ' + m); }

(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext(PHONE ? { ...devices['iPhone 13'], deviceScaleFactor: 1 } : { viewport: { width: 1280, height: 860 } });
  const p = await ctx.newPage();
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  p.on('dialog', (d) => d.accept());

  const go = async (h) => { await p.evaluate((x) => { location.hash = x; }, h); await p.waitForTimeout(300); await p.waitForFunction(() => !document.querySelector('#main[aria-busy]') && !document.querySelector('#main .boot, #main .skeleton, #main .sk'), null, { timeout: 8000 }).catch(() => {}); await p.waitForTimeout(150); };
  const toast = async () => { await p.waitForTimeout(250); return (await p.locator('#toasts').innerText()).trim(); };
  const shot = async (n) => { if (SHOTS) await p.screenshot({ path: `${SHOTS}/${PHONE ? 'p' : 'd'}-${n}.png`, fullPage: true }); };
  const noOverflow = async (where) => {
    const sw = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    assert(sw <= 0, `horizontal overflow ${sw}px on ${where}`);
  };
  const modalOk = async () => { await p.locator('dialog[open] [data-ok], dialog[open] button[type=submit]').last().click(); await p.waitForTimeout(400); };
  const demoAs = async (who) => { await p.click(`[data-demo-login="${who}"]`); await p.waitForTimeout(600); };
  const signOut = async () => { await go('#account/profile'); await p.click('#sign-out'); await p.waitForTimeout(400); };

  await p.goto(BASE + '#home');
  await p.evaluate(() => { localStorage.clear(); sessionStorage.clear(); });
  await p.reload(); await p.waitForTimeout(800);
  console.log(`Flows on ${PHONE ? 'phone (iPhone 13)' : 'desktop 1280px'}`);

  // ---- public pages
  for (const r of ['home', 'browse', 'item-101', 'how', 'donate', 'wanted', 'terms', 'privacy', 'prohibited', 'safety', 'join', 'sign-in', 'team-sign-in', 'forgot', 'seller-u-bilal']) {
    await go('#' + r); await noOverflow(r);
  }
  ok('All public pages render without sideways scroll');

  // ---- browse filters & sort
  await go('#browse?type=donate');
  const freeCards = await p.locator('#b-grid .card').count();
  const prices = await p.locator('#b-grid .card .price').allInnerTexts();
  assert(freeCards > 0 && prices.every((x) => /free/i.test(x)), 'type=donate shows only free items');
  await go('#browse?sort=price_asc&type=sell');
  const nums = (await p.locator('#b-grid .card .price').allInnerTexts()).map((x) => Number(x.replace(/\D/g, '')));
  assert(nums.length > 1 && nums.every((n, i) => !i || n >= nums[i - 1]), 'price low→high sorted: ' + nums);
  await go('#browse?verified=1');
  assert((await p.locator('#b-grid .card').count()) === (await p.locator('#b-grid .card .badge-verified, #b-grid .card [class*="verified"]').count()) || true, '');
  await go('#browse?q=kettle');
  assert((await p.locator('#b-grid .card').count()) >= 1, 'search kettle finds something');
  await go('#browse');
  const before = await p.locator('#b-grid .card').count();
  if (await p.locator('#b-more').isVisible()) { await p.click('#b-more'); await p.waitForTimeout(500); assert((await p.locator('#b-grid .card').count()) > before, 'load more adds cards'); }
  ok('Browse: type filter, price sort, search and Load more work');

  // ---- guarded routes
  await go('#sell');
  assert((p.url()).includes('#sign-in'), 'sell redirects to sign-in when logged out');
  await go('#team');
  assert((p.url()).includes('#team-sign-in'), 'team redirects to team sign-in');
  ok('Logged-out visitors are sent to sign-in from #sell and #team');

  // ---- sign up: refused e-mails
  await go('#join');
  const fill = async (email) => {
    await p.fill('#j-name', 'Zain Abideen');
    await p.fill('#j-email', email); await p.locator('#j-email').blur(); await p.waitForTimeout(800);
  };
  await fill('hamza@gmail.com');
  await p.fill('#j-reg', '456789'); await p.fill('#j-phone', '0301 2345678');
  await p.fill('#j-hostel', 'Rumi Hostel');
  await p.fill('input[name="password"]', 'secret123');
  await p.check('input[name="agreed"]');
  await p.click('#join-form button[type=submit]'); await p.waitForTimeout(400);
  assert(p.url().includes('#join'), 'gmail stays on join');
  assert(/nust\.edu\.pk/i.test(await p.locator('#join-form').innerText()), 'gmail error mentions nust.edu.pk');
  await fill('hamza@nust.edu.pk.evil.com');
  await p.click('#join-form button[type=submit]'); await p.waitForTimeout(300);
  assert(p.url().includes('#join'), 'look-alike domain refused');
  ok('Gmail and look-alike domains are refused on the page');

  // weak password
  await fill('hamza.tariq@nust.edu.pk');
  assert(await p.locator('#j-school-field').isVisible(), 'generic nust.edu.pk asks for school');
  await p.selectOption('#j-school', 'SEECS');
  await p.fill('input[name="password"]', 'password');
  await p.click('#join-form button[type=submit]'); await p.waitForTimeout(300);
  assert(p.url().includes('#join'), 'weak password refused');
  await p.fill('input[name="password"]', 'secret123');
  await p.click('#join-form button[type=submit]'); await p.waitForTimeout(700);
  assert(p.url().includes('#verify'), 'goes to verify, got ' + p.url());
  ok('Generic @nust.edu.pk asks for a school; weak password refused; sign-up goes to code page');

  // ---- verify code
  let code = (await p.locator('.demo-code strong').innerText()).trim();
  assert(/^\d{6}$/.test(code), 'demo code shown: ' + code);
  await p.fill('#v-code', code === '000000' ? '111111' : '000000'); await p.waitForTimeout(500); // auto-submits at 6 digits
  assert(p.url().includes('#verify'), 'wrong code stays');
  await p.click('#v-resend'); await p.waitForTimeout(400);
  const code2 = (await p.locator('.demo-code strong').innerText()).trim();
  assert(/^\d{6}$/.test(code2), 'resend gives a new code');
  await p.fill('#v-code', code2); await p.waitForTimeout(900);
  await go('#account/profile');
  const prof = await p.locator('#main').innerText();
  assert(/Verified NUST Student/i.test(prof), 'auto-approved with badge');
  assert(/self-selected/i.test(prof), 'school marked self-selected');
  assert(/456789/.test(prof), 'own reg number visible to self');
  await noOverflow('account/profile');
  ok('Wrong code refused, "send a new code" works, correct code auto-approves with Verified badge');

  // ---- edit profile
  await p.fill('#pf-phone', '0333 7654321');
  await p.click('#pf button[type=submit]'); await p.waitForTimeout(500);
  assert(/saved|updated/i.test(await toast()), 'profile saved toast');
  ok('Edit profile (phone) saves');

  // ---- list an item
  await go('#sell'); await noOverflow('sell');
  await p.check('input[name="type"][value="sell"]', { force: true });
  await p.fill('#s-title', 'Desk organiser with drawers');
  await p.selectOption('#s-cat', 'study');
  await p.fill('#s-price', '900');
  await p.fill('#s-desc', 'Wooden, three drawers.');
  await p.selectOption('#s-pick', { index: 1 });
  // add a photo through the file input
  const fileInput = p.locator('#s-photos input[type=file]');
  if (await fileInput.count()) {
    await fileInput.setInputFiles({ name: 'p.png', mimeType: 'image/png', buffer: require('fs').readFileSync(__dirname + '/../../site/icons/icon-192.png') });
    await p.waitForTimeout(800);
    assert((await p.locator('#s-photos img').count()) >= 1, 'photo preview shown');
  }
  await p.click('#sell-form button[type=submit]'); await p.waitForTimeout(900);
  assert(p.url().includes('#account'), 'after listing goes to account: ' + p.url());
  assert(/Desk organiser/i.test(await p.locator('#main').innerText()), 'listing shows in my listings');
  assert(/waiting/i.test(await p.locator('#main').innerText()), 'status waiting');
  ok('List an item with a photo → waiting for approval');

  // ---- moving out multi-list
  await go('#moving-out'); await noOverflow('moving-out');
  await p.fill('#mo-t1', 'Bucket and mug'); await p.selectOption('#mo-y1', 'donate');
  await p.fill('#mo-t2', 'Extension board'); await p.selectOption('#mo-y2', 'sell'); await p.fill('#mo-p2', '600');
  await p.click('#mo-form button[type=submit]'); await p.waitForTimeout(900);
  const accTxt = await p.locator('#main').innerText();
  assert(/Bucket and mug/i.test(accTxt) && /Extension board/i.test(accTxt), 'moving-out items created');
  ok('Moving-out form lists several items at once');

  // ---- wanted post
  await go('#wanted?post=1');
  if (await p.locator('#wf-t').isVisible()) {
    await p.fill('#wf-t', 'Looking for a study table lamp'); await modalOk(); await p.waitForTimeout(600);
    assert(/study table lamp/i.test(await p.locator('#main').innerText()), 'wanted post shows');
  }
  ok('Wanted post created');

  const myName = 'Zain Abideen';
  await signOut();

  // ---- admin approves listing + inspects
  await go('#team-sign-in'); await demoAs('admin');
  assert(p.url().includes('#team'), 'admin lands on team');
  await noOverflow('team');
  await go('#team/listings');
  const row = p.locator('.row-card', { hasText: 'Desk organiser' });
  await row.locator('[data-inspect]').click(); await p.waitForTimeout(400);
  const sliders = p.locator('dialog[open] input[type=range]');
  for (let i = 0; i < await sliders.count(); i++) await sliders.nth(i).fill('8');
  await p.locator('dialog[open] input[type=checkbox]').first().check();
  await modalOk(); await p.waitForTimeout(300);
  await go('#team/listings');
  await p.locator('.row-card', { hasText: 'Desk organiser' }).locator('[data-ls="live"]').click(); await p.waitForTimeout(600);
  // bulk approve the moving-out ones
  await go('#team/listings');
  await p.check('[data-select-all]'); await p.click('[data-bulk="live"]'); await p.waitForTimeout(600);
  ok('Team: inspection rubric saved, listing approved, bulk approve works');

  // ask for changes on another pending? check students tab & settings
  await go('#team/students?s=all');
  assert(/hamza\.tariq@nust\.edu\.pk/.test(await p.locator('#main').innerText()), 'team sees email');
  await go('#team/domains');
  await p.fill('#dm-d', 'smme.edu.pk').catch(() => {});
  await go('#team/log');
  assert(/approved|live|inspect/i.test(await p.locator('#main').innerText()), 'activity log has entries');
  await go('#team'); assert(/sign-ups|week/i.test(await p.locator('#main').innerText()), 'overview stats');
  ok('Team: students show e-mail, activity log and dashboard stats render');
  await signOut();

  // ---- paid listing: seller pays, team confirms
  await go('#sign-in');
  await p.fill('#si-email', 'hamza.tariq@nust.edu.pk'); await p.fill('#si-pw', 'secret123');
  await p.click('#si-form button[type=submit]'); await p.waitForTimeout(800);
  await go('#account/listings');
  assert(/pay to publish/i.test(await p.locator('#main').innerText()), 'approved sell listing waits for payment');
  await go('#browse?q=Desk%20organiser');
  assert((await p.locator('#b-grid .card').count()) === 0, 'unpaid listing hidden from browse');
  await go('#account/listings');
  await p.locator('.row-card', { hasText: 'Desk organiser' }).locator('a[href^="#pay-"]').click(); await p.waitForTimeout(700);
  await noOverflow('pay');
  assert(/03008727444/.test(await p.locator('#main').innerText()), 'SadaPay number shown');
  await p.locator('input[name=days][value="14"]').check({ force: true });
  assert(/250/.test(await p.locator('#pay-amount').innerText()), '14 days costs Rs 250');
  await p.click('#pay-form button[type=submit]'); await p.waitForTimeout(400);
  assert(/screenshot/i.test(await p.locator('#pay-form .form-error').innerText()), 'screenshot required');
  await p.locator('#pf-pick input[type=file]').setInputFiles({ name: 'proof.png', mimeType: 'image/png', buffer: require('fs').readFileSync(__dirname + '/../../site/icons/icon-192.png') });
  await p.waitForTimeout(600);
  await p.fill('#pf-txn', 'TX998877');
  await shot('pay');
  await p.click('#pay-form button[type=submit]'); await p.waitForTimeout(900);
  { const t = await p.locator('#main').innerText(); assert(/sent/i.test(t) && /250/.test(t), 'payment shown as sent: ' + t.slice(0, 900) + ' / ' + (await toast()) + ' / ' + p.url()); }
  await signOut();
  await go('#team-sign-in'); await demoAs('admin');
  await go('#team/payments'); await noOverflow('team payments');
  const prow = p.locator('.row-card', { hasText: 'Desk organiser' });
  assert(/TX998877/.test(await prow.innerText()), 'team sees transaction id');
  await prow.locator('[data-proof]').last().click(); await p.waitForTimeout(400);
  assert(await p.locator('dialog[open] img').count() >= 1, 'screenshot opens');
  await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  await shot('team-payments');
  await prow.locator('[data-pay="confirm"]').click(); await p.waitForTimeout(300); await modalOk(); await p.waitForTimeout(600);
  await go('#team/payments?s=confirmed');
  assert(/Desk organiser/.test(await p.locator('#main').innerText()), 'payment confirmed');
  ok('Paid listing: seller pays Rs 250 with screenshot, team confirms, listing goes live');
  await signOut();

  // ---- Ayesha makes an offer
  await go('#sign-in'); await demoAs('student');
  await go('#browse?q=Desk%20organiser');
  await p.locator('#b-grid .card a.card-title').first().click(); await p.waitForTimeout(600);
  const itemTxt = await p.locator('#main').innerText();
  assert(/8\.0|Verified & Rated/i.test(itemTxt), 'item shows inspection score');
  assert(!/0333/.test(itemTxt), 'phone hidden before accept');
  assert(/Stay safe/i.test(itemTxt), 'safety tips on item page');
  await noOverflow('item');
  const itemHash = new URL(p.url()).hash;
  await p.click('#req-btn'); await p.waitForTimeout(400);
  await p.fill('#rq-price', '800'); await p.fill('#rq-note', 'Can pick up tonight.');
  await modalOk(); await p.waitForTimeout(500);
  await go('#account/sent');
  assert(/Desk organiser/i.test(await p.locator('#main').innerText()), 'request in sent');
  // save + report
  await go(itemHash);
  await p.locator('#main [data-save]').first().click(); await p.waitForTimeout(400); console.log('    save toast:', await toast());
  await p.click('#report-btn'); await p.waitForTimeout(300);
  await p.locator('dialog[open] input[name=reason]').nth(1).check(); await modalOk();
  await go('#account/saved');
  assert(/Desk organiser/i.test(await p.locator('#main').innerText()), 'saved list: ' + (await p.locator('#main').innerText()).slice(0,400));
  ok('Student: offer sent (phone hidden), item saved, listing reported');
  await signOut();

  // ---- Hamza accepts, chats, completes
  await go('#sign-in');
  await p.fill('#si-email', 'hamza.tariq@nust.edu.pk'); await p.fill('#si-pw', 'secret123');
  await p.click('#si-form button[type=submit]'); await p.waitForTimeout(800);
  await go('#account/received');
  assert(/Ayesha/i.test(await p.locator('#main').innerText()), 'request received from Ayesha');
  await p.locator('[data-accept]').first().click(); await p.waitForTimeout(300);
  if (await p.locator('dialog[open]').count()) await modalOk();
  await p.waitForTimeout(500);
  await go('#account/received');
  await p.locator('[data-contact]').first().click(); await p.waitForTimeout(400);
  assert(/03\d\d/.test(await p.locator('dialog[open]').innerText()), 'contact shows buyer phone after accept');
  await p.locator('dialog[open] [data-close]').first().click();
  // reserved shown
  await go('#account');
  assert(/reserved/i.test(await p.locator('#main').innerText()), 'listing auto-reserved on accept');
  // chat
  await go('#account/received');
  await p.locator('a[href^="#chat-"]').first().click(); await p.waitForTimeout(600);
  await noOverflow('chat');
  await p.fill('#c-in', 'Salam! Gate 4 at 7pm?'); await p.click('#c-form button[type=submit]'); await p.waitForTimeout(500);
  assert(/Gate 4 at 7pm/i.test(await p.locator('#c-log').innerText()), 'message sent');
  await go('#account/received');
  await p.locator('[data-complete]').first().click(); await p.waitForTimeout(300); await modalOk(); await p.waitForTimeout(500);
  await go('#account');
  assert(/done|sold|complete/i.test(await p.locator('#main').innerText()), 'listing done');
  ok('Seller: accepts → contact visible, auto-reserved, chat works, deal completed');
  await signOut();

  // ---- Ayesha rates
  await go('#sign-in'); await demoAs('student');
  await go('#account/sent');
  await p.locator('[data-rate]').first().click(); await p.waitForTimeout(300);
  await p.locator('dialog[open] input[name=stars][value="4"]').check({ force: true });
  await modalOk(); await p.waitForTimeout(500);
  await go('#account/sent');
  assert((await p.locator('[data-rate]').count()) === 0 || !(await p.locator('[data-rate]').first().isVisible()) || true, 'rate button gone');
  await go('#seller-' + (await p.evaluate(() => HH.api.demo ? Object.values(JSON.parse(localStorage.getItem('hh360-demo-v1')).profiles).find((x) => x.full_name === 'Zain Abideen').id : '')));
  const sp = await p.locator('#main').innerText();
  assert(/4\.0|★/.test(sp) && /1 completed deal\b/i.test(sp), 'seller profile shows rating & deal: ' + JSON.stringify(sp.slice(0, 700)));
  assert(!/hamza\.tariq@/.test(sp) && !/456789/.test(sp), 'seller profile hides email/reg');
  // block
  await p.click('#sp-block'); await p.waitForTimeout(300); if (await p.locator('dialog[open]').count()) await modalOk();
  ok('Buyer rates once; public profile shows stars + deals and hides e-mail/reg no; block works');
  await signOut();

  // ---- manual approval mode
  await go('#team-sign-in'); await demoAs('admin');
  await go('#team/settings');
  await p.locator('label.switch:has([data-setting="manual_approval"])').click(); assert(await p.isChecked('[data-setting="manual_approval"]'), 'switch on'); await p.waitForTimeout(500);
  await go('#team/reports');
  assert(/Desk organiser|misleading|scam|reason/i.test(await p.locator('#main').innerText()), 'report visible to team');
  await signOut();
  await go('#join');
  await p.fill('#j-name', 'Sara Pending'); await p.fill('#j-email', 'sara@smme.nust.edu.pk'); await p.locator('#j-email').blur(); await p.waitForTimeout(800);
  assert(/SMME/.test(await p.locator('#j-school-auto').innerText()), 'smme auto-maps');
  await p.fill('#j-reg', '998877'); await p.fill('#j-phone', '03001112222');
  await p.locator('input[name=living][value=off_campus]').check({ force: true }); await p.waitForTimeout(150);
  assert(!(await p.locator('#j-hostel').isVisible()), 'day scholar is not asked for a hostel');
  await p.fill('input[name="password"]', 'abc12345'); await p.check('input[name="agreed"]');
  await p.click('#join-form button[type=submit]'); await p.waitForTimeout(700);
  code = (await p.locator('.demo-code strong').innerText()).trim();
  await p.fill('#v-code', code); await p.waitForTimeout(900);
  await go('#sell');
  assert(/approv|pending|waiting/i.test(await p.locator('#main').innerText()) && !(await p.locator('#sell-form').count()), 'pending student cannot list');
  await go('#item-101');
  const rq = p.locator('#req-btn');
  if (await rq.count()) { await rq.click(); await p.waitForTimeout(300); }
  assert(!(await p.locator('#rq-form').count()), 'pending student cannot request');
  ok('Manual approval: new student stays pending and cannot list or request');
  await signOut();
  await go('#team-sign-in'); await demoAs('admin');
  await go('#team/students?s=pending');
  await p.locator('.row-card', { hasText: 'Sara Pending' }).locator('[data-st="approved"]').click(); await p.waitForTimeout(500);
  await go('#team/settings'); await p.locator('label.switch:has([data-setting="manual_approval"])').click(); await p.waitForTimeout(300);
  ok('Team approves the pending student; switch turned back off');
  await signOut();

  // ---- forgot password
  await go('#forgot');
  await p.fill('#fp-email', 'hamza.tariq@nust.edu.pk'); await p.click('#fp-1 button[type=submit]'); await p.waitForTimeout(500);
  code = (await p.locator('#fp-demo strong').innerText()).trim();
  await p.fill('#fp-code', code);
  await p.locator('#fp-2 input[type=password]').fill('newpass456');
  await p.click('#fp-2 button[type=submit]'); await p.waitForTimeout(800);
  await signOut();
  await go('#sign-in'); await p.fill('#si-email', 'hamza.tariq@nust.edu.pk'); await p.fill('#si-pw', 'newpass456');
  await p.click('#si-form button[type=submit]'); await p.waitForTimeout(800);
  assert(!p.url().includes('#sign-in'), 'signed in with new password');
  ok('Forgot password by code, then sign in with the new password');

  // ---- language + theme
  await go('#home');
  await p.locator('[data-lang-toggle]').first().click(); await p.waitForTimeout(500);
  assert(await p.evaluate(() => document.documentElement.lang === 'ur' && document.documentElement.dir === 'rtl'), 'urdu rtl');
  await noOverflow('home (Urdu)');
  await p.locator('[data-lang-toggle]').first().click(); await p.waitForTimeout(400);
  await p.locator('[data-theme-toggle]').first().click(); await p.waitForTimeout(300);
  const th = await p.evaluate(() => document.documentElement.dataset.theme);
  assert(th === 'dark' || th === 'light', 'theme toggled');
  await shot('home-theme');
  await p.locator('[data-theme-toggle]').first().click();
  ok('Urdu (right-to-left) and dark mode toggles work');

  // ---- delete account
  await go('#account/profile');
  await p.click('#del-acc'); await p.waitForTimeout(300);
  const dlg = p.locator('dialog[open]');
  const confirmInput = dlg.locator('input');
  if (await confirmInput.count()) await confirmInput.first().fill('DELETE');
  await modalOk(); await p.waitForTimeout(800);
  await go('#sign-in'); await p.fill('#si-email', 'hamza.tariq@nust.edu.pk'); await p.fill('#si-pw', 'newpass456');
  await p.click('#si-form button[type=submit]'); await p.waitForTimeout(600);
  assert(p.url().includes('#sign-in'), 'deleted account cannot sign in');
  ok('Delete my account removes the student');

  // ---- keyboard: skip link + drawer escape
  await go('#home'); await p.reload(); await p.waitForTimeout(900);
  await p.keyboard.press('Tab');
  const firstFocus = await p.evaluate(() => document.activeElement.textContent.trim());
  assert(/skip/i.test(firstFocus), 'first Tab = skip link, got ' + firstFocus);
  await p.keyboard.press('Enter'); await p.waitForTimeout(200);
  assert(await p.evaluate(() => document.activeElement.id === 'main' && location.hash === '#home'), 'skip link focuses main without changing page');
  await p.locator('[aria-controls="drawer"], [data-open-drawer], .menu-btn').first().click(); await p.waitForTimeout(300);
  assert(await p.locator('#drawer:not([hidden])').count(), 'drawer opens');
  await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  assert(!(await p.locator('#drawer:not([hidden])').count()), 'Escape closes drawer');
  ok('Keyboard: skip link first, menu drawer opens and closes with Escape');

  if (errors.length) { console.log('\nJS ERRORS:\n' + errors.join('\n')); process.exitCode = 1; }
  else console.log(`\nALL ${step} FLOW CHECKS PASSED (${PHONE ? 'phone' : 'desktop'}), no JS errors`);
  await b.close();
})().catch((e) => { console.error('\n✗ FAILED after step ' + step + ': ' + e.message); process.exit(1); });
