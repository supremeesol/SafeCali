/* Log in / Join overlay: an ink art panel on the left, a paper form on the right. Opens over the landing page. */
import { el } from '../lib/dom.js';
import { svg, brandHtml } from '../lib/icons.js';

const COPY = {
  login: { n: '01', title: 'Log in.', sub: 'Pick up where you left off.', cta: 'Log in' },
  register: { n: '02', title: 'Join SafeCali.', sub: 'Create an account in a few seconds.', cta: 'Create account' }
};

/** `submit(mode, username, password, email)` must resolve on success and throw an Error with a readable message on failure. */
export function createAuth({ submit }) {
  let mode = 'login', opener = null;

  const num = el('span', { class: 'k' });
  const title = el('h2', { id: 'auth-title' });
  const sub = el('p', { class: 'auth-sub' });
  const x = el('button', { class: 'x', type: 'button', 'aria-label': 'Close', onclick: () => close() });
  x.innerHTML = svg('close', 22);

  const tabs = Object.keys(COPY).map(m => el('button', { class: 'seg', type: 'button', role: 'tab', 'data-mode': m, onclick: () => setMode(m) }, m === 'login' ? 'Log in' : 'Join'));
  const segs = el('div', { class: 'segs', role: 'tablist', 'aria-label': 'Log in or join' }, ...tabs);

  const u = el('input', { id: 'auth-user', placeholder: 'e.g. favour_ek', autocomplete: 'username', autocapitalize: 'none', spellcheck: 'false', maxlength: 20, required: true });
  const em = el('input', { id: 'auth-email', type: 'email', placeholder: 'you@example.com', autocomplete: 'email', autocapitalize: 'none', spellcheck: 'false', maxlength: 254 });
  const p = el('input', { id: 'auth-pass', type: 'password', placeholder: '\u2022\u2022\u2022\u2022\u2022\u2022\u2022\u2022', autocomplete: 'current-password', maxlength: 100, required: true });
  const eye = el('button', { class: 'reveal', type: 'button', 'aria-label': 'Show password', onclick: () => {
    const show = p.type === 'password';
    p.type = show ? 'text' : 'password';
    eye.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
    eye.innerHTML = svg(show ? 'eyeoff' : 'eye', 20);
  } });
  eye.innerHTML = svg('eye', 20);

  const userLabel = el('label', { for: 'auth-user', class: 'k' }, 'Username');
  const err = el('p', { class: 'ferr', role: 'alert', hidden: true });
  const hint = el('p', { class: 'fnote only-reg' }, 'Username: 3 to 20 letters, numbers or underscores. Password: at least 6 characters. Your email is only used for your account.');
  const go = el('button', { class: 'btn ink block', type: 'submit' });

  const form = el('form', { class: 'auth-form', novalidate: true, onsubmit: async e => {
    e.preventDefault(); err.hidden = true;
    if (!u.value.trim() || !p.value) { err.textContent = mode === 'login' ? 'Enter your username or email and your password.' : 'Enter a username and password.'; err.hidden = false; return; }
    if (mode === 'register' && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(em.value.trim())) { err.textContent = 'Enter a valid email address.'; err.hidden = false; return; }
    go.disabled = true;
    try { await submit(mode, u.value, p.value, em.value.trim()); }
    catch (ex) { err.textContent = ex.message; err.hidden = false; go.disabled = false; }
  } },
    el('div', { class: 'field' }, userLabel, u),
    el('div', { class: 'field only-reg' }, el('label', { for: 'auth-email', class: 'k' }, 'Email'), em),
    el('div', { class: 'field' }, el('label', { for: 'auth-pass', class: 'k' }, 'Password'), el('div', { class: 'ctl' }, p, eye)),
    err, hint, go);

  const extra = el('small', { class: 'auth-extra only-reg' }, 'Location sharing starts off. You decide who sees you, and when.');

  const card = el('div', { class: 'auth-card is-login' }, el('div', { class: 'auth-top' }, num, x), title, sub, segs, form, extra);

  const art = el('div', { class: 'auth-art', 'aria-hidden': 'true' });
  art.innerHTML = `<span class="brand">${brandHtml(30)}</span><i class="ar a1"></i><i class="ar a2"></i><i class="ar a3"></i><p>Someone nearby<br>is <em>listening.</em></p><small class="k">Does not replace emergency services. Call 112.</small>`;

  const node = el('div', { class: 'auth-screen', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'auth-title', hidden: true,
    onkeydown: e => { if (e.key === 'Escape') close(); } },
    art, el('div', { class: 'auth-pane' }, card));

  function setMode(m) {
    mode = m;
    const c = COPY[m];
    num.textContent = `Access / ${c.n}`; title.textContent = c.title; sub.textContent = c.sub; go.textContent = c.cta;
    card.className = 'auth-card ' + (m === 'login' ? 'is-login' : 'is-reg');
    tabs.forEach(t => { const on = t.dataset.mode === m; t.classList.toggle('on', on); t.setAttribute('aria-selected', on); });
    p.autocomplete = m === 'login' ? 'current-password' : 'new-password';
    userLabel.textContent = m === 'login' ? 'Username or email' : 'Username';
    u.maxLength = m === 'login' ? 254 : 20;
    err.hidden = true;
  }
  function open(m = 'login') {
    setMode(m); p.value = ''; em.value = ''; go.disabled = false;
    opener = document.activeElement; node.hidden = false; document.body.style.overflow = 'hidden';
    setTimeout(() => u.focus({ preventScroll: true }), 80);
  }
  function close() {
    node.hidden = true; document.body.style.overflow = '';
    if (opener && opener.focus) opener.focus();
  }
  setMode('login');
  return { node, open, close };
}
