# Hostel Hub360

A student-to-student marketplace for NUST students to buy, sell, exchange and donate used items. It has a student side and an admin **team panel**.

* Plain HTML, CSS and JavaScript, with no build step. It is a one-page app with links like `#home`, `#browse`, `#item-123`, `#sell`, `#join`, `#sign-in`, `#account` and `#team`.
* **Supabase** provides the database, sign-up/login and photo storage.
* Security is enforced **in the database**, using row-level security, triggers and functions.
* It works on phones, has dark mode, an Urdu/English switch, and can be installed on a phone (PWA).

---

## What's in the folder

| Path | What it is |
|---|---|
| `site/` | **The real website.** Drag this folder into Netlify, or deploy the whole repository on Vercel. |
| `vercel.json` | Tells Vercel to publish `site/` with no build step, plus safety headers. |
| `site/config.js` | Your Supabase project URL and **publishable** key go here. |
| `demo/` | **Demo version.** Same site, but it runs with no database. Sample data is kept in your browser, and there are buttons to try it as a student or as the team. |
| `supabase/schema.sql` | The whole database. Paste it into the Supabase SQL Editor and run it. |
| `supabase/email-templates/` | The "Confirm sign-up" and "Reset password" e-mails, with the 6-digit code plus a link. |
| `supabase/functions/notify/` | The Edge Function that sends notification e-mails through Resend. |
| `tests/` | Database security tests (PostgreSQL) and browser flow tests (Playwright). |

---

## Try the demo first (2 minutes)

* Drag the **`demo`** folder onto <https://app.netlify.com/drop>, or just open `demo/index.html` in a browser.
* Use the bar at the bottom: **Try as a student**, **Try as the team**, **Reset demo data**.
* In the demo, the e-mail codes are shown on screen instead of being sent.
* Demo accounts (password `demo1234`):
  * `ayesha.malik@seecs.edu.pk`: a student
  * `team@seecs.nust.edu.pk`: the admin team

---

## Going live: step by step

### 1. Create a Supabase project
1. Sign in at <https://supabase.com>, then click **New project**.
2. Pick a name, a strong database password, and the region closest to Pakistan (e.g. Singapore or Mumbai).

### 2. Create the database
1. In your project, open **SQL Editor**, then **New query**.
2. Open `supabase/schema.sql`, copy **all** of it, paste it in, and click **Run**.
3. You should see "Success. No rows returned".

The schema creates everything:
* the tables;
* the security rules;
* the photo bucket `listing-photos`;
* the NUST e-mail domains with their schools (SEECS, SMME, SCEE, SCME, S3H, SADA, ASAB, SNS, SINES, IGIS, NLS, JSPPL, CIPS, NSHS, CEME, NBS, plus `student.nust.edu.pk`, `nust.edu.pk` and `seecs.edu.pk`).

> To start again from scratch, use the **RESET** block at the bottom of `schema.sql`.

### 3. Set up sign-up and login
Go to **Authentication → Sign In / Providers** (on older dashboards: **Authentication → Providers → Email**).
1. **Email** provider: **on**.
2. **Confirm email**: **on**. Students must enter the code before they can sign in.
3. **Email OTP length**: **6**.
4. **Email OTP expiration**: `3600` seconds (1 hour).
5. **Minimum password length**: **8**. **Password requirements**: **Letters and digits**.
6. **Secure email change**: on.

Then go to **Authentication → URL Configuration**:
* **Site URL**: your live address, e.g. `https://hostelhub360.netlify.app`. You'll get this in step 6, so come back and update it then.
* **Redirect URLs**: add the same address, plus `http://localhost:8765` if you test locally.

### 4. Paste the e-mail templates
Go to **Authentication → Emails → Templates** (on older dashboards: **Email Templates**).

| Template | Subject | Body |
|---|---|---|
| **Confirm signup** | `Your Hostel Hub360 code: {{ .Token }}` | paste `supabase/email-templates/confirm-signup.html` |
| **Reset password** | `Reset your Hostel Hub360 password` | paste `supabase/email-templates/reset-password.html` |

* Each e-mail shows the **6-digit code** (`{{ .Token }}`) and a **button** as a fallback.
* The button opens your site with `?token_hash=…`, and the site confirms it automatically.

### 5. Put your keys in `site/config.js`
1. Open **Project Settings → API Keys**.
2. Copy the **Project URL** and the **Publishable key** (`sb_publishable_…`; older projects call it the `anon` `public` key).
3. Paste them into `site/config.js`:

```js
SUPABASE_URL: 'https://abcdefghijkl.supabase.co',
SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_xxxxxxxx',
```

> ⚠️ **Never** paste the **secret** / **service_role** key into the website. Anyone can read `config.js`.
> If you do it by mistake, the site refuses to start and shows a warning. Rotate that key in Supabase straight away.

