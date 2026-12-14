/* Log in / Join overlay: an ink art panel on the left, a paper form on the right. Opens over the landing page. */
import { el } from '../lib/dom.js';
import { svg, brandHtml } from '../lib/icons.js';

const COPY = {
  login: { n: '01', title: 'Log in.', sub: 'Pick up where you left off.', cta: 'Log in' },
  register: { n: '02', title: 'Join SafeCali.', sub: 'Create an account in a few seconds. A valid email is required.', cta: 'Create account' },
  forgot: { n: '03', title: 'Reset it.', sub: 'Enter the email on your account and we will send you a reset link.', cta: 'Send reset link' },
  reset: { n: '04', title: 'New password.', sub: 'Choose a new password for your account.', cta: 'Save and log in' }
};

/** `submit(mode, username, password, email)`, `forgot(email)` and `reset(token, password)` must resolve on success and throw an Error with a readable message on failure. */
export function createAuth({ submit, forgot, reset, resetToken }) {
  let mode = 'login', opener = null;

  const num = el('span', { class: 'k' });
  const title = el('h2', { id: 'auth-title' });
  const sub = el('p', { class: 'auth-sub' });
  const x = el('button', { class: 'x', type: 'button', 'aria-label': 'Close', onclick: () => close() });
  x.innerHTML = svg('close', 22);

  const tabs = ['login', 'register'].map(m => el('button', { class: 'seg', type: 'button', role: 'tab', 'data-mode': m, onclick: () => setMode(m) }, m === 'login' ? 'Log in' : 'Join'));
  const segs = el('div', { class: 'segs', role: 'tablist', 'aria-label': 'Log in or join' }, ...tabs);

  const u = el('input', { id: 'auth-user', placeholder: 'e.g. favour_ek', autocomplete: 'username', autocapitalize: 'none', spellcheck: 'false', maxlength: 20, required: true });
  const em = el('input', { id: 'auth-email', type: 'email', placeholder: 'you@example.com', autocomplete: 'email', autocapitalize: 'none', spellcheck: 'false', maxlength: 254, required: true });
  const p = el('input', { id: 'auth-pass', type: 'password', placeholder: '\u2022\u2022\u2022\u2022\u2022\u2022\u2022\u2022', autocomplete: 'current-password', maxlength: 100, required: true });
  const eye = el('button', { class: 'reveal', type: 'button', 'aria-label': 'Show password', onclick: () => {
    const show = p.type === 'password';
    p.type = show ? 'text' : 'password';
    eye.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
    eye.innerHTML = svg(show ? 'eyeoff' : 'eye', 20);
  } });
  eye.innerHTML = svg('eye', 20);
  const hidePass = () => { p.type = 'password'; eye.setAttribute('aria-label', 'Show password'); eye.innerHTML = svg('eye', 20); };

  const userLabel = el('label', { for: 'auth-user', class: 'k' }, 'Username');
  const err = el('p', { class: 'ferr', role: 'alert', hidden: true });
  const hint = el('p', { class: 'fnote only-reg' }, 'Username: 3 to 20 letters, numbers or underscores. Password: at least 6 characters. We email you a welcome message, and use your email only for your account and password resets.');
  const go = el('button', { class: 'btn ink block', type: 'submit' });

  const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  const fUser = el('div', { class: 'field' }, userLabel, u);
  const emLabel = el('label', { for: 'auth-email', class: 'k' }, 'Email (required)');
  const fEmail = el('div', { class: 'field' }, emLabel, em);
  const passLabel = el('label', { for: 'auth-pass', class: 'k' }, 'Password');
  const fPass = el('div', { class: 'field' }, passLabel, el('div', { class: 'ctl' }, p, eye));
  const forgotLink = el('button', { class: 'link auth-forgot', type: 'button', onclick: () => setMode('forgot') }, 'Forgot password?');
  const backLink = el('button', { class: 'link auth-forgot', type: 'button', onclick: () => setMode('login') }, 'Back to log in');
  const form = el('form', { class: 'auth-form', novalidate: true, onsubmit: async e => {
    e.preventDefault(); err.hidden = true;
    if (mode === 'forgot') {
      if (!EMAIL.test(em.value.trim())) { err.textContent = 'Enter a valid email address.'; err.hidden = false; return; }
      go.disabled = true;
      try { await forgot(em.value.trim()); sent(em.value.trim()); }
      catch (ex) { err.textContent = ex.message; err.hidden = false; go.disabled = false; }
      return;
    }
    if (mode === 'reset') {
      if (p.value.length < 6) { err.textContent = 'Password must be at least 6 characters.'; err.hidden = false; return; }
      go.disabled = true;
      try { await reset(resetToken, p.value); }
      catch (ex) { err.textContent = ex.message; err.hidden = false; go.disabled = false; }
      return;
    }
    if (!u.value.trim() || !p.value) { err.textContent = mode === 'login' ? 'Enter your username or email and your password.' : 'Enter a username and password.'; err.hidden = false; return; }
    if (mode === 'register' && !EMAIL.test(em.value.trim())) { err.textContent = 'Enter a valid email address.'; err.hidden = false; return; }
    go.disabled = true;
    try { await submit(mode, u.value, p.value, em.value.trim()); }
    catch (ex) { err.textContent = ex.message; err.hidden = false; go.disabled = false; }
  } },
    fUser, fEmail, fPass,
    forgotLink, err, hint, go, backLink);

  const extra = el('small', { class: 'auth-extra only-reg' }, 'Location sharing starts off. You decide who sees you, and when.');

  const done = el('div', { class: 'auth-done', hidden: true });
  const card = el('div', { class: 'auth-card is-login' }, el('div', { class: 'auth-top' }, num, x), title, sub, segs, form, done, extra);

  const art = el('div', { class: 'auth-art', 'aria-hidden': 'true' });
  art.innerHTML = `<span class="brand">${brandHtml(30)}</span><i class="ar a1"></i><i class="ar a2"></i><i class="ar a3"></i><p>Someone nearby<br>is <em>listening.</em></p><small class="k">Does not replace emergency services. Call 112.</small>`;

  const node = el('div', { class: 'auth-screen', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'auth-title', hidden: true,
    onkeydown: e => { if (e.key === 'Escape') close(); } },
    art, el('div', { class: 'auth-pane' }, card));

  function setMode(m) {
    mode = m;
    const c = COPY[m];
    num.textContent = `Access / ${c.n}`; title.textContent = c.title; sub.textContent = c.sub; go.textContent = c.cta;
    card.className = 'auth-card ' + (m === 'register' ? 'is-reg' : 'is-login');
    tabs.forEach(t => { const on = t.dataset.mode === m; t.classList.toggle('on', on); t.setAttribute('aria-selected', on); });
    p.autocomplete = m === 'login' ? 'current-password' : 'new-password';
    userLabel.textContent = m === 'login' ? 'Username or email' : 'Username';
    u.maxLength = m === 'login' ? 254 : 20;
    err.hidden = true; done.hidden = true; form.hidden = false; go.disabled = false; hidePass();
    // which fields each screen needs
    fUser.hidden = m === 'forgot' || m === 'reset';
    fEmail.hidden = m === 'login' || m === 'reset';
    fPass.hidden = m === 'forgot';
    passLabel.textContent = m === 'reset' ? 'New password' : 'Password';
    if (m === 'reset') p.autocomplete = 'new-password';
    segs.hidden = m === 'forgot' || m === 'reset';
    forgotLink.hidden = m !== 'login';
    backLink.hidden = m !== 'forgot' && m !== 'reset';
    u.required = !fUser.hidden; em.required = !fEmail.hidden; p.required = !fPass.hidden;
  }
  /* after "Send reset link": a confirmation that does not reveal whether the email has an account */
  function sent(addr) {
    form.hidden = true; done.hidden = false;
    done.replaceChildren(el('p', { class: 'fnote' }, `If an account uses ${addr}, a reset link is on its way. It works once and expires in 1 hour. Check your spam folder if you do not see it.`), backLink2());
  }
  const backLink2 = () => el('button', { class: 'link auth-forgot', type: 'button', onclick: () => setMode('login') }, 'Back to log in');
  function open(m = 'login') {
    setMode(m); if (m === 'reset') setTimeout(() => p.focus({ preventScroll: true }), 80); p.value = ''; em.value = ''; go.disabled = false;
    opener = document.activeElement; node.hidden = false; document.body.style.overflow = 'hidden';
    setTimeout(() => (m === 'reset' ? p : m === 'forgot' ? em : u).focus({ preventScroll: true }), 80);
  }
  function close() {
    node.hidden = true; document.body.style.overflow = '';
    if (opener && opener.focus) opener.focus();
  }
  setMode('login');
  return { node, open, close };
}
