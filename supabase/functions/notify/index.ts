// Hostel Hub360 — "notify" Edge Function
// Sends an e-mail (through Resend) for each new row in public.notifications that has send_email = true.
// It is called by a Database Webhook on INSERT into public.notifications (see README, step 7).
//
// Secrets to set (Supabase → Edge Functions → Secrets):
//   RESEND_API_KEY   your Resend API key (re_...)
//   FROM_EMAIL       e.g. "Hostel Hub360 <hello@yourdomain.com>"  (domain must be verified in Resend)
//   SITE_URL         e.g. https://hostelhub360.netlify.app
//   WEBHOOK_SECRET   any long random string; the webhook sends it in the x-webhook-secret header
// SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided automatically. They stay on the server:
// the service-role key is never in the website.

import { createClient } from 'jsr:@supabase/supabase-js@2';

const env = (k: string) => Deno.env.get(k) ?? '';
const admin = createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'), { auth: { persistSession: false } });

const KINDS: Record<string, string> = {
  account_approved: 'Your account is approved',
  account_rejected: 'About your Hostel Hub360 account',
  listing_approved: 'Your listing is live',
  listing_changes: 'Your listing needs a change',
  listing_rejected: 'About your listing',
  request_new: 'New request on your item',
  request_accepted: 'Your request was accepted',
  saved_search: 'New item matching your saved search',
  wanted_reply: 'Someone replied to your wanted post',
};

const esc = (s: string) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

function emailHtml(title: string, body: string, url: string) {
  return `<!doctype html><html><body style="margin:0;background:#F4F1DE;font-family:Arial,Helvetica,sans-serif;color:#0D1B2A">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 16px">
  <table role="presentation" width="100%" style="max-width:520px;background:#fff;border:1px solid #DAD2BA;border-radius:10px" cellpadding="0" cellspacing="0">
  <tr><td style="padding:22px 28px;border-bottom:1px solid #DAD2BA;font-weight:900;letter-spacing:.04em;text-transform:uppercase">Hostel Hub360</td></tr>
  <tr><td style="padding:28px">
    <h1 style="margin:0 0 12px;font-size:22px;line-height:1.2">${esc(title)}</h1>
    <p style="margin:0 0 24px;font-size:15px;line-height:1.55;color:#1B263B">${esc(body)}</p>
    <a href="${esc(url)}" style="display:inline-block;background:#0D1B2A;color:#F4F1DE;text-decoration:none;font-weight:700;padding:12px 20px;border-radius:4px">Open Hostel Hub360</a>
  </td></tr>
  <tr><td style="padding:18px 28px;border-top:1px solid #DAD2BA;font-size:12px;color:#415A77">You get these e-mails because you have a Hostel Hub360 account. Turn them off in My account → Profile.</td></tr>
  </table></td></tr></table></body></html>`;
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('Method not allowed', { status: 405 });
  if (!env('WEBHOOK_SECRET') || req.headers.get('x-webhook-secret') !== env('WEBHOOK_SECRET')) {
    return new Response('Unauthorized', { status: 401 });
  }
  const payload = await req.json().catch(() => null);
  const n = payload?.record;
  if (!n || payload.table !== 'notifications' || payload.type !== 'INSERT') return Response.json({ skipped: 'not a notification insert' });
  if (!n.send_email || n.emailed_at) return Response.json({ skipped: 'no e-mail wanted' });

  // the student may have switched e-mails off
  const { data: pp } = await admin.from('private_profiles').select('email, email_notifications').eq('id', n.user_id).maybeSingle();
  if (!pp || pp.email_notifications === false) return Response.json({ skipped: 'e-mails off' });
  let to = pp.email as string | null;
  if (!to) {
    const { data } = await admin.auth.admin.getUserById(n.user_id);
    to = data?.user?.email ?? null;
  }
  if (!to) return Response.json({ skipped: 'no address' });

  const site = env('SITE_URL').replace(/\/$/, '');
  const url = site + '/' + (n.link && String(n.link).startsWith('#') ? n.link : '#account/alerts');
  const subject = n.title || KINDS[n.kind] || 'Hostel Hub360';

  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${env('RESEND_API_KEY')}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: env('FROM_EMAIL'), to: [to], subject,
      html: emailHtml(subject, n.body || '', url),
      text: `${subject}\n\n${n.body || ''}\n\n${url}`,
    }),
  });
  if (!res.ok) {
    const err = await res.text();
    console.error('Resend error', res.status, err);
    return new Response('Resend error: ' + err, { status: 502 });
  }
  await admin.from('notifications').update({ emailed_at: new Date().toISOString() }).eq('id', n.id);
  return Response.json({ sent: true });
});