### 6. Put it on Netlify
1. Go to <https://app.netlify.com/drop> and drag the **`site`** folder in.
2. Optional: **Site configuration → Change site name** (e.g. `hostelhub360`).
3. Copy the address (`https://….netlify.app`) back into Supabase **Site URL** and **Redirect URLs** (step 3).
4. To update the site later: **Deploys**, then drag the `site` folder in again.

`site/_headers` adds safe browser headers. The service worker (`sw.js`) makes the site installable and fast to reopen.

### 6b. Or put it on Vercel (and GitHub)

**Upload to GitHub**
1. On <https://github.com/new>, create a repository, e.g. `hostelhub360`. It can be private.
2. On the new repository's page, click **uploading an existing file**.
3. Unzip `hostelhub360.zip` on your computer. Open the unzipped folder and drag **everything inside it** into the page: `site`, `demo`, `supabase`, `tests`, `README.md`, `vercel.json` and `.gitignore`.
   * `.gitignore` is hidden on Mac and Windows. Show hidden files to include it, or skip it: it only matters for later changes.
4. Click **Commit changes**.

Or, from a terminal inside the unzipped folder:

```bash
git init && git add . && git commit -m "Hostel Hub360"
```

```bash
git branch -M main && git remote add origin https://github.com/YOUR-NAME/hostelhub360.git && git push -u origin main
```

**Deploy on Vercel**
1. On <https://vercel.com/new>, click **Import** next to your GitHub repository.
2. Leave every setting as it is. `vercel.json` already tells Vercel to publish the `site` folder with no build step, and adds the same safety headers as Netlify.
3. Click **Deploy**. You get an address like `https://hostelhub360.vercel.app`.
4. Put that address into Supabase **Site URL** and **Redirect URLs** (step 3) and into the Edge Function's `SITE_URL` secret (step 9).
5. Every change you push to GitHub now redeploys automatically.

To publish the **demo** on Vercel instead: in the project's **Settings → Build and Deployment**, set **Root Directory** to `demo` and leave **Output Directory** empty.

> Your `site/config.js` holds only the publishable key, which is safe in a public GitHub repository. Never commit the secret / service_role key, or the Resend API key.

### 7. Make yourself an admin
1. Sign up on your live site with your own NUST e-mail and enter the code.
2. In **SQL Editor**, run this one line, using your e-mail:

```sql
update public.profiles set is_admin = true, status = 'approved'
 where id = (select id from auth.users where email = 'your.name@seecs.edu.pk');
```

3. Sign out and sign in again. The **Team** link appears, opening `#team`.
4. Repeat for every team member.

### 8. Send e-mails from your own address with Resend (strongly recommended)
Supabase's built-in e-mail only sends a few messages per hour and is meant for testing. For real students:

1. Create an account at <https://resend.com>.
2. **Domains**: add your domain and the DNS records it shows, then wait until the domain shows as **Verified**.
3. **API Keys**: create a key (`re_…`).
4. In Supabase, go to **Authentication → Emails → SMTP Settings** and turn on **custom SMTP**:
   * Host `smtp.resend.com`, port `465`, username `resend`, password = your Resend API key.
   * Sender e-mail e.g. `hello@yourdomain.com`, sender name `Hostel Hub360`.
5. Under **Authentication → Rate Limits**, raise **e-mails sent per hour** (e.g. 100).

### 9. Notification e-mails (Edge Function + Resend)
These cover: account approved or rejected, listing approved or needs changes, new request received, request accepted, and saved-search matches.

**a. Deploy the function**
* **Dashboard:** go to **Edge Functions → Deploy a new function → Via editor**. Name it `notify` and paste `supabase/functions/notify/index.ts`.
  * Under the function's **Settings**, turn **off** "Verify JWT". The function checks its own secret header instead.
* **Or with the CLI:**

```bash
supabase functions deploy notify --no-verify-jwt
```

**b. Add the function's secrets**

Go to **Edge Functions → Secrets** and add:

| Name | Value |
|---|---|
| `RESEND_API_KEY` | your `re_…` key |
| `FROM_EMAIL` | `Hostel Hub360 <hello@yourdomain.com>` |
| `SITE_URL` | `https://hostelhub360.netlify.app` |
| `WEBHOOK_SECRET` | a long random string you make up |

`SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are provided to the function automatically. They stay on Supabase's servers and are **never** in the website.

**c. Connect the function to new notifications**

Go to **Database → Webhooks → Create a new hook** and fill it in:
* Table `public.notifications`, event **Insert**.
* Type **Supabase Edge Function**, function `notify`, method `POST`.
* HTTP header: `x-webhook-secret` = the same `WEBHOOK_SECRET`.

Students can switch these e-mails off in **My account → Profile**.

### 10. Check it works
* Sign up with a NUST e-mail and enter the code. You get the **Verified NUST Student** badge.
* Try signing up with a Gmail address. It is refused, both on the page **and** by the database.
* List an item. It waits for approval. Approve it in `#team` → **Listings**, and it goes live.
* From a second account, send a request. Accept it. Both students can now see the phone number and chat. Mark the deal complete, then rate the seller.

