/* Hostel Hub360 — join, verify, sign in, password reset */
(function () {
  'use strict';
  const HH = (window.HH = window.HH || {});
  const { html, raw, t, icon, state, $ } = HH;
  const V = (HH.views = HH.views || {});
  const api = () => HH.api;
  const isDemo = () => HH.api && HH.api.mode === 'demo';

  function side(title, points, art) {
    return html`<aside class="auth-side"><div class="auth-side-top"><span class="eyebrow">Hostel Hub360</span><h2 class="h2" style="margin-top:14px">${title}</h2></div>
      <div class="auth-hero" aria-hidden="true">${raw(HH.art.heroSvg())}</div>
      <ul class="stack" style="list-style:none;padding:0;margin:0;--gap:14px">${points.map((p) => html`<li class="row" style="flex-wrap:nowrap;align-items:flex-start"><span class="vmark">${raw(icon('check'))}</span><span>${p}</span></li>`)}</ul></aside>`;
  }
  const pwField = (id, name, label, auto) => html`<div class="field"><label for="${id}">${label} <span class="req" aria-hidden="true">*</span></label>
    <div class="input-group" style="position:relative"><input class="input" id="${id}" name="${name}" type="password" autocomplete="${auto}" required minlength="8" aria-describedby="${id}-h" style="padding-inline-end:84px;border-radius:var(--radius)">
    <button class="link-btn small" type="button" data-show-pw="${id}" style="position:absolute;inset-inline-end:12px;top:50%;transform:translateY(-50%)" aria-pressed="false">Show</button></div>
    <span class="hint" id="${id}-h">At least 8 characters, with a letter and a number.</span></div>`;
  function bindPw(root) {
    root.addEventListener('click', (e) => {
      const b = e.target.closest('[data-show-pw]'); if (!b) return;
      const i = root.querySelector('#' + b.dataset.showPw);
      const show = i.type === 'password';
      i.type = show ? 'text' : 'password'; b.textContent = show ? 'Hide' : 'Show'; b.setAttribute('aria-pressed', String(show));
    });
  }
  const demoCode = (code, what) => code ? html`<div class="demo-code" role="status"><span class="muted small">Demo mode — in the real site this ${what} is e-mailed.</span><br>Your code: <strong>${code}</strong></div>` : '';

  // ================================================================ JOIN
  V.join = async function (route, main) {
    if (state.me) { location.hash = '#account'; return; }
    main.innerHTML = html`<div class="auth-wrap">${side('Join the NUST student marketplace', [
        'Any NUST e-mail works: @seecs.edu.pk, @smme.nust.edu.pk, @student.nust.edu.pk and every other school.',
        'Confirm with a 6-digit code and get the Verified NUST Student badge.',
        'Your e-mail and registration number stay private. Your phone is shared only in accepted deals.'], 'mattress')}
      <div class="auth-main"><div>
        <p class="eyebrow">Step 1 of 2</p><h1 class="h1" style="font-size:clamp(2rem,5vw,3.2rem);margin:8px 0 10px">${t('join')}</h1>
        <p class="muted">Already have an account? <a href="#sign-in">${t('signIn')}</a></p>
        <form class="form" id="join-form" novalidate style="margin-top:24px">
          <div class="field"><label for="j-name">Full name <span class="req" aria-hidden="true">*</span></label><input class="input" id="j-name" name="full_name" autocomplete="name" required maxlength="80"></div>
          <div class="field"><label for="j-email">University e-mail <span class="req" aria-hidden="true">*</span></label>
            <input class="input" id="j-email" name="email" type="email" autocomplete="email" inputmode="email" required placeholder="name@seecs.edu.pk" aria-describedby="j-email-h">
            <span class="hint" id="j-email-h">Must end in nust.edu.pk (any school) or seecs.edu.pk.</span><span id="j-school-auto" class="small" aria-live="polite"></span></div>
          <div class="field" id="j-school-field" hidden><label for="j-school">Your school <span class="req" aria-hidden="true">*</span></label>
            <select class="input" id="j-school" name="school"><option value="">Choose…</option>${HH.options(HH.SCHOOLS)}</select>
            <span class="hint">We could not tell your school from your e-mail, so it will show as “self-selected”.</span></div>
          <div class="form-grid">
            <div class="field"><label for="j-reg">Registration number <span class="req" aria-hidden="true">*</span></label><input class="input" id="j-reg" name="reg_no" required maxlength="30" placeholder="e.g. 412345" aria-describedby="j-reg-h"><span class="hint" id="j-reg-h">${raw(icon('lock'))} Only you and the team see this.</span></div>
            <div class="field"><label for="j-phone">Phone number <span class="req" aria-hidden="true">*</span></label><input class="input" id="j-phone" name="phone" type="tel" autocomplete="tel" inputmode="tel" required placeholder="0300 1234567" aria-describedby="j-phone-h"><span class="hint" id="j-phone-h">Shown only to the other student after a request is accepted.</span></div>
          </div>
          <fieldset><legend>Are you a hostelite or a day scholar? <span class="req" aria-hidden="true">*</span></legend>
            <div class="segmented"><label><input type="radio" name="living" value="campus" checked><span>Hostelite</span></label><label><input type="radio" name="living" value="off_campus"><span>Day scholar</span></label></div></fieldset>
          <div class="field" id="j-hostel-area-field"><label for="j-harea">Where is your hostel? <span class="req" aria-hidden="true">*</span></label><select class="input" id="j-harea" name="hostel_area">${['NUST campus', 'H-12', 'H-13', 'G-11', 'Other'].map((a) => html`<option ${a === 'NUST campus' ? raw('selected') : ''}>${a}</option>`)}</select><span class="hint">Private hostels in H-13 or G-11 count as hostelite too.</span></div>
          <div class="field" id="j-hostel-field"><label for="j-hostel">Hostel name <span class="req" aria-hidden="true">*</span></label><input class="input" id="j-hostel" name="hostel" list="hostel-list" maxlength="60" placeholder="e.g. Rumi Hostel" aria-describedby="j-hostel-h">
            <datalist id="hostel-list">${HH.HOSTELS.map((h) => html`<option value="${h}">`)}</datalist><span class="hint" id="j-hostel-h">Shown only to the other student after a request is accepted.</span></div>
          ${pwField('j-pw', 'password', 'Password', 'new-password')}
          <label class="check"><input type="checkbox" name="agreed" required> <span>I agree to the <button type="button" class="link-btn" data-legal="terms">terms of use</button>, the <button type="button" class="link-btn" data-legal="privacy">privacy policy</button> and the <button type="button" class="link-btn" data-legal="prohibited">prohibited-items list</button>.</span></label>
          <p class="form-error" aria-live="assertive"></p>
          <button class="btn btn-block" type="submit">Create account ${raw(icon('arrowR', 'flip-rtl'))}</button>
        </form></div></div></div>`;
    const form = $('#join-form');
    bindPw(form);
    let rule = null;
    const checkEmail = HH.debounce(async () => {
      const v = form.email.value.trim();
      const out = $('#j-school-auto'), sf = $('#j-school-field');
      if (!v.includes('@') || v.split('@')[1].length < 3) { out.textContent = ''; sf.hidden = true; return; }
      try {
        rule = await api().checkEmail(v);
        if (!rule.allowed) { out.innerHTML = ''; HH.fieldError(form, 'email', rule.reason || 'Use your NUST university e-mail.'); sf.hidden = true; return; }
        HH.fieldError(form, 'email', null);
        if (rule.school) { out.innerHTML = html`<span class="vmark">${raw(icon('check'))} School: ${rule.school} (from your e-mail)</span>`.toString(); sf.hidden = true; }
        else {
          out.textContent = '';
          sf.hidden = false;
          if (rule.schools) { const cur = form.school.value; form.school.innerHTML = '<option value="">Choose…</option>' + HH.options(rule.schools, cur).join(''); }
        }
      } catch (e) { /* offline: the server checks again */ }
    }, 350);
    form.email.addEventListener('input', checkEmail);
    form.email.addEventListener('blur', checkEmail);
    form.addEventListener('change', (e) => { if (e.target.name === 'living') { $('#j-hostel-field').hidden = e.target.value !== 'campus'; $('#j-hostel-area-field').hidden = e.target.value !== 'campus'; HH.clearErrors(form); } });
    form.addEventListener('click', (e) => {
      const b = e.target.closest('[data-legal]'); if (!b) return;
      const L = HH.LEGAL[b.dataset.legal];
      HH.modal({ title: L.title, body: '<div class="prose">' + L.body + '</div>', foot: '<button class="btn" type="button" data-close>Close</button>', wide: true });
    });
    form.addEventListener('submit', async (e) => {
      e.preventDefault(); HH.clearErrors(form);
      const v = HH.formData(form);
      let ok = true;
      const err = (n, m) => { HH.fieldError(form, n, m); ok = false; };
      if (String(v.full_name).trim().length < 2) err('full_name', 'Enter your full name.');
      const r = HH.emailRule(v.email, state.domains || HH.DEFAULT_DOMAINS);
      if (!r.allowed && !(rule && rule.allowed)) err('email', r.reason);
      if (!$('#j-school-field').hidden && !v.school) err('school', 'Choose your school.');
      if (String(v.reg_no).trim().length < 3) err('reg_no', 'Enter your registration number.');
      if (!HH.phoneOk(v.phone)) err('phone', 'Enter a valid phone number, for example 0300 1234567.');
      if (v.living === 'campus' && String(v.hostel || '').trim().length < 2) err('hostel', 'Enter your hostel name.');
      if (v.living !== 'campus') v.hostel = '';
      if (!HH.passwordOk(v.password)) err('password', 'Use at least 8 characters with a letter and a number.');
      if (!v.agreed) err('agreed', 'Please tick to agree.');
      if (!ok) { HH.formError(form, 'Please fix the highlighted fields.'); return HH.focusFirstError(form); }
      try {
        const res = await HH.busy(form.querySelector('[type="submit"]'), () => api().signUp(v));
        sessionStorage.setItem('hh360-verify', JSON.stringify({ email: res.email, code: res.demoCode || null }));
        location.hash = '#verify';
      } catch (ex) { HH.formError(form, ex.message); }
    });
    return t('join') + ' — Hostel Hub360';
  };

  // ================================================================ VERIFY
  V.verify = async function (route, main) {
    const saved = JSON.parse(sessionStorage.getItem('hh360-verify') || '{}');
    const email = route.query.email || saved.email || '';
    // Live site: Supabase sends a confirm LINK. Show a link-first page; the code box stays as a fallback.
    const linkMode = !isDemo() || route.query.link === '1';
    if (linkMode) {
      const outlook = /nust\.edu\.pk$|seecs\.edu\.pk$/i.test(email) ? 'https://outlook.office.com/mail/' : '';
      main.innerHTML = html`<div class="wrap section"><div class="narrow" style="margin:0 auto;max-width:600px">
        <p class="eyebrow">Step 2 of 2</p><h1 class="h1" style="font-size:clamp(2rem,5vw,3.2rem);margin:8px 0 14px">Confirm your e-mail</h1>
        <p class="lead">We sent a <strong>confirmation link</strong> to <strong>${email || 'your university e-mail'}</strong>. Open the e-mail and tap the button inside. You will be signed in and get your Verified NUST Student badge straight away.</p>
        <ol class="link-steps">
          <li><span class="link-step-n">1</span><div><strong>Open your university inbox</strong><p>Look for an e-mail from <strong>Hostel Hub360</strong>. Not there? Check <strong>Spam / Junk</strong> and the <strong>Other</strong> tab in Outlook, then mark it <strong>Not spam</strong>.</p></div></li>
          <li><span class="link-step-n">2</span><div><strong>Tap "Confirm your mail"</strong><p>The link works for one hour. Open it on this phone or computer to be signed in here.</p></div></li>
          <li><span class="link-step-n">3</span><div><strong>You are in</strong><p>The website opens your account with the Verified badge. Nothing else to type.</p></div></li>
        </ol>
        <div class="form-actions" style="margin-top:22px">
          ${outlook ? html`<a class="btn btn-amber" href="${outlook}" target="_blank" rel="noopener">${raw(icon('send'))}Open Outlook</a>` : ''}
          <button class="btn btn-ghost" type="button" id="v-resend">Send the link again</button>
          <button class="btn btn-ghost" type="button" id="v-done">I have confirmed</button>
        </div>
        <p class="form-error" id="v-err" aria-live="assertive"></p>
        <details class="sell-more" style="margin-top:26px"><summary>Got a 6-digit code instead?</summary>
          <form class="form" id="v-form" novalidate style="margin-top:14px">
            ${email ? html`<input type="hidden" name="email" value="${email}">` : html`<div class="field"><label for="v-email">University e-mail</label><input class="input" id="v-email" name="email" type="email" required autocomplete="email"></div>`}
            <div class="field"><label for="v-code">6-digit code</label>
              <input class="input code-input" id="v-code" name="code" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" maxlength="6" required></div>
            <p class="form-error" aria-live="assertive"></p>
            <div class="form-actions"><button class="btn" type="submit">Confirm</button></div>
          </form></details>
        <div class="notice" style="margin-top:22px">${raw(icon('info'))}<p class="mt0">Wrong address? <a href="#join">Start again</a>. Already confirmed on another device? <a href="#sign-in">Sign in</a>.</p></div>
      </div></div>`;
      const resend = $('#v-resend'), err = $('#v-err'), form = $('#v-form');
      let cool = 0, timer;
      const cooldown = (sec) => {
        cool = sec; resend.disabled = true; clearInterval(timer);
        const tick = () => { resend.textContent = cool > 0 ? 'Send the link again (' + cool + 's)' : 'Send the link again'; if (cool-- <= 0) { resend.disabled = false; clearInterval(timer); } };
        tick(); timer = setInterval(tick, 1000);
      };
      if (!isDemo()) cooldown(45);
      const done = async () => {
        await HH.refreshMe();
        if (state.me) {
          sessionStorage.removeItem('hh360-verify');
          HH.toast(state.me.status === 'approved' ? 'Confirmed! You are now a Verified NUST Student.' : 'E-mail confirmed. The team will approve your account soon.', 'ok');
          location.hash = '#account?welcome=1'; return true;
        }
        return false;
      };
      resend.addEventListener('click', async () => {
        err.textContent = '';
        const em = email || (form.email && form.email.value.trim());
        if (!em) { err.textContent = 'Enter your e-mail in the box below first.'; return; }
        try {
          const r = await HH.busy(resend, () => api().resendCode(em, 'signup'));
          if (r && r.demoCode) sessionStorage.setItem('hh360-verify', JSON.stringify({ email: em, code: r.demoCode }));
          HH.toast('A new confirmation link is on its way. Use the newest e-mail.', 'ok'); cooldown(60);
        } catch (e) { err.textContent = e.message; }
      });
      $('#v-done').addEventListener('click', async () => {
        err.textContent = '';
        const ok = await HH.busy($('#v-done'), done);
        if (!ok) err.textContent = 'Not confirmed here yet. Tap the link in the e-mail first. If you opened it on another device, sign in here with your e-mail and password.';
      });
      // if the link is opened in another tab of this browser, this page notices and moves on
      const poll = setInterval(async () => {
        if (!document.body.contains(resend)) return clearInterval(poll);
        if (document.visibilityState === 'visible' && await done()) clearInterval(poll);
      }, 5000);
      form.code.addEventListener('input', () => { form.code.value = form.code.value.replace(/\D/g, '').slice(0, 6); if (form.code.value.length === 6) form.requestSubmit(); });
      form.addEventListener('submit', async (e) => {
        e.preventDefault(); HH.clearErrors(form);
        if (!/^\d{6}$/.test(form.code.value)) { HH.fieldError(form, 'code', 'Enter the 6 digits from the e-mail.'); return form.code.focus(); }
        try {
          await HH.busy(form.querySelector('[type="submit"]'), () => api().verifyCode(form.email.value, form.code.value, 'signup'));
          if (!(await done())) location.hash = '#sign-in';
        } catch (ex) { HH.formError(form, ex.message); form.code.select(); }
      });
      return 'Confirm your e-mail — Hostel Hub360';
    }
    main.innerHTML = html`<div class="wrap section"><div class="narrow" style="margin:0 auto;max-width:560px">
      <p class="eyebrow">Step 2 of 2</p><h1 class="h1" style="font-size:clamp(2rem,5vw,3.2rem);margin:8px 0 14px">Check your e-mail</h1>
      <p class="lead">We sent a 6-digit code to <strong>${email || 'your university e-mail'}</strong>. Enter it below. The code works for one hour.</p>
      <p class="notice" style="margin:0 0 18px"><strong>Not in your inbox?</strong>&nbsp;Look in <strong>Spam / Junk</strong> (and the Other tab in Outlook) for an e-mail from Hostel Hub360, then mark it <strong>Not spam</strong>.</p>
      <div id="v-demo">${isDemo() ? demoCode(saved.code, 'code') : ''}</div>
      <form class="form" id="v-form" novalidate style="margin-top:24px">
        ${email ? html`<input type="hidden" name="email" value="${email}">` : html`<div class="field"><label for="v-email">University e-mail</label><input class="input" id="v-email" name="email" type="email" required autocomplete="email"></div>`}
        <div class="field"><label for="v-code">6-digit code</label>
          <input class="input code-input" id="v-code" name="code" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" maxlength="6" required></div>
        <p class="form-error" aria-live="assertive"></p>
        <div class="form-actions"><button class="btn" type="submit">Confirm</button>
          <button class="btn btn-ghost" type="button" id="v-resend">Send a new code</button></div>
      </form>
      <div class="notice" style="margin-top:28px">${raw(icon('info'))}<div><p class="mt0">No code? Check your spam folder. The e-mail also has a <strong>confirm link</strong> — clicking it works too.</p><p>Wrong address? <a href="#join">Start again</a>.</p></div></div>
    </div></div>`;
    const form = $('#v-form'), resend = $('#v-resend');
    form.code.focus();
    form.code.addEventListener('input', () => { form.code.value = form.code.value.replace(/\D/g, '').slice(0, 6); if (form.code.value.length === 6) form.requestSubmit(); });
    let cool = 0, timer;
    const cooldown = (s) => {
      cool = s; resend.disabled = true; clearInterval(timer);
      const tick = () => { resend.textContent = cool > 0 ? 'Send a new code (' + cool + 's)' : 'Send a new code'; if (cool-- <= 0) { resend.disabled = false; clearInterval(timer); } };
      tick(); timer = setInterval(tick, 1000);
    };
    if (!isDemo()) cooldown(45);
    resend.addEventListener('click', async () => {
      const em = form.email.value.trim();
      if (!em) return HH.formError(form, 'Enter your e-mail first.');
      try {
        const r = await HH.busy(resend, () => api().resendCode(em, 'signup'));
        if (r.demoCode) { $('#v-demo').innerHTML = demoCode(r.demoCode, 'code').toString(); sessionStorage.setItem('hh360-verify', JSON.stringify({ email: em, code: r.demoCode })); }
        HH.toast('A new code is on its way.', 'ok'); cooldown(60);
      } catch (e) { HH.formError(form, e.message); }
    });
    form.addEventListener('submit', async (e) => {
      e.preventDefault(); HH.clearErrors(form);
      if (!/^\d{6}$/.test(form.code.value)) { HH.fieldError(form, 'code', 'Enter the 6 digits from the e-mail.'); return form.code.focus(); }
      try {
        const r = await HH.busy(form.querySelector('[type="submit"]'), () => api().verifyCode(form.email.value, form.code.value, 'signup'));
        sessionStorage.removeItem('hh360-verify');
        await HH.refreshMe();
        HH.toast(state.me && state.me.status === 'approved' ? 'Confirmed! You are now a Verified NUST Student.' : 'E-mail confirmed. The team will approve your account soon.', 'ok');
        location.hash = r && r.already ? '#account' : '#account?welcome=1';
      } catch (ex) { HH.formError(form, ex.message); form.code.select(); }
    });
    return 'Confirm your e-mail — Hostel Hub360';
  };

  // ================================================================ SIGN IN
  function signIn(team) {
    return async function (route, main) {
      const next = route.query.next || (team ? 'team' : 'account');
      if (state.me) { location.hash = '#' + next; return; }
      main.innerHTML = html`<div class="auth-wrap">${side(team ? 'Hostel Hub360 team' : 'Welcome back', team
          ? ['Approve students and listings.', 'Score inspections with the weighted rubric.', 'Every action is saved in the activity log.']
          : ['Your saved items and requests are waiting.', 'Chat with buyers and sellers after a request is accepted.', 'Get alerts when a saved search matches.'], team ? 'calculator' : 'kettle')}
        <div class="auth-main"><div>
          <p class="eyebrow">${team ? 'Team only' : 'Hostel Hub360'}</p><h1 class="h1" style="font-size:clamp(2rem,5vw,3.2rem);margin:8px 0 10px">${team ? t('teamSignIn') : t('signIn')}</h1>
          ${team ? html`<p class="muted">Team accounts are normal student accounts that were made admins in the database.</p>` : html`<p class="muted">New here? <a href="#join">Create an account</a></p>`}
          ${route.query.msg ? html`<div class="notice notice-warn" style="margin-top:16px">${raw(icon('info'))}<p class="mt0">${route.query.msg}</p></div>` : ''}
          <form class="form" id="si-form" novalidate style="margin-top:24px">
            <div class="field"><label for="si-email">University e-mail</label><input class="input" id="si-email" name="email" type="email" autocomplete="username" inputmode="email" required></div>
            <div class="field"><label for="si-pw">Password</label><div style="position:relative"><input class="input" id="si-pw" name="password" type="password" autocomplete="current-password" required style="padding-inline-end:84px">
              <button class="link-btn small" type="button" data-show-pw="si-pw" style="position:absolute;inset-inline-end:12px;top:50%;transform:translateY(-50%)" aria-pressed="false">Show</button></div></div>
            <p class="form-error" aria-live="assertive"></p>
            <button class="btn btn-block" type="submit">${t('signIn')}</button>
            <p class="small center"><a href="#forgot">Forgot password?</a></p>
          </form>
          ${isDemo() ? html`<div class="demo-code" style="margin-top:20px"><strong style="font-size:14px;letter-spacing:0">Demo accounts</strong>
            <div class="row" style="margin-top:10px"><button class="btn btn-sm" type="button" data-demo-login="student">Try as a student</button><button class="btn btn-sm btn-ghost" type="button" data-demo-login="admin">Try as the team</button></div>
            <p class="small muted" style="margin:10px 0 0">Or sign in with ayesha.malik@seecs.edu.pk / demo1234 (student) or team@seecs.nust.edu.pk / demo1234 (team).</p></div>` : ''}
        </div></div></div>`;
      const form = $('#si-form');
      bindPw(form);
      form.email.focus();
      form.addEventListener('submit', async (e) => {
        e.preventDefault(); HH.clearErrors(form);
        const v = HH.formData(form);
        if (!v.email || !v.password) return HH.formError(form, 'Enter your e-mail and password.');
        try {
          await HH.busy(form.querySelector('[type="submit"]'), () => api().signIn(v.email, v.password));
          await HH.refreshMe();
          if (team && !(state.me && state.me.is_admin)) { HH.toast('This account is not a team account.', 'bad'); location.hash = '#account'; return; }
          location.hash = '#' + next;
        } catch (ex) {
          if (ex.code === 'unconfirmed') {
            sessionStorage.setItem('hh360-verify', JSON.stringify({ email: v.email }));
            HH.toast('Please confirm your e-mail first. We can send you a new code.', 'bad');
            location.hash = '#verify';
            return;
          }
          HH.formError(form, ex.message);
        }
      });
      return (team ? t('teamSignIn') : t('signIn')) + ' — Hostel Hub360';
    };
  }
  V['sign-in'] = signIn(false);
  V['team-sign-in'] = signIn(true);

  // ================================================================ FORGOT / RESET
  V.forgot = async function (route, main) {
    main.innerHTML = html`<div class="wrap section"><div style="margin:0 auto;max-width:560px">
      <p class="eyebrow">Account help</p><h1 class="h1" style="font-size:clamp(2rem,5vw,3.2rem);margin:8px 0 14px">Forgot password</h1>
      <form class="form" id="fp-1" novalidate>
        <p class="lead mt0">Enter your university e-mail. We will send a 6-digit code and a reset link.</p>
        <div class="field"><label for="fp-email">University e-mail</label><input class="input" id="fp-email" name="email" type="email" autocomplete="email" required></div>
        <p class="form-error" aria-live="assertive"></p>
        <button class="btn" type="submit">Send code</button>
      </form>
      <form class="form" id="fp-2" novalidate hidden style="margin-top:8px">
        <div id="fp-demo"></div>
        <p class="lead mt0">If an account exists for <strong id="fp-to"></strong>, a code is on its way. Enter it with your new password, or click the link in the e-mail.</p>
        <div class="field"><label for="fp-code">6-digit code</label><input class="input code-input" id="fp-code" name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" required></div>
        ${pwField('fp-pw', 'password', 'New password', 'new-password')}
        <p class="form-error" aria-live="assertive"></p>
        <div class="form-actions"><button class="btn" type="submit">Set new password</button><button class="btn btn-ghost" type="button" id="fp-resend">Send a new code</button></div>
      </form></div></div>`;
    const f1 = $('#fp-1'), f2 = $('#fp-2');
    let email = '';
    bindPw(f2);
    f1.email.focus();
    const send = async (btn) => {
      const r = await HH.busy(btn, () => api().forgotPassword(email));
      $('#fp-demo').innerHTML = isDemo() ? (r.demoCode ? demoCode(r.demoCode, 'code').toString() : '<div class="demo-code">Demo mode: no account uses that e-mail.</div>') : '';
    };
    f1.addEventListener('submit', async (e) => {
      e.preventDefault(); HH.clearErrors(f1);
      email = f1.email.value.trim();
      if (!/@/.test(email)) { HH.fieldError(f1, 'email', 'Enter your e-mail.'); return f1.email.focus(); }
      try { await send(f1.querySelector('[type="submit"]')); f1.hidden = true; f2.hidden = false; $('#fp-to').textContent = email; f2.code.focus(); }
      catch (ex) { HH.formError(f1, ex.message); }
    });
    $('#fp-resend').addEventListener('click', async (e) => { try { await send(e.currentTarget); HH.toast('A new code is on its way.', 'ok'); } catch (ex) { HH.formError(f2, ex.message); } });
    f2.addEventListener('submit', async (e) => {
      e.preventDefault(); HH.clearErrors(f2);
      const v = HH.formData(f2);
      if (!/^\d{6}$/.test(String(v.code).trim())) { HH.fieldError(f2, 'code', 'Enter the 6 digits from the e-mail.'); return HH.focusFirstError(f2); }
      if (!HH.passwordOk(v.password)) { HH.fieldError(f2, 'password', 'Use at least 8 characters with a letter and a number.'); return HH.focusFirstError(f2); }
      try {
        await HH.busy(f2.querySelector('[type="submit"]'), async () => { await api().verifyCode(email, v.code, 'recovery'); await api().updatePassword(v.password); });
        await HH.refreshMe();
        HH.toast('Password changed. You are signed in.', 'ok');
        location.hash = '#account';
      } catch (ex) { HH.formError(f2, ex.message); }
    });
    return 'Forgot password — Hostel Hub360';
  };

  V.reset = async function (route, main) {
    if (!state.me) { location.hash = '#forgot'; return; }
    main.innerHTML = html`<div class="wrap section"><div style="margin:0 auto;max-width:560px">
      <p class="eyebrow">Account help</p><h1 class="h1" style="font-size:clamp(2rem,5vw,3.2rem);margin:8px 0 14px">Choose a new password</h1>
      <form class="form" id="rs-form" novalidate>${pwField('rs-pw', 'password', 'New password', 'new-password')}
        <p class="form-error" aria-live="assertive"></p><button class="btn" type="submit">Save password</button></form></div></div>`;
    const form = $('#rs-form'); bindPw(form); form.password.focus();
    form.addEventListener('submit', async (e) => {
      e.preventDefault(); HH.clearErrors(form);
      if (!HH.passwordOk(form.password.value)) { HH.fieldError(form, 'password', 'Use at least 8 characters with a letter and a number.'); return form.password.focus(); }
      try { await HH.busy(form.querySelector('[type="submit"]'), () => api().updatePassword(form.password.value)); HH.toast('Password changed.', 'ok'); location.hash = '#account'; }
      catch (ex) { HH.formError(form, ex.message); }
    });
    return 'New password — Hostel Hub360';
  };
})();
