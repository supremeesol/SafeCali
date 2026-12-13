/* Email via Resend (https://resend.com). Plain fetch, no SDK, so it runs on Vercel and Cloudflare Workers.
   The leading underscore keeps Vercel from treating this file as an API route.
   Env: RESEND_API_KEY (required to send), MAIL_FROM (e.g. "SafeCali <hello@yourdomain.com>"), APP_URL (e.g. https://safecali.app). */

const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const FONT = "'Helvetica Neue',Helvetica,Arial,sans-serif";
const C = { ink: '#0b0b0a', paper: '#f4f1ea', card: '#ffffff', text: '#1d1b16', mute: '#6b675b', line: '#e7e2d6', orange: '#ff6a1a', deep: '#d9540a', soft: '#fff1e8' };

async function sendMail({ to, subject, html, text }) {
  const key = process.env.RESEND_API_KEY;
  if (!key) { console.warn('[mail] RESEND_API_KEY is not set, so this email was not sent:', subject); return { skipped: true }; }
  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: process.env.MAIL_FROM || 'SafeCali <onboarding@resend.dev>', to: [to], subject, html, text })
  });
  if (!r.ok) throw new Error(`Resend ${r.status}: ${await r.text().catch(() => '')}`);
  return r.json();
}

/* Shared layout: table based with inline styles, because that is what Gmail, Outlook and phone mail apps render reliably. */
function layout({ preheader, kicker, title, body, footnote }) {
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light"><meta name="supported-color-schemes" content="light">
<title>${esc(title)}</title>
<style>
  @media (max-width:620px){ .px{padding-left:22px!important;padding-right:22px!important} .h1{font-size:28px!important;line-height:34px!important} .stack{display:block!important;width:100%!important} }
  a{color:${C.deep}}
</style></head>
<body style="margin:0;padding:0;background:${C.paper};">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:${C.paper};font-size:1px;line-height:1px;">${esc(preheader)}&#8199;&zwnj;&#8199;&zwnj;&#8199;&zwnj;&#8199;&zwnj;&#8199;&zwnj;</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${C.paper};"><tr><td align="center" style="padding:32px 14px;">
  <table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px;">
    <tr><td style="background:${C.ink};border-radius:20px 20px 0 0;padding:26px 36px;" class="px">
      <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
        <td style="vertical-align:middle;padding-right:12px;"><table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td width="30" height="30" align="center" valign="middle" style="width:30px;height:30px;border:3px solid ${C.orange};border-radius:50%;"><table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td width="10" height="10" style="width:10px;height:10px;background:${C.orange};border-radius:50%;font-size:0;line-height:0;">&nbsp;</td></tr></table></td></tr></table></td>
        <td style="vertical-align:middle;font-family:${FONT};font-size:24px;font-weight:800;letter-spacing:-0.5px;color:#ffffff;">Safe<span style="color:${C.orange};">Cali</span></td>
      </tr></table>
    </td></tr>
    <tr><td style="background:${C.orange};height:5px;font-size:0;line-height:0;">&nbsp;</td></tr>
    <tr><td style="background:${C.card};padding:40px 36px 34px;" class="px">
      <p style="margin:0 0 10px;font-family:${FONT};font-size:12px;font-weight:700;letter-spacing:1.6px;text-transform:uppercase;color:${C.deep};">${esc(kicker)}</p>
      <h1 class="h1" style="margin:0 0 18px;font-family:${FONT};font-size:34px;line-height:40px;font-weight:800;letter-spacing:-0.8px;color:${C.text};">${title}</h1>
      ${body}
    </td></tr>
    <tr><td style="background:${C.card};padding:0 36px;" class="px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td style="border-top:1px solid ${C.line};font-size:0;line-height:0;">&nbsp;</td></tr></table></td></tr>
    <tr><td style="background:${C.card};padding:22px 36px 32px;border-radius:0 0 20px 20px;" class="px">
      <p style="margin:0;font-family:${FONT};font-size:13px;line-height:20px;color:${C.mute};">${footnote || ''}</p>
      <p style="margin:12px 0 0;font-family:${FONT};font-size:13px;line-height:20px;color:${C.mute};"><strong style="color:${C.text};">SafeCali does not replace emergency services.</strong> In an emergency, call <a href="tel:112" style="color:${C.deep};font-weight:700;text-decoration:none;">112</a>.</p>
    </td></tr>
    <tr><td align="center" style="padding:22px 10px 4px;font-family:${FONT};font-size:12px;line-height:18px;color:#8a8576;">Made in Calabar, Nigeria<br>You are getting this email because of activity on your SafeCali account.</td></tr>
  </table>
</td></tr></table>
</body></html>`;
}

const p = t => `<p style="margin:0 0 16px;font-family:${FONT};font-size:16px;line-height:26px;color:#3a372f;">${t}</p>`;
const button = (href, label) => `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:26px 0 8px;"><tr><td align="center" bgcolor="${C.orange}" style="border-radius:999px;background:${C.orange};"><a href="${esc(href)}" target="_blank" style="display:inline-block;padding:16px 34px;font-family:${FONT};font-size:16px;font-weight:700;color:#160e09;text-decoration:none;border-radius:999px;">${esc(label)}</a></td></tr></table>`;
const step = (n, head, txt) => `<tr><td width="44" valign="top" style="padding:0 0 18px;"><table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td width="34" height="34" align="center" valign="middle" style="width:34px;height:34px;background:${C.soft};border-radius:10px;font-family:${FONT};font-size:15px;font-weight:800;color:${C.deep};">${n}</td></tr></table></td><td valign="top" style="padding:0 0 18px;font-family:${FONT};"><div style="font-size:16px;font-weight:700;line-height:22px;color:${C.text};">${head}</div><div style="font-size:14px;line-height:21px;color:${C.mute};padding-top:2px;">${txt}</div></td></tr>`;


function welcomeEmail({ username, url }) {
  const body = `
    ${p(`Hi <strong>@${esc(username)}</strong>, your account is ready. SafeCali helps people in Calabar warn each other early about floods, landslides, fires and other emergencies, and know what to do next.`)}
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:22px 0 4px;">
      ${step(1, 'Raise a signal', 'Slide to send a flood, landslide, fire or other alert. People within 15 km see it.')}
      ${step(2, 'Confirm what is real', 'Neighbours tap &ldquo;I can confirm&rdquo; so alerts you see are backed by people nearby.')}
      ${step(3, 'Know what to do', 'Every alert comes with clear first-minute steps and one tap to call 112.')}
    </table>
    ${button(url, 'Open SafeCali')}
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:22px;"><tr><td style="background:${C.soft};border-radius:14px;padding:16px 18px;font-family:${FONT};font-size:14px;line-height:22px;color:#4a4638;"><strong style="color:${C.text};">Your privacy first.</strong> Location sharing is off until you switch it on, and only friends you accept can see it. Add a friend in Messages so you can tell them &ldquo;I&rsquo;m safe&rdquo; when something happens nearby.</td></tr></table>`;
  return {
    subject: `Welcome to SafeCali, @${username}`,
    html: layout({ preheader: 'Your account is ready. Here is how SafeCali keeps Calabar informed.', kicker: 'Welcome', title: `You&rsquo;re in, ${esc(username)}.`, body, footnote: `Signed up as <strong>@${esc(username)}</strong>. If this was not you, you can ignore this email, or reset the password from the log in page.` }),
    text: `Welcome to SafeCali, @${username}!\n\nYour account is ready. SafeCali helps people in Calabar warn each other about floods, landslides, fires and other emergencies.\n\n1. Raise a signal: slide to send. People within 15 km see it.\n2. Confirm what is real: neighbours confirm alerts.\n3. Know what to do: every alert has first-minute steps and a one-tap call to 112.\n\nOpen SafeCali: ${url}\n\nLocation sharing is off until you switch it on.\nSafeCali does not replace emergency services. In an emergency, call 112.`
  };
}

function resetEmail({ username, url, minutes = 60 }) {
  const body = `
    ${p(`Hi <strong>@${esc(username)}</strong>, we got a request to reset your SafeCali password. Tap the button to choose a new one.`)}
    ${button(url, 'Reset my password')}
    ${p(`<span style="font-size:14px;color:${C.mute};">This link works once and expires in ${minutes} minutes.</span>`)}
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:6px;"><tr><td style="background:#faf8f3;border:1px solid ${C.line};border-radius:14px;padding:14px 16px;font-family:${FONT};font-size:13px;line-height:20px;color:${C.mute};">Button not working? Copy this link into your browser:<br><a href="${esc(url)}" style="color:${C.deep};word-break:break-all;">${esc(url)}</a></td></tr></table>`;
  return {
    subject: 'Reset your SafeCali password',
    html: layout({ preheader: `Use this link within ${minutes} minutes to choose a new password.`, kicker: 'Password reset', title: 'Reset your password', body, footnote: '<strong style="color:' + C.text + ';">Did not ask for this?</strong> Ignore this email. Your password stays the same and nobody can use this link without access to your inbox.' }),
    text: `Hi @${username},\n\nWe got a request to reset your SafeCali password. Open this link to choose a new one (works once, expires in ${minutes} minutes):\n\n${url}\n\nIf you did not ask for this, ignore this email. Your password stays the same.\n\nSafeCali does not replace emergency services. In an emergency, call 112.`
  };
}

function changedEmail({ username, url }) {
  const body = `
    ${p(`Hi <strong>@${esc(username)}</strong>, the password for your SafeCali account was just changed.`)}
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:6px 0 4px;"><tr><td style="background:${C.soft};border-radius:14px;padding:16px 18px;font-family:${FONT};font-size:14px;line-height:22px;color:#4a4638;"><strong style="color:${C.text};">Was this you?</strong> Then nothing else to do. If it was not you, reset your password again right away from the log in page and make sure your email account is secure.</td></tr></table>
    ${button(url, 'Open SafeCali')}`;
  return {
    subject: 'Your SafeCali password was changed',
    html: layout({ preheader: 'Your password was changed. If this was not you, reset it again now.', kicker: 'Security notice', title: 'Password changed', body, footnote: `Account: <strong>@${esc(username)}</strong>.` }),
    text: `Hi @${username},\n\nThe password for your SafeCali account was just changed. If this was not you, reset it again from the log in page: ${url}\n\nSafeCali does not replace emergency services. In an emergency, call 112.`
  };
}

module.exports = { sendMail, welcomeEmail, resetEmail, changedEmail };