---

## Running the team panel

| Tab | What you can do |
|---|---|
| **Overview** | Waiting students, listings, inspections and requests; sign-ups per week, items sold or donated, top categories. |
| **Students** | Waiting / approved / rejected / suspended / code not entered / all. Shows e-mail and registration number (team only). Approve, reject (with a reason the student sees) or suspend (hides their live listings). Bulk approve. Change school. Export CSV. Plus the **Approve students manually** switch. |
| **Listings** | Approve, ask for changes (with a note), reject or remove. Bulk approve. Export CSV. |
| **Inspections** | Score items: Functional 30%, Structure 25%, Cleanliness 25%, Aesthetics 10%, Completeness 10% (each 0–10), with a "sterilised" tick and notes. This gives the **Verified & Rated** badge. |
| **Requests** | See every request and cancel any. Export CSV. |
| **Reports** | Reports of listings or users: resolve them, remove the listing or suspend the user. |
| **Wanted** | Remove wanted posts. |
| **Email domains** | Add or remove allowed domains and their school. |
| **Activity log** | Who approved, rejected or removed what, and when. Export CSV. |
| **Settings** | Manual approval, semester-end **Moving out** banner and its message. |

**Approve students manually.** When this is **off** (the default), students are approved as soon as they enter their e-mail code. When it is **on**, they stay *waiting* until the team approves them. While waiting, they can browse and save items, but cannot list items or send requests. The database enforces this.

---

## How the rules are enforced

Everything below is checked **inside the database**, so it holds even if someone bypasses the website.

* **Who can join.**
  * Only addresses ending in `nust.edu.pk` (any school subdomain) or `@seecs.edu.pk` can sign up. A trigger on `auth.users` refuses everything else, including look-alikes such as `nust.edu.pk.evil.com`.
  * Students cannot later change their e-mail to a non-NUST address.
* **Badge and school.** School and approval status cannot be changed by the student. Only the team can change them.
* **Private details.**
  * E-mail, registration number, phone and hostel live in a separate `private_profiles` table, which only the student themselves and the team can read.
  * Phone and hostel are released by `get_contact()`. It works only for the two students in an **accepted** request.
* **Listings.**
  * New and edited listings always go back to **waiting**.
  * Students cannot set their own status, score, "verified" flag or expiry date.
  * Listings hide automatically after **60 days** unless renewed.
* **Requests.**
  * Only approved students can send them. You can't request your own item, and you can't request from someone who blocked you.
  * Only one open request per item per buyer.
  * Accepting a request marks the item **Reserved**. Completing a deal closes the listing and declines the other requests on it.
* **Ratings.** Only the buyer of a completed deal can rate, and only once.
* **Messages.** Only possible between the two students of an accepted request.
* **Photos.** Up to 4 per listing, shrunk in the browser before upload. Students can only upload into their own folder, and only once approved.
* **Team actions.** Admin functions check `is_admin` and write to the activity log.
* **Delete my account.** Removes the student's photos, listings, requests, messages and login.

`tests/sql/10_security_tests.sql` checks all of these against a real PostgreSQL. `tests/e2e/flows.js` clicks through every flow in a browser, at both phone and desktop size.

---

## Changing things

* **Texts and translations:** `site/js/i18n.js` (English and Urdu).
* **Categories, areas, pickup points, hostels, help desks:** `site/js/util.js`.
* **Colours and fonts:** the variables at the top of `site/css/app.css`.
* **Allowed e-mail domains:** in the team panel (**Email domains** tab), no code needed.
* After changing files, bump `VERSION` in `site/sw.js` so phones pick up the new version.

## Running the tests (optional, for developers)

These commands use the demo build, which needs no Supabase.

```bash
cd demo && python3 -m http.server 8765
```

```bash
node tests/e2e/flows.js http://localhost:8765/
```

```bash
node tests/e2e/flows.js http://localhost:8765/ phone
```

The database security tests need a local PostgreSQL 15 or newer:

```bash
bash tests/sql/run.sh
```

## Troubleshooting

| Problem | Fix |
|---|---|
| "Only NUST e-mails…" when signing up with a real NUST address | Add the domain in the team panel (**Email domains**), or check its spelling. |
| No code e-mail arrives | Check spam. Set up Resend SMTP (step 8). Check **Authentication → Logs**. |
| Code is 8 digits | Set **Email OTP length** to 6 (step 3). |
| The link in the e-mail opens the wrong site | Fix **Site URL** and **Redirect URLs** (step 3). |
| Team link doesn't show | Run the admin SQL line (step 7), then sign out and in again. |
| Notification e-mails don't arrive | Check the webhook header matches `WEBHOOK_SECRET`, "Verify JWT" is off, and look at **Edge Functions → notify → Logs**. |
| Site shows "Stop: secret key in config.js" | You pasted the secret key. Use the publishable key, and rotate the secret key. |

---

Hostel Hub360 is a student project, not an official NUST service. Payments happen in person between students.
