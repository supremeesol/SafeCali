import { el, $, html, ago, toast } from './lib/dom.js';
import { svg, brandHtml } from './lib/icons.js';
import { reveal, marquee } from './lib/fx.js';
import { dockHtml, dockNode } from './lib/dock.js';
import { toJpeg, alertPhotos, viewPhoto } from './lib/photos.js';
import { slideButton } from './lib/slide.js';
import { locationPopup } from './lib/popup.js';
import { avatarEl, squareJpeg } from './lib/avatar.js';
import { geocode } from './lib/geo.js';
import { emergencyNumbers, EMERGENCY_NUMBERS } from './lib/emergency.js';
import { KINDS, STATUS, RADIUS_KM, CONFIRM_AT, kindName, kindIcon, headline, reported, isLive, sourceLine, pinLine, shareUrl } from './lib/alerts.js';
import { guideNode } from './lib/guidance.js';
import { rainRisk } from './lib/rain.js';
import { voiceNote, stopVoice, clock } from './lib/voice.js';

/* ===== auth ===== */
/* Log in / Join overlay: an ink art panel on the left, a paper form on the right. Opens over the landing page. */

const COPY = {
  login: { title: 'Log in.', cta: 'Log in' },
  register: { title: 'Join SafeCali.', cta: 'Create account' },
  forgot: { title: 'Reset it.', sub: 'Enter your email to get a reset link.', cta: 'Send reset link' },
  reset: { title: 'New password.', cta: 'Save and log in' }
};

/** `submit(mode, username, password, email)`, `forgot(email)` and `reset(token, password)` must resolve on success and throw an Error with a readable message on failure. */
export function createAuth({ submit, forgot, reset, resetToken }) {
  let mode = 'login', opener = null;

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
  const go = el('button', { class: 'btn ink block', type: 'submit' });

  const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  const fUser = el('div', { class: 'field' }, userLabel, u);
  const emLabel = el('label', { for: 'auth-email', class: 'k' }, 'Email');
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
    forgotLink, err, go, backLink);


  const done = el('div', { class: 'auth-done', hidden: true });
  const card = el('div', { class: 'auth-card is-login' }, x, title, sub, segs, form, done);

  const art = el('div', { class: 'auth-art', 'aria-hidden': 'true' });
  art.innerHTML = `<span class="brand">${brandHtml(30)}</span><i class="ar a1"></i><i class="ar a2"></i><i class="ar a3"></i><p>Someone nearby<br>is <em>listening.</em></p><small class="k">Does not replace emergency services. Call 112.</small>`;

  const node = el('div', { class: 'auth-screen', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'auth-title', hidden: true,
    onkeydown: e => { if (e.key === 'Escape') close(); } },
    art, el('div', { class: 'auth-pane' }, card));

  function setMode(m) {
    mode = m;
    const c = COPY[m];
    title.textContent = c.title; sub.textContent = c.sub || ''; sub.hidden = !c.sub; go.textContent = c.cta;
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

/* ===== landing ===== */
/* Landing page. A rounded hero card with a playable beacon, a signal-type ticker, how it works, what's inside, and the join call. */

const TICKER_KINDS = [['Flood', 'k_flood'], ['Landslide', 'k_landslide'], ['Fire', 'k_fire'], ['Accident', 'k_accident'], ['Medical', 'k_medical'], ['Robbery', 'k_robbery'], ['Other', 'k_emergency']];
const QUICK = [
  ['01', 'Raise a signal'],
  ['02', 'Live city map'],
  ['03', 'Your circle'],
  ['04', 'Call 112']
];
const STEPS = [
  ['01', 'Raise it', 'Pick what is happening, add a line and up to three photos if you can, then slide to send. No confirm dialog to fumble.', 'Slide to send'],
  ['02', 'People nearby confirm it', 'Residents within 15 km see your alert on the live map, with the time, how many people confirmed it, and clear steps to take. It stays up for 6 hours, or until it is marked resolved.', 'Live map'],
  ['03', 'Reach your people', 'Message the friends in your circle, or call 112, Nigeria\u2019s national emergency number, in one tap.', 'Call 112']
];
const FEATS = [
  ['friends', 'A circle you choose', 'Friends who share their location appear on the map in real time. Everyone else stays invisible.'],
  ['alert', 'Slide to send', 'A deliberate slide replaces the confirm screen. Hard to trigger by accident, quick when you are in a hurry.'],
  ['chats', 'An inbox for a crisis', 'Messages, photos and voice notes between the people you have let into your circle.'],
  ['locate', 'Off until you say so', 'Location sharing starts switched off. You turn it on, and you can turn it off again at any second.']
];

const pill = (kind, label, m) => `<button class="pill ${kind}" type="button" data-m="${m}"><span>${label}</span><i class="pi">${svg('out', 16, 2.2)}</i></button>`;

export function renderLanding({ submit, forgot, reset, resetToken }) {
  document.title = 'SafeCali | One signal. The whole city hears.';
  const page = el('div', { class: 'lp' });
  const chips = TICKER_KINDS.map(([k, i]) => `<span class="it">${svg(i, 18, 1.8)}${k}</span>`).join('');
  page.innerHTML = `
    <div class="lp-frame">
      <header class="lp-top">
        <a class="brand" href="/" aria-label="SafeCali home">${brandHtml(30)}</a>
        <nav class="lp-links" aria-label="Sections"><a href="#how">How it works</a><a href="#features">Features</a><a href="#join">Get started</a></nav>
        <div class="lp-navr"><button class="lp-tlogin" type="button" data-m="login"><span>Log in</span>${svg('out', 16, 2.2)}</button><button class="pill sm lp-joinsm" type="button" data-m="register"><span>Join SafeCali</span><i class="pi">${svg('out', 14, 2.2)}</i></button></div>
      </header>

      <section class="lp-hero">
        <div class="lp-hin">
          <h1 class="lp-h1">One signal.<br>The whole<br>city <mark>hears.</mark></h1>
          <p class="lp-tagh">In 2026, floods, landslides and fires cost lives in Calabar. SafeCali gives early warning, confirmed reports, and clear steps to take.</p>
          <div class="lp-cta">${pill('', 'Join SafeCali', 'register')}</div>
        </div>
        <ul class="lp-quick" aria-label="What you can do">${QUICK.map(([n, t]) => `<li>${t}</li>`).join('')}</ul>
      </section>

      <section class="lp-ticker" aria-label="Kinds of signal">
        <div class="lp-tview"><div class="lp-track" data-track>${chips}${chips}${chips}${chips}</div></div>
      </section>

      <section class="lp-sec" id="how">
        <div class="lp-shead">
          <div>
            <h2 class="lp-h2" data-r>Raise it. Share it. Stay connected.</h2>
          </div>
          <div class="lp-side" data-r>
            <p class="lp-lede">Raise a signal and people within 15 km see it on the live map, confirm it, and know what to do.</p>
            ${pill('acc', 'Join SafeCali', 'register')}
          </div>
        </div>
        <ol class="lp-steps">${STEPS.map(([n, t, p, tag]) => `<li class="step" data-r><h3>${t}</h3><p>${p}</p></li>`).join('')}</ol>
      </section>

      <section class="lp-sec alt" id="features">
        <div class="lp-split">
          <div class="lp-split-l" data-r>
            <h2 class="lp-h2">Built for the worst day</h2>
            <p class="lp-lede">One map. Seven kinds of signal, floods and landslides first. You stay in control of who sees you, and when.</p>
          </div>
          <ul class="lp-flist">${FEATS.map(([i, t, p], n) => `<li data-r><span class="fi">${svg(i, 22, 1.7)}</span><div><h3>${t}</h3><p>${p}</p></div></li>`).join('')}</ul>
        </div>
      </section>

      <section class="lp-sec tight" id="join">
        <div class="lp-end" data-r>
          <h2 class="lp-giant">Be the signal.</h2>
          ${pill('dark', 'Join SafeCali', 'register')}
        </div>
      </section>

      <footer class="lp-foot">
        <span class="brand">${brandHtml(24)}</span>
        <p><b>SafeCali does not replace emergency services.</b> In an emergency, call 112.</p>
        <small>Made in Calabar, Nigeria</small>
      </footer>
    </div>`;

  const auth = createAuth({ submit, forgot, reset, resetToken });
  page.append(auth.node);
  page.querySelectorAll('[data-m]').forEach(b => b.addEventListener('click', () => auth.open(b.dataset.m)));

  $('#app').replaceChildren(page);
  scrollTo(0, 0);
  reveal(page); marquee(page.querySelector('[data-track]'));
  if (resetToken) auth.open('reset'); // arrived from the link in the reset email
}

/* ===== world ===== */
/* World screen: the live map, the instrument-panel HUD, and the whole alert flow.
   Raise a signal (slide to send), see live signals, react to incoming ones. main.js hands in everything it owns via `ctx`. */

const CALABAR = { lat: 4.9517, lng: 8.322 };
const NOTE_MAX = 140; // server limit (str(b.note, 140))

/* Open-Meteo WMO codes -> [icon, label] */
const wxInfo = (c, day) => c === 0 ? [day ? 'sun' : 'moon', day ? 'Sunny' : 'Clear'] : c <= 2 ? [day ? 'cloudsun' : 'cloudmoon', 'Partly cloudy'] : c === 3 ? ['cloud', 'Overcast']
  : c === 45 || c === 48 ? ['fog', 'Foggy'] : (c >= 51 && c <= 67) || (c >= 80 && c <= 82) ? ['rain', c >= 61 ? 'Rain' : 'Drizzle'] : c >= 95 ? ['storm', 'Thunderstorm'] : ['cloud', 'Cloudy'];
const SCALE_STEPS = [10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000, 50000];

const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const place = a => a && a.street ? `${a.street}, ${a.city || 'Calabar'}` : null;
const coords = a => `${Math.abs(+a.lat).toFixed(5)}\u00B0${+a.lat >= 0 ? 'N' : 'S'}, ${Math.abs(+a.lng).toFixed(5)}\u00B0${+a.lng >= 0 ? 'E' : 'W'}`;
const placeOf = g => g ? [g.street, g.area, g.city].filter((v, i, r) => v && r.indexOf(v) === i).join(', ') : '';
const incomingTitle = (k, street) => street ? `${headline(k)} on ${street}` : headline(k);
const callBtn = (cls = 'ghost') => html('span', 'wd-callwrap', `<a class="${cls} wd-call" href="tel:112">${svg('phone', 16, 2)}<span>Call 112</span></a>`).firstElementChild;

export function createWorld(ctx) {
  const { S, api } = ctx;
  const st = { viewed: null, kind: null, note: '', photos: [], pin: null, panel: null, focus: null, sending: false, min: false, minMine: false, liveFn: null, mineId: null };
  const dismissed = new Set(), carded = new Set();
  const marks = {}, fmarks = {};
  let map = null, ML = null, destroyed = false, me = null, userMoved = false, firstAlerts = true;
  let youM = null, composeM = null;

  /* ---------- helpers ---------- */
  const meNow = () => S.mePos || (S.pos && Date.now() - S.pos.t < 3e5 ? S.pos : null) || me;
  const alertLoc = () => meNow(); // alerts always come from the sender's own live location
  const ll = p => [p.lng, p.lat];
  const byId = id => (S.alerts || []).find(a => a.id === id);

  /* ---------- static layout ---------- */
  const node = el('div', { class: 'wd' });
  node.innerHTML = `
    <div class="wd-map"><div class="wd-mapin"></div><img class="wd-fallback" src="/calabar-map.svg" alt="" hidden></div>
    <div class="wd-fx" aria-hidden="true"></div>
    <header class="wd-top">
      <span class="brand wd-brand">${brandHtml(26)}</span>
      <button type="button" class="cell wd-where" data-where aria-label="Your location. Tap to refresh.">
        <span class="k">Your location</span><b data-chip-v>Locating\u2026</b>
      </button>
      <button type="button" class="cell wd-wx" data-wx aria-haspopup="dialog" aria-expanded="false" aria-label="Weather this week"><span class="wd-wxi" data-wx-i>${svg('cloudsun', 20)}</span><span class="wd-wxt"><b data-wx-t>--\u00B0</b><small data-wx-d>Weather</small></span></button>
      <div class="cell wd-live"><span class="k">Friends</span><b data-live>None live</b></div>
      <div class="cell wd-safety" data-status><span class="k">Status</span><b><i class="d"></i><span data-safe>No active alerts nearby</span></b></div>
      <button class="wd-me" type="button" data-me aria-haspopup="true" aria-expanded="false" aria-label="Account menu"></button>
    </header>
    <div class="wd-notices" data-notices>
      <div class="wd-rain" data-rain hidden></div>
      <div class="wd-banner" data-banner hidden></div>
    </div>
    <section class="wd-card wd-incoming" data-incoming hidden role="dialog" aria-label="Nearby alert"></section>
    <section class="wd-card wd-mine" data-mine hidden></section>
    <div class="wd-scrim" data-scrim hidden></div>
    <aside class="wd-panel" data-panel hidden role="dialog" aria-modal="false"></aside>
    <div class="wd-zoom" role="group" aria-label="Map controls">
      <button type="button" class="zb" data-z="in" aria-label="Zoom in">${svg('plus', 20)}</button>
      <button type="button" class="zb" data-z="out" aria-label="Zoom out">${svg('minus', 20)}</button>
      <button type="button" class="zl" data-z="loc" aria-label="Show my location">${svg('locate', 20)}</button>
    </div>
    <nav class="dock" aria-label="Main">${dockHtml()}</nav>
    <footer class="wd-foot"><small>Does not replace emergency services. Call 112.</small><small class="wd-scale">Calabar, NG &nbsp;/&nbsp; <span data-scale>100 m</span></small><small class="wd-attr">\u00A9 <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors \u00B7 OpenFreeMap</small></footer>
    <div class="wd-menu" data-menu hidden></div>
    <section class="wd-menu wd-wxp" data-wxp hidden role="dialog" aria-label="Weather this week"></section>`;
  const q = s => node.querySelector(s);
  const mapIn = q('.wd-mapin'), panel = q('[data-panel]'), banner = q('[data-banner]'), notices = q('[data-notices]'), rainEl = q('[data-rain]'), incoming = q('[data-incoming]'), mineCard = q('[data-mine]'), menu = q('[data-menu]'), meBtn = q('[data-me]');
  const drawMeBtn = () => meBtn.replaceChildren(avatarEl(S.me));
  drawMeBtn();

  /* ---------- map ---------- */
  const markerEl = (cls, ...kids) => el('div', { class: cls }, ...kids);
  const putMarker = (e, p, opts = {}) => new ML.Marker({ element: e, ...opts }).setLngLat(ll(p)).addTo(map);

  async function initMap() {
    try { await ctx.loadMaps(); } catch { node.classList.add('nomap'); q('.wd-fallback').hidden = false; return; }
    if (destroyed) return;
    ML = ctx.getML();
    const start = meNow() || CALABAR;
    const m = ctx.newMap(mapIn, start, meNow() ? 12.9 : 11.6, false, true);
    m.on('load', () => {
      if (destroyed) return;
      map = m;
      m.on('dragstart', () => { userMoved = true; });
      m.on('move', updateScale);
      drawYou(); drawFriends(); drawAlertMarks(); drawZone(); updateScale(); focusFriend();
      setTimeout(() => { if (map && !userMoved) map.easeTo({ zoom: meNow() ? 14.2 : 12.4, duration: 2600 }); }, 400);
    });
  }

  function drawYou() {
    const p = meNow();
    if (!map || !p) return;
    if (youM) youM.setLngLat(ll(p));
    else youM = putMarker(markerEl('wd-you', el('i'), el('b', {}, 'YOU')), p);
  }

  function drawFriends() {
    if (!map) return;
    const keep = new Set();
    (S.friends || []).forEach(f => {
      if (f.lat == null || !f.loc_at || Date.now() - new Date(f.loc_at) > 9e5) return;
      const live = Date.now() - new Date(f.loc_at) < 12e4, p = { lat: +f.lat, lng: +f.lng };
      keep.add(f.id);
      if (fmarks[f.id]) { fmarks[f.id].setLngLat(ll(p)); fmarks[f.id].getElement().classList.toggle('stale', !live); }
      else fmarks[f.id] = putMarker(markerEl('wd-friend' + (live ? '' : ' stale'), el('i', {}, avatarEl(f)), el('span', {}, f.username)), p);
    });
    Object.keys(fmarks).forEach(k => { if (!keep.has(+k)) { fmarks[k].remove(); delete fmarks[k]; } });
  }

  const visibleAlerts = () => (S.alerts || []).filter(a => a.mine || S.alertsOn);

  /* Incident pins: kind icon, confirmation count, and a label with type, time and confirmations. */
  const pinEl = a => el('button', { class: 'wd-pin', type: 'button', onclick: ev => { ev.stopPropagation(); const x = byId(a.id) || a; x.mine && isLive(x) ? showMine(x) : openIncoming(x); } });
  const paintPin = (e, a) => {
    e.className = `wd-pin st-${a.status}${a.mine ? ' mine' : ''}${a.official ? ' off' : ''}`;
    e.style.zIndex = isLive(a) ? 2 : 1;
    const line = `${headline(a.kind)}, ${pinLine(a)}`;
    e.title = line; e.setAttribute('aria-label', line + '. Tap for details.');
    const badge = a.status === 'resolved' ? `<i class="pin-n ok">${svg('check', 11, 3)}</i>` : a.confirms ? `<i class="pin-n">${a.confirms}</i>` : '';
    e.innerHTML = `<span class="pin-ic">${svg(kindIcon(a.kind), 22, 2)}</span>${badge}<span class="pin-l"><b>${headline(a.kind)}</b><small>${pinLine(a)}</small></span>`;
  };
  function drawAlertMarks() {
    if (!map) return;
    const list = visibleAlerts(), ids = new Set(list.map(a => a.id));
    Object.keys(marks).forEach(k => { if (!ids.has(+k)) { marks[k].remove(); delete marks[k]; } });
    list.forEach(a => {
      if (!marks[a.id]) marks[a.id] = putMarker(pinEl(a), { lat: +a.lat, lng: +a.lng });
      paintPin(marks[a.id].getElement(), a);
    });
  }

  function drawZone() {
    if (!map) return;
    const at = st.panel === 'send' && alertLoc();
    if (at) { if (composeM) composeM.setLngLat(ll(at)); else composeM = putMarker(el('div', { class: 'wd-alert compose' }, '!'), at, { anchor: 'bottom', offset: [0, -4] }); }
    else if (composeM) { composeM.remove(); composeM = null; }
  }

  function updateScale() {
    if (!map) return;
    node.classList.toggle('far', map.getZoom() < 12.3);
    const mpp = 78271.517 * Math.cos(map.getCenter().lat * Math.PI / 180) / 2 ** map.getZoom(), target = mpp * 100;
    const v = [...SCALE_STEPS].reverse().find(s => s <= target) || SCALE_STEPS[0];
    q('[data-scale]').textContent = v >= 1000 ? v / 1000 + ' km' : v + ' m';
  }

  /* frame an alert (and you, when your position is known) */
  function fitZone(p, side = 'right') {
    if (!map || !p) return;
    userMoved = true;
    const m = meNow(), phone = innerWidth < 700, w = Math.min(520, innerWidth * .55);
    const pad = phone ? { top: 200, bottom: side === 'none' ? 150 : 430, left: 40, right: 40 } : { top: 190, bottom: 140, left: side === 'left' ? w : 40, right: side === 'right' ? w : 40 };
    if (m) { const b = new ML.LngLatBounds(ll(p), ll(p)); b.extend(ll(m)); map.fitBounds(b, { padding: pad, duration: 700, maxZoom: 15 }); }
    else map.flyTo({ center: ll(p), zoom: 14.5 });
  }
  function focusFriend() { // arriving from a friend's profile: show them on the map
    const id = S.focusFriend; if (!id || !map) return; S.focusFriend = null;
    const f = (S.friends || []).find(x => x.id === id); if (f && f.lat != null) { userMoved = true; map.jumpTo({ center: ll({ lat: +f.lat, lng: +f.lng }), zoom: 16 }); }
  }
  const flyTo = (p, zoom = 15) => { if (map) { userMoved = true; map.flyTo({ center: ll(p), zoom }); } };

  let locating = false;
  function locate() {
    if (locating) return;
    locating = true; syncDock();
    // requestLocation() calls the browser API synchronously inside the tap, which is what triggers the permission prompt
    ctx.requestLocation().then(r => {
      locating = false; if (destroyed) return; syncDock();
      if (r.err) { locationPopup(r.err, locate); updateChip(true); return; }
      me = r.pos; userMoved = true; drawYou(); updateChip(); syncSend(); flyTo(me, 15); ctx.pollAlerts(); loadWeather(true);
      if (st.panel === 'send') updateLocRow();
    });
  }

  /* ---------- HUD ---------- */
  async function updateChip(failed) {
    const p = meNow(), v = q('[data-chip-v]');
    if (!p) { v.textContent = failed ? 'Enable location' : 'Locating\u2026'; return; }
    v.textContent = `${p.lat.toFixed(4)}, ${p.lng.toFixed(4)}`;
    const g = await geocode(p); if (destroyed || !g) return;
    const nm = g.street ? `${g.street}, ${g.area || g.city || 'Calabar'}` : g.area ? `${g.area}, ${g.city || 'Calabar'}` : g.city;
    if (nm) v.textContent = nm;
  }

  /* weather: Open-Meteo, no key needed */
  let wxKey = '', wxAt = 0, wxTimer = null, wxData = null;
  async function loadWeather(force) {
    const p = meNow() || CALABAR, key = p.lat.toFixed(1) + ',' + p.lng.toFixed(1);
    if (!force && key === wxKey && Date.now() - wxAt < 6e5) return;
    try {
      const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${p.lat.toFixed(3)}&longitude=${p.lng.toFixed(3)}&current=temperature_2m,weather_code,is_day&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&hourly=precipitation,precipitation_probability&forecast_days=7&timezone=auto`);
      if (!r.ok) throw new Error('wx ' + r.status);
      const j = await r.json(), c = j.current; if (destroyed || !c) return;
      wxKey = key; wxAt = Date.now(); wxData = j;
      const [icon, label] = wxInfo(c.weather_code, c.is_day === 1);
      q('[data-wx-i]').innerHTML = svg(icon, 20); q('[data-wx]').dataset.k = icon;
      q('[data-wx-t]').textContent = Math.round(c.temperature_2m) + '\u00B0C'; q('[data-wx-d]').textContent = label;
      if (!wxp.hidden) drawWx();
      drawRain();
    } catch { /* keep the placeholder; try again on the next tick */ }
  }

  /* ---------- rain-risk warning (flood and landslide) ---------- */
  let rainNow = null;
  const rainKey = r => `${r.level}|${r.when}|${wxData && wxData.current ? wxData.current.time.slice(0, 10) : ''}`;
  const rainDismissed = r => { try { return sessionStorage.getItem('safecali_rain') === rainKey(r); } catch { return false; } };
  function syncNotices() { requestAnimationFrame(() => { if (!destroyed) node.style.setProperty('--notice-h', notices.offsetHeight + 'px'); }); }
  function drawRain() {
    const r = rainNow = wxData ? rainRisk(wxData) : null, show = !!r && !rainDismissed(r);
    rainEl.hidden = !show;
    if (!show) { rainEl.replaceChildren(); syncNotices(); return; }
    rainEl.className = 'wd-rain ' + r.level;
    rainEl.replaceChildren(
      html('span', 'wd-ri', svg(r.level === 'high' ? 'storm' : 'rain', 22, 2)),
      el('button', { class: 'wd-rt', type: 'button', onclick: () => togglePanel('rain') },
        el('b', {}, r.level === 'high' ? 'Very heavy rain expected' : 'Heavy rain expected'),
        el('span', {}, `${cap(r.when)}. Flood and landslide risk is higher. This is a forecast, not a confirmed event.`),
        el('em', {}, 'What to do')),
      el('button', { class: 'wd-bx', type: 'button', 'aria-label': 'Dismiss rain warning', onclick: () => { try { sessionStorage.setItem('safecali_rain', rainKey(r)); } catch {} drawRain(); } }, html('span', '', svg('close', 16, 2.2))));
    syncNotices();
  }

  /* week view: tap the weather chip */
  const wxp = q('[data-wxp]'), wxBtn = q('[data-wx]');
  function drawWx() {
    const d = wxData && wxData.daily, c = wxData && wxData.current, where = q('[data-chip-v]').textContent;
    if (!d || !c) { wxp.replaceChildren(el('div', { class: 'wd-mh' }, el('span', { class: 'k' }, 'This week'), el('b', {}, 'Loading\u2026'))); return; }
    const [ci, cl] = wxInfo(c.weather_code, c.is_day === 1);
    wxp.replaceChildren(
      el('div', { class: 'wd-mh' }, el('span', { class: 'k' }, 'Weather \u00B7 ' + where),
        el('span', { class: 'wd-wxnow' }, html('span', 'wd-wxi', svg(ci, 26)), el('b', {}, Math.round(c.temperature_2m) + '\u00B0C'), el('small', {}, cl))),
      ...d.time.map((day, i) => {
        const [ic, label] = wxInfo(d.weather_code[i], true), rain = d.precipitation_probability_max && d.precipitation_probability_max[i];
        const name = i === 0 ? 'Today' : new Date(day + 'T12:00:00').toLocaleDateString([], { weekday: 'short' });
        return el('div', { class: 'wd-wxr', title: label },
          el('span', { class: 'wd-wxd' }, name), html('span', 'wd-wxi', svg(ic, 20)),
          el('span', { class: 'wd-wxrn' }, rain != null ? rain + '%' : ''),
          el('span', { class: 'wd-wxh' }, el('b', {}, Math.round(d.temperature_2m_max[i]) + '\u00B0'), el('small', {}, Math.round(d.temperature_2m_min[i]) + '\u00B0')));
      }));
  }
  function toggleWx(force) {
    const open = force != null ? force : wxp.hidden;
    if (open) { toggleMenu(false); drawWx(); loadWeather(!wxData); }
    wxp.hidden = !open; wxBtn.setAttribute('aria-expanded', open);
  }

  function syncHud() {
    const all = visibleAlerts(), live = all.filter(isLive), n = live.length, others = live.filter(a => !a.mine);
    // Wording rule: never promise safety. "All clear" appears only after an incident was marked Resolved.
    const txt = n ? (n === 1 ? '1 active alert nearby' : `${n} active alerts nearby`)
      : !S.alertsOn ? 'Alerts are off'
      : !meNow() ? 'Location needed'
      : all.length ? 'All clear' : 'No active alerts nearby';
    q('[data-safe]').textContent = txt;
    q('[data-status]').title = txt === 'All clear' ? 'The last incident nearby was marked Resolved.' : n ? '' : 'Nobody has reported anything within ' + RADIUS_KM + ' km. That does not mean it is safe.';
    q('[data-status]').classList.toggle('warn', n > 0);
    const f = (S.friends || []).filter(f => f.lat != null && f.loc_at && Date.now() - new Date(f.loc_at) < 12e4).length;
    q('[data-live]').textContent = f ? `${f} live` : 'None live';
    q('.wd-live').classList.toggle('on', f > 0);
    const unread = (S.friends || []).reduce((s, f) => s + (f.unread || 0), 0);
    const setBadge = (k, v) => { const b = q(`[data-badge="${k}"]`); if (b) { b.hidden = !v; b.textContent = v > 9 ? '9+' : v; } };
    setBadge('signals', others.length); setBadge('chats', unread + (S.incoming || []).length);
  }

  function drawBanner() {
    const others = S.alertsOn ? visibleAlerts().filter(a => !a.mine && isLive(a)) : [], a = others.find(x => !dismissed.has(x.id));
    banner.hidden = !a; node.classList.toggle('has-banner', !!a);
    if (!a) { syncNotices(); return; }
    const more = others.length > 1 ? ` \u00B7 +${others.length - 1} more` : '';
    const sub = el('span', {}, `${STATUS[a.status]} \u00B7 ${a.km == null ? '' : Number(a.km).toFixed(1) + ' km \u00B7 '}${cap(ago(a.created_at))}${more}`);
    banner.replaceChildren(
      html('span', 'wd-bi', svg('alert', 22, 2)),
      el('button', { class: 'wd-bt', type: 'button', onclick: () => openIncoming(a) }, el('b', {}, reported(a.kind)), sub),
      html('span', 'wd-go', svg('out', 18, 2.2)),
      el('button', { class: 'wd-bx', type: 'button', 'aria-label': 'Dismiss banner', onclick: () => { dismissed.add(a.id); drawBanner(); layout(); } }, html('span', '', svg('close', 16, 2.2))));
    geocode({ lat: +a.lat, lng: +a.lng }).then(g => { if (g && g.street && banner.contains(sub)) sub.textContent = `${g.street} \u00B7 ${sub.textContent}`; });
    syncNotices();
  }

  /* ---------- cards ---------- */
  const chipsOf = a => [
    el('span', { class: `wd-chip st-${a.status}` }, STATUS[a.status] || 'Unconfirmed'),
    a.official ? html('span', 'wd-chip official', `${svg('k_official', 13, 2.2)}<span>Official</span>`) : null
  ].filter(Boolean);

  const shareBtn = (id, cls = 'ghost') => el('button', { class: cls + ' wd-wa', type: 'button', 'aria-label': 'Share this alert on WhatsApp', onclick: () => { const x = byId(id); if (x) window.open(shareUrl(x), '_blank', 'noopener'); } },
    html('span', '', svg('whatsapp', 16, 2)), 'WhatsApp');

  /* "I can confirm" / "Not true": nearby residents only. An alert shows as Confirmed once enough of them agree. */
  function voteBlock(id) {
    const node = el('div', { class: 'wd-vote' }), hint = el('small', { class: 'wd-vote-n' });
    const mk = (v, icon, label) => el('button', { class: 'vbtn ' + v, type: 'button', onclick: () => cast(v) }, html('span', '', svg(icon, 16, 2.4)), label);
    const yes = mk('confirm', 'check', 'I can confirm'), no = mk('deny', 'close', 'Not true');
    node.append(el('b', {}, 'Do you know if this is true?'), el('div', { class: 'wd-vbtns' }, yes, no), hint);
    async function cast(v) {
      const p = meNow();
      if (!p) { toast('Turn on location so SafeCali can check you are nearby.'); return; }
      yes.disabled = no.disabled = true;
      try {
        const r = await api('alerts/vote', 'POST', { id, vote: v, lat: p.lat, lng: p.lng });
        const x = byId(id); if (x) Object.assign(x, r);
        toast(v === 'confirm' ? 'Thanks. Your confirmation was added.' : 'Thanks. We recorded that this is not true.');
        ctx.pollAlerts();
      } catch (x) { toast(x.message); }
      yes.disabled = no.disabled = false; onAlerts();
    }
    function paint() {
      const x = byId(id); node.hidden = !x || x.mine || !isLive(x); if (!x) return;
      yes.classList.toggle('on', x.my_vote === 'confirm'); no.classList.toggle('on', x.my_vote === 'deny');
      yes.setAttribute('aria-pressed', x.my_vote === 'confirm'); no.setAttribute('aria-pressed', x.my_vote === 'deny');
      const c = x.confirms || 0, d = x.denies || 0;
      hint.textContent = (x.status === 'confirmed' ? `${c} confirmed` : `${c} of ${CONFIRM_AT} confirmations needed`) + (d ? `, ${d} say it is not true` : '') + '.';
    }
    return { node, paint };
  }

  /* "Are you safe?": one tap tells the friends in your circle that you are safe. */
  function safeBlock(id) {
    const node = el('div', { class: 'wd-safe' }), sub = el('small', {});
    const btn = el('button', { class: 'btn sm', type: 'button', onclick: async () => {
      const p = meNow();
      if (!p) { toast('Turn on location so SafeCali can check you are nearby.'); return; }
      btn.disabled = true;
      try {
        const r = await api('alerts/safe', 'POST', { id, lat: p.lat, lng: p.lng });
        const x = byId(id); if (x) x.safe_sent = true;
        toast(r.sent ? `${r.sent === 1 ? 'Your friend knows' : r.sent + ' friends know'} you are safe.` : 'Your circle already knows you are safe.');
      } catch (x) { toast(x.message); }
      paint();
    } }, 'I\u2019m safe');
    node.append(el('span', { class: 'wd-safe-t' }, el('b', {}, 'Are you safe?'), sub), btn);
    function paint() {
      const x = byId(id); node.hidden = !x || !isLive(x); if (!x) return;
      const n = (S.friends || []).length, sent = !!x.safe_sent;
      sub.textContent = sent ? 'The friends in your circle know you are safe.' : n ? 'One tap tells the friends in your circle you are safe.' : 'Add a friend in Messages. Then one tap tells them you are safe.';
      btn.hidden = !n && !sent; btn.disabled = sent; btn.textContent = sent ? 'Sent' : 'I\u2019m safe';
    }
    return { node, paint };
  }

  function openIncoming(a) {
    st.panel = null; st.focus = a.id; st.viewed = null; st.min = false;
    renderIncoming(a);
    layout(); drawZone(); fitZone({ lat: +a.lat, lng: +a.lng }, 'left');
  }

  function renderIncoming(a) {
    const title = el('h3', {}, incomingTitle(a.kind));
    const where = el('p', { class: 'wd-where-line' }, coords(a));
    const stamp = el('span', { class: 'k sig' }), chips = el('div', { class: 'wd-chips' }), src = el('p', { class: 'wd-by' });
    const vote = voteBlock(a.id), safe = safeBlock(a.id);
    st.liveFn = () => {
      const x = byId(a.id); if (!x) return;
      stamp.textContent = `Alert / ${ago(x.created_at)}`;
      chips.replaceChildren(...chipsOf(x)); src.textContent = sourceLine(x);
      vote.paint(); safe.paint();
    };
    incoming.replaceChildren(
      el('div', { class: 'wd-ch' }, stamp,
        el('span', { class: 'wd-chb' }, minBtn(() => { st.min = !st.min; layout(); }), el('button', { class: 'wd-x', type: 'button', 'aria-label': 'Close', onclick: closeCards }, html('span', '', svg('close', 18))))),
      title, chips, src, where,
      el('p', {}, a.note || 'No details were added.'),
      alertPhotos(api, a.media_ids) || '',
      guideNode(a.kind) || '',
      vote.node, safe.node,
      el('div', { class: 'wd-acts' },
        el('button', { class: 'btn', type: 'button', onclick: () => { const x = byId(a.id) || a; st.viewed = a.id; closeCards(); fitZone({ lat: +x.lat, lng: +x.lng }, 'none'); } }, 'View on map ', html('span', 'ico', svg('out', 16, 2.2))),
        callBtn(), shareBtn(a.id)));
    st.liveFn();
    geocode({ lat: +a.lat, lng: +a.lng }).then(g => { if (!g || st.focus !== a.id) return; if (g.street) title.textContent = incomingTitle(a.kind, g.street); const pl = placeOf(g); if (pl) where.textContent = `${pl} \u00B7 ${coords(a)}`; });
  }

  const minBtn = onclick => el('button', { class: 'wd-x', type: 'button', 'data-min': '', 'aria-label': 'Minimize', 'aria-expanded': 'true', onclick }, html('span', '', svg('minus', 18)));

  function showMine(a) { st.panel = null; st.focus = null; st.liveFn = null; st.viewed = a.id; layout(); drawZone(); fitZone({ lat: +a.lat, lng: +a.lng }, 'none'); }

  function closeCards() { st.focus = null; st.liveFn = null; layout(); drawZone(); }

  /* Your own live alert. Built once per alert, then only its live parts are repainted, so open sections stay open. */
  let mineLive = null;
  function drawMine() {
    const a = (S.alerts || []).find(x => x.mine && isLive(x));
    if (!a) { mineCard.replaceChildren(); st.mineId = null; mineLive = null; return; }
    if (st.mineId === a.id && mineLive) { mineLive(); return; }
    st.mineId = a.id;
    const stampT = document.createTextNode(''), chips = el('div', { class: 'wd-chips' }), src = el('p', { class: 'wd-by' }), safe = safeBlock(a.id);
    let armed = 0;
    const stop = el('button', { class: 'ghost sm danger wd-stop', type: 'button', onclick: async () => {
      if (!armed) { armed = setTimeout(() => { armed = 0; stop.textContent = 'Mark as resolved'; }, 5000); stop.textContent = 'Danger is over? Tap again'; return; }
      clearTimeout(armed); armed = 0; stop.disabled = true;
      try {
        await api('alerts/resolve', 'POST', { id: a.id });
        const x = byId(a.id); if (x) { x.status = 'resolved'; x.resolved_at = new Date().toISOString(); }
        toast('Marked as resolved. Thank you for keeping people informed.'); ctx.pollAlerts();
      } catch (x) { toast(x.message); stop.disabled = false; stop.textContent = 'Mark as resolved'; }
      onAlerts();
    } }, 'Mark as resolved');
    mineLive = () => {
      const x = byId(a.id); if (!x) return;
      stampT.textContent = `Your alert / ${ago(x.created_at)}`;
      chips.replaceChildren(...chipsOf(x)); src.textContent = sourceLine(x); safe.paint();
    };
    mineCard.replaceChildren(
      el('div', { class: 'wd-ch' }, el('span', { class: 'k sig' }, el('i', { class: 'live' }), stampT), minBtn(() => { st.minMine = !st.minMine; layout(); })),
      el('h3', {}, a.kind === 'emergency' ? 'Your alert is live' : `${kindName(a.kind)} alert is live`),
      chips, src,
      el('p', {}, `People within ${RADIUS_KM} km can see it. If others confirm it, it shows as Confirmed.`),
      alertPhotos(api, a.media_ids) || '',
      guideNode(a.kind, false) || '',
      safe.node,
      el('div', { class: 'wd-acts' }, callBtn('ghost sm'), shareBtn(a.id, 'ghost sm'), stop));
    mineLive();
  }

  /* what is visible, and where it sits */
  function layout() {
    const idle = !st.panel && !st.focus, mine = (S.alerts || []).some(a => a.mine && isLive(a));
    incoming.hidden = !st.focus || !byId(st.focus);
    panel.hidden = !st.panel;
    q('[data-scrim]').hidden = !st.panel;
    mineCard.hidden = !idle || !mine;
    node.classList.toggle('panel-open', !!st.panel);
    node.classList.toggle('card-open', !incoming.hidden);
    [[incoming, st.min], [mineCard, st.minMine]].forEach(([card, on]) => {
      card.classList.toggle('min', on);
      const b = card.querySelector('[data-min]');
      if (b) { b.firstChild.innerHTML = svg(on ? 'plus' : 'minus', 18); b.setAttribute('aria-label', on ? 'Expand' : 'Minimize'); b.setAttribute('aria-expanded', !on); }
    });
    syncDock();
  }

  /* dock highlights whatever is actually open */
  function syncDock() {
    const on = { alert: st.panel === 'send', signals: st.panel === 'signals', chats: false, map: !st.panel };
    node.classList.toggle('locating', locating);
    node.querySelectorAll('[data-dock]').forEach(b => { const v = !!on[b.dataset.dock]; b.classList.toggle('on', v); b.classList.toggle('busy', b.dataset.dock === 'map' && locating); b.setAttribute('aria-pressed', v); });
  }

  /* ---------- raise a signal ---------- */
  function afterLocChange() { drawZone(); updateLocRow(); syncSend(); }

  let locEl = null, holdEl = null, errEl = null, hold = null;
  async function updateLocRow() {
    if (!locEl || !locEl.isConnected) return;
    const p = alertLoc(), txt = locEl.querySelector('span:not(.wd-ic)'), clr = locEl.querySelector('button');
    clr.hidden = !st.pin;
    if (!p) { txt.textContent = 'Location is off. Turn it on to send a signal.'; return; }
    txt.textContent = st.pin ? 'Dropped pin' : 'Your location';
    const g = await geocode(p); if (!txt.isConnected || alertLoc() !== p) return;
    const l = place(g); if (l) txt.textContent = l;
  }
  function syncSend() {
    if (!holdEl || !holdEl.isConnected) return;
    const ready = !!st.kind && !!alertLoc() && !st.sending;
    holdEl.setAttribute('aria-disabled', !ready);
    holdEl.classList.toggle('off', !ready);
    holdEl.querySelector('.hl').textContent = st.sending ? 'Sending\u2026' : !alertLoc() ? 'Location is off' : !st.kind ? 'Choose what is happening' : 'Slide to send signal';
  }

  async function sendAlert() {
    const p = alertLoc();
    if (!st.kind || !p || st.sending) return;
    st.sending = true; syncSend(); errEl.textContent = '';
    try {
      await api('alerts', 'POST', { kind: st.kind, lat: p.lat, lng: p.lng, note: st.note.trim(), photos: st.photos.map(u => u.split(',')[1]) });
      st.sending = false; st.kind = null; st.note = ''; st.photos = []; st.pin = null; st.panel = null;
      toast(`Alert sent to people within ${RADIUS_KM} km.`); layout(); await ctx.pollAlerts(); onAlerts();
    } catch (x) { st.sending = false; errEl.textContent = x.message; if (hold) hold.reset(); syncSend(); }
  }

  function renderSend() {
    st.panel = 'send';
    const note = el('textarea', { id: 'wd-note', rows: 3, maxlength: NOTE_MAX, placeholder: 'What can you see? (optional)' });
    note.value = st.note;
    const count = el('span', { class: 'wd-count' }, `${st.note.length} / ${NOTE_MAX}`);
    note.addEventListener('input', () => { st.note = note.value; count.textContent = `${note.value.length} / ${NOTE_MAX}`; });
    const tags = el('div', { class: 'wd-tags', role: 'group', 'aria-label': 'What is happening' }, ...KINDS.map(([k, t]) =>
      el('button', { class: 'wd-tag' + (st.kind === k ? ' on' : ''), type: 'button', 'aria-pressed': st.kind === k, onclick: e => {
        st.kind = k; tags.querySelectorAll('.wd-tag').forEach(b => { const on = b === e.currentTarget; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }); syncSend();
      } }, html('i', '', svg('k_' + k, 24, 1.8)), el('span', {}, t))));
    const shots = el('div', { class: 'ph-pick' });
    const file = el('input', { type: 'file', accept: 'image/*', multiple: true, hidden: true, onchange: async e => {
      const picked = [...e.target.files]; e.target.value = '';
      for (const f of picked.slice(0, 3 - st.photos.length)) { try { st.photos.push(await toJpeg(f)); } catch { toast('That photo cannot be used.'); } }
      if (picked.length && st.photos.length >= 3) toast('You can attach up to 3 photos.');
      drawShots();
    } });
    const drawShots = () => shots.replaceChildren(
      ...st.photos.map((src, i) => el('div', { class: 'ph-item' }, el('img', { src, alt: 'Attached photo ' + (i + 1) }),
        el('button', { type: 'button', 'aria-label': 'Remove photo ' + (i + 1), onclick: () => { st.photos.splice(i, 1); drawShots(); } }, html('span', '', svg('close', 14, 2.4))))),
      st.photos.length < 3 ? el('button', { class: 'ph-add', type: 'button', onclick: () => file.click() }, html('span', '', svg('image', 22)), 'Add photo') : '');
    drawShots();
    locEl = el('div', { class: 'wd-loc' }, html('span', 'wd-ic', svg('pin', 18)), el('span', {}, 'Your location'), el('button', { class: 'link', type: 'button', hidden: true, onclick: () => { st.pin = null; afterLocChange(); } }, 'Use my location'));
    holdEl = el('div', { class: 'slide off', role: 'slider', tabindex: 0, 'aria-label': 'Slide to send signal', 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-disabled': 'true' }, el('i', { class: 'fill' }), el('span', { class: 'txt hl' }, 'Choose what is happening'), html('span', 'knob', svg('arrow', 24, 2.2)));
    hold = slideButton(holdEl, { onDone: sendAlert });
    errEl = el('p', { class: 'ferr', role: 'alert' });
    panel.replaceChildren(
      grab(),
      el('header', { class: 'wd-ph' }, el('div', {}, el('span', { class: 'k sig' }, 'Raise a signal'), el('h2', {}, 'What is happening?')), closeBtn()),
      el('div', { class: 'wd-body' }, tags,
      el('label', { class: 'wd-q', for: 'wd-note' }, 'Details'), el('div', { class: 'wd-notebox' }, note, count),
      el('span', { class: 'wd-q' }, 'Photos (optional, up to 3)'), shots, file,
      locEl, emergencyNumbers()),
      el('div', { class: 'wd-pfoot' }, errEl, holdEl, callBtn('ghost block'),
        el('small', { class: 'wd-hint' }, `People within ${RADIUS_KM} km will see this. It does not replace emergency services.`)));
    layout(); drawZone(); updateLocRow(); syncSend();
  }

  /* ---------- live signals list ---------- */
  function renderSignals() {
    st.panel = 'signals';
    const list = visibleAlerts().slice().sort((a, b) => (isLive(b) - isLive(a)) || new Date(b.created_at) - new Date(a.created_at));
    const live = list.filter(isLive);
    const items = list.map(a => {
      const loc = el('small', { class: 'sg-loc' }, coords(a));
      const sub = a.km == null ? null : el('small', {}, Number(a.km).toFixed(1) + ' km away');
      const b = el('button', { class: 'sg' + (a.mine ? ' mine' : '') + (isLive(a) ? '' : ' done'), type: 'button', onclick: () => { closePanel(); a.mine && isLive(a) ? showMine(a) : openIncoming(a); } },
        html('span', 'sg-k', svg(kindIcon(a.kind), 22, 1.8)),
        el('span', { class: 'sg-b' }, el('b', {}, headline(a.kind)), el('span', { class: 'wd-chips sm' }, ...chipsOf(a)), el('small', { class: 'sg-by' }, sourceLine(a)), sub, loc, a.note ? el('em', {}, a.note) : null, a.media_ids?.length ? el('small', {}, `${a.media_ids.length} photo${a.media_ids.length > 1 ? 's' : ''}`) : null),
        html('span', 'sg-go', svg('out', 16, 2)));
      geocode({ lat: +a.lat, lng: +a.lng }).then(g => { if (!g || !b.isConnected) return; if (g.street) b.querySelector('b').textContent = incomingTitle(a.kind, g.street); const pl = placeOf(g); if (pl) loc.textContent = `${pl} \u00B7 ${coords(a)}`; });
      return el('li', { class: 'sg-row' }, b, shareBtn(a.id, 'sg-share'));
    });
    const top = panel.querySelector('.wd-body')?.scrollTop || 0;
    const numsOpen = !!panel.querySelector('.wd-nums')?.open;
    panel.replaceChildren(
      grab(),
      el('header', { class: 'wd-ph' }, el('div', {}, el('span', { class: 'k sig' }, 'Alerts within ' + RADIUS_KM + ' km'), el('h2', {}, live.length ? `${live.length} active` : 'No active alerts nearby')), closeBtn()),
      el('div', { class: 'wd-body' }, list.length ? el('ul', { class: 'wd-sglist' }, ...items) : '',
        live.length ? '' : el('p', { class: 'wd-quiet' }, list.length ? 'Nothing else is active near you right now.' : 'Nobody has reported anything near you in the last 6 hours. That does not mean it is safe. If you see danger, raise an alert so people near you can act.'),
        emergencyNumbers(numsOpen)),
      el('div', { class: 'wd-pfoot' }, el('button', { class: 'btn block', type: 'button', onclick: () => togglePanel('send') }, 'Raise a signal'),
      el('small', { class: 'wd-hint' }, S.alertsOn ? `Alerts reach people within ${RADIUS_KM} km. They stay active for 6 hours, or until they are marked resolved.` : 'Alerts are switched off in your account menu, so only your own alerts are shown.')));
    panel.querySelector('.wd-body').scrollTop = top;
    layout(); drawZone();
  }

  /* heavy-rain sheet: what to do before and during, plus the flood and landslide steps */
  function renderRain() {
    st.panel = 'rain';
    const r = rainNow;
    panel.replaceChildren(
      grab(),
      el('header', { class: 'wd-ph' }, el('div', {}, el('span', { class: 'k sig' }, 'Rain warning'), el('h2', {}, r && r.level === 'high' ? 'Very heavy rain expected' : 'Heavy rain: stay ready')), closeBtn()),
      el('div', { class: 'wd-body' },
        el('p', { class: 'wd-rainnote' }, r ? `Forecast: about ${r.mm} mm of rain ${r.when}, peaking near ${r.peak} mm per hour. This is a forecast, not a confirmed flood or landslide, and it can change.` : 'No heavy rain is forecast for your area right now. Forecasts can change.'),
        guideNode('rain'), guideNode('flood', false), guideNode('landslide', false), emergencyNumbers()),
      el('div', { class: 'wd-pfoot' }, el('button', { class: 'btn block', type: 'button', onclick: () => togglePanel('send') }, 'Raise a signal'), callBtn('ghost block')));
    layout(); drawZone();
  }

  /* drag the handle down to close the sheet */
  const grab = () => {
    const g = el('div', { class: 'wd-grab' }); let y = null;
    g.onpointerdown = e => { y = e.clientY; g.setPointerCapture(e.pointerId); };
    g.onpointerup = e => { if (y != null && e.clientY - y > 70) closePanel(); y = null; };
    return g;
  };
  q('[data-scrim]').addEventListener('click', () => closePanel());

  const closeBtn = () => el('button', { class: 'wd-x', type: 'button', 'aria-label': 'Close', onclick: closePanel }, html('span', '', svg('close', 20)));
  function closePanel() { st.panel = null; st.sending = false; layout(); drawZone(); }
  function togglePanel(name) {
    if (st.panel === name) return closePanel();
    st.focus = null; st.viewed = null;
    if (name === 'send') { renderSend(); fitZone(alertLoc()); } else if (name === 'rain') renderRain(); else renderSignals();
  }

  /* ---------- account menu ---------- */
  const photoIn = el('input', { type: 'file', accept: 'image/*', hidden: true, onchange: async e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    try { setPhoto(await squareJpeg(f)); } catch { toast('That photo cannot be used.'); }
  } });
  node.append(photoIn);
  async function setPhoto(data) {
    try {
      const r = await ctx.api('avatar', 'POST', data ? { data } : { remove: true });
      S.me.avatar_id = r.avatar_id; drawMeBtn(); drawMenu();
      toast(data ? 'Profile photo updated.' : 'Profile photo removed.');
    } catch (x) { toast(x.message); }
  }
  function themeToggle() {
    const root = document.documentElement;
    const box = el('div', { class: 'theme-tg', role: 'group', 'aria-label': 'Theme' });
    const icons = { light: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5 19 19M5 19l1.5-1.5M17.5 6.5 19 5"/>', dark: '<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>' };
    const draw = () => box.replaceChildren(...['light', 'dark'].map(t => {
      const btn = html('button', root.dataset.theme === t ? 'on' : '', `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">${icons[t]}</svg><span>${t === 'light' ? 'Light' : 'Dark'}</span>`);
      btn.type = 'button'; btn.setAttribute('aria-pressed', root.dataset.theme === t);
      btn.addEventListener('click', e => { e.stopPropagation(); root.dataset.theme = t; try { localStorage.setItem('safecali_theme', t); } catch {} draw(); });
      return btn;
    }));
    draw();
    return box;
  }
  function openContacts() {
    toggleMenu(false);
    const back = html('button', 'ec-back', svg('back', 22));
    back.type = 'button'; back.setAttribute('aria-label', 'Back');
    const page = el('section', { class: 'ec', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Emergency contacts', onkeydown: e => { if (e.key === 'Escape') page.remove(); } },
      el('div', { class: 'ec-in' },
        el('header', {}, back, el('h1', {}, 'Emergency contacts')),
        ...EMERGENCY_NUMBERS.map(g => el('article', {}, el('h2', {}, g.name), el('p', {}, g.note),
          ...g.nums.map(n => el('a', { href: 'tel:' + n }, el('span', {}, n.length === 11 ? `${n.slice(0, 4)} ${n.slice(4, 7)} ${n.slice(7)}` : n), el('b', {}, 'Call')))))));
    back.addEventListener('click', () => page.remove());
    node.append(page); back.focus();
  }
  function drawMenu() {
    const share = el('input', { type: 'checkbox', class: 'tgl', role: 'switch', checked: S.watch != null, onchange: e => { e.target.checked ? ctx.startShare() : ctx.stopShare(true); } });
    S.shareBox = share;
    const al = el('input', { type: 'checkbox', class: 'tgl', role: 'switch', checked: !!S.alertsOn, onchange: e => { e.target.checked ? ctx.startAlerts(true) : ctx.stopAlerts(); onAlerts(); } });
    menu.replaceChildren(
      el('div', { class: 'wd-mh wd-prof' }, avatarEl(S.me, 'big'),
        el('span', { class: 'wd-pw' }, el('span', { class: 'k' }, 'Signed in as'), el('b', {}, '@' + S.me.username),
          el('span', { class: 'wd-pa' },
            el('button', { type: 'button', class: 'link', onclick: () => photoIn.click() }, S.me.avatar_id ? 'Change photo' : 'Add photo'),
            S.me.avatar_id ? el('button', { type: 'button', class: 'link', onclick: () => setPhoto(null) }, 'Remove') : null))),
      el('label', { class: 'wd-sw' }, el('span', {}, 'Share my location with friends', el('small', { class: 'wd-sw-n' }, 'Off until you turn it on. Only friends can see it.')), share),
      el('label', { class: 'wd-sw' }, el('span', {}, 'Show emergency alerts'), al),
      themeToggle(),
      el('button', { class: 'wd-contacts', type: 'button', onclick: openContacts }, html('span', 'wd-contacts-i', svg('phone', 18, 2)), 'Emergency contacts'),
      el('button', { class: 'wd-lo', type: 'button', onclick: ctx.logout }, 'Log out'));
  }
  function toggleMenu(force) {
    const open = force != null ? force : menu.hidden;
    if (open) drawMenu();
    menu.hidden = !open; meBtn.setAttribute('aria-expanded', open);
  }

  function handleDock(k) {
    if (k === 'alert') togglePanel('send');
    else if (k === 'signals') togglePanel('signals');
    else if (k === 'friends') { closePanel(); ctx.openFriends(); }
    else if (k === 'chats') { closePanel(); ctx.openChats(); }
    else if (k === 'map') { closePanel(); st.focus = null; st.viewed = null; layout(); drawZone(); const p = meNow(); if (p) flyTo(p, 14.5); else locate(); }
  }

  /* ---------- events ---------- */
  node.addEventListener('click', e => {
    const z = e.target.closest('[data-z]'), d = e.target.closest('[data-dock]');
    if (!e.target.closest('[data-menu]') && !e.target.closest('[data-me]')) toggleMenu(false);
    if (!e.target.closest('[data-wxp]') && !e.target.closest('[data-wx]')) toggleWx(false);
    if (z) { const k = z.dataset.z; if (k === 'loc') locate(); else if (map) { userMoved = true; k === 'in' ? map.zoomIn() : map.zoomOut(); } }
    if (d) handleDock(d.dataset.dock);
    if (e.target.closest('[data-where]')) locate();
  });
  meBtn.addEventListener('click', () => { toggleWx(false); toggleMenu(); });
  wxBtn.addEventListener('click', () => toggleWx());
  const onKey = e => { if (e.key !== 'Escape') return; if (!menu.hidden) toggleMenu(false); else if (!wxp.hidden) toggleWx(false); else if (st.panel) closePanel(); else if (st.focus) closeCards(); };
  document.addEventListener('keydown', onKey);

  /* ---------- state hooks ---------- */
  function onAlerts() {
    const all = S.alerts || [], others = S.alertsOn ? all.filter(a => !a.mine && isLive(a)) : [];
    if (S.polled) {
      if (firstAlerts) { all.forEach(a => carded.add(a.id)); firstAlerts = false; }
      else {
        const fresh = others.find(a => !carded.has(a.id));
        all.forEach(a => carded.add(a.id));
        if (fresh && !st.panel) openIncoming(fresh);
      }
    }
    if (st.focus && !byId(st.focus)) st.focus = null;
    syncHud(); drawBanner(); drawMine(); drawAlertMarks(); layout(); drawZone();
    if (st.focus && st.liveFn) st.liveFn();
    if (st.panel === 'signals') renderSignals();
  }

  S.onAlerts = onAlerts;
  S.onFriends = () => { drawFriends(); syncHud(); };
  S.onMe = () => { drawYou(); updateChip(); syncSend(); if (st.panel === 'send') updateLocRow(); };

  return {
    node,
    openDock: handleDock,
    start() {
      layout(); onAlerts(); initMap(); ctx.pollAlerts();
      ctx.getPos().then(p => {
        if (destroyed) return; if (!p) { updateChip(true); locationPopup(window.isSecureContext ? 'denied' : 'insecure', locate); return; }
        me = p; drawYou(); updateChip(); loadWeather(); syncSend(); if (st.panel === 'send') updateLocRow();
        if (map && !userMoved) map.jumpTo({ center: ll(p), zoom: 14 });
      });
      updateChip(); loadWeather(); wxTimer = setInterval(loadWeather, 6e5);
    },
    destroy() {
      destroyed = true; clearInterval(wxTimer); document.removeEventListener('keydown', onKey);
      if (S.onAlerts === onAlerts) S.onAlerts = null;
      S.onFriends = null; S.onMe = null; S.shareBox = null;
      if (map) { try { map.remove(); } catch {} map = null; }
    }
  };
}

/* ===== messages ===== */
/* Messages: chats and people in one list, with the open conversation beside it (or full screen on phones). */

const mediaCache = new Map();
const b64 = blob => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1]); r.onerror = rej; r.readAsDataURL(blob); });
async function shrink(file) {
  const bmp = await createImageBitmap(file), s = Math.min(1, 1280 / Math.max(bmp.width, bmp.height)), c = document.createElement('canvas');
  c.width = Math.round(bmp.width * s); c.height = Math.round(bmp.height * s); c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  return new Promise(r => c.toBlob(r, 'image/jpeg', .8));
}

const icon = (name, size = 22) => html('span', 'ms-ic', svg(name, size));
const iconBtn = (name, label, onclick, cls = '', type = 'button') => el('button', { class: 'ms-btn ' + cls, type, 'aria-label': label, title: label, onclick }, icon(name));
const isLiveChat = f => f.loc_at && Date.now() - new Date(f.loc_at) < 12e4;
const status = f => f.loc_at ? (isLiveChat(f) ? 'Sharing live location' : 'Location seen ' + ago(f.loc_at)) : 'Not sharing location';
const avatar = (user, live) => el('span', { class: 'ms-av' + (live ? ' live' : '') }, avatarEl(user));
const REASONS = ['Harassment or bullying', 'Spam or scam', 'Inappropriate photos or messages', 'Fake account or impersonation', 'Other'];
const preview = (f, me) => { const l = f.last; if (!l) return 'No messages yet'; return (l.from_id === me ? 'You: ' : '') + (l.kind === 'image' ? 'Photo' : l.kind === 'audio' ? 'Voice note' : l.body); };
const dayLabel = d => {
  const days = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(d).setHours(0, 0, 0, 0)) / 864e5);
  return days === 0 ? 'Today' : days === 1 ? 'Yesterday' : new Date(d).toLocaleDateString([], { day: 'numeric', month: 'long' });
};

/* Returns a cleanup function that releases the microphone and any playing audio. */
export function renderMessages(ctx, tab = 'chats') {
  const { S, api, every, refreshFriends, startShare, stopShare, showWorld } = ctx;
  let msgs, headStatus, headAv, profDraw = null, profEl = null, offAway = () => {}, poll = async () => {}, dropRecording = () => {};

  const header = el('header', { class: 'ms-head' },
    iconBtn('back', 'Back to the map', () => showWorld()),
    el('h1', { class: 'ms-who' }, 'Messages', el('small', {}, '@' + S.me.username)));

  const tabs = { chats: el('button', { type: 'button', role: 'tab', onclick: () => setTab('chats') }), people: el('button', { type: 'button', role: 'tab', onclick: () => setTab('people') }) }; // the 'people' tab is labelled Friends
  const chatList = el('div', { class: 'ms-scroll' });

  /* people */
  const search = el('input', { type: 'search', placeholder: 'Find a username', maxlength: 20, autocapitalize: 'none', autocomplete: 'off', 'aria-label': 'Find a username' });
  const found = el('div'), reqs = el('div'), friends = el('div');
  const share = el('input', { type: 'checkbox', class: 'tgl', role: 'switch', 'aria-label': 'Share my live location', onchange: e => { e.target.checked ? startShare() : stopShare(true); } });
  share.checked = S.watch != null; S.shareBox = share;
  const people = el('div', { class: 'ms-scroll' },
    el('div', { class: 'ms-search' }, search), found,
    el('label', { class: 'ms-share' }, el('span', {}, el('b', {}, 'Share my live location'), el('small', {}, 'Only your friends can see it.')), share),
    reqs, friends);

  const side = el('aside', { class: 'ms-side' }, el('div', { class: 'ms-tabs', role: 'tablist' }, tabs.chats, tabs.people), chatList, people);
  const blank = () => el('div', { class: 'ms-blank' }, icon('chats', 34), el('p', {}, 'Select a chat to start messaging.'));
  const thread = el('section', { class: 'ms-thread' }, blank());
  const page = el('div', { class: 'ms' }, header, el('div', { class: 'ms-main' }, side, thread),
    dockNode('chats', k => { if (k !== 'chats') showWorld(k === 'map' ? null : k); }));

  function setTab(t) {
    tab = t; chatList.hidden = t !== 'chats'; people.hidden = t !== 'people';
    for (const [k, b] of Object.entries(tabs)) b.setAttribute('aria-selected', k === t);
  }

  const closeProfile = () => { if (profEl) profEl.remove(); profEl = profDraw = null; };
  const leaveChat = () => { closeProfile(); offAway(); dropRecording(); stopVoice(); S.chat = null; msgs = null; poll = async () => {}; };
  const close = () => { leaveChat(); page.classList.remove('in-chat'); thread.replaceChildren(blank()); draw(); };

  const person = (user, sub, actions = [], onclick, live, on) => el(onclick ? 'button' : 'div', { class: 'ms-row' + (on ? ' on' : ''), type: onclick ? 'button' : null, onclick },
    avatar(user, live), el('span', { class: 'ms-who' }, el('b', {}, user.username), sub ? el('small', {}, sub) : null), ...actions);
  const respond = async (id, accept) => { try { await api('friends/respond', 'POST', { id, accept }); refreshFriends(); } catch (x) { toast(x.message); } };

  /* small modal used by Report and Block; build(done) returns the body nodes */
  function pop(title, text, build) {
    const d = el('dialog', { class: 'lp-pop ms-pop', 'aria-label': title }), done = () => { d.close(); d.remove(); };
    d.append(el('h2', {}, title), text ? el('p', {}, text) : '', ...build(done));
    d.addEventListener('cancel', () => d.remove());
    document.body.append(d); d.showModal();
  }
  const cancelBtn = done => el('button', { class: 'lp-pop-no', type: 'button', onclick: done }, 'Cancel');

  function blockDialog(f) {
    pop(`Block ${f.username}?`, 'You will be removed from each other\u2019s friends, and they will not be able to message you or see your location. You can unblock them later by searching their username under Friends.', done => {
      const err = el('p', { class: 'ferr', role: 'alert' });
      const go = el('button', { class: 'btn block danger', type: 'button', onclick: async () => {
        go.disabled = true;
        try { await api('block', 'POST', { id: f.id, block: true }); done(); close(); toast(f.username + ' is blocked.'); refreshFriends(); }
        catch (x) { err.textContent = x.message; go.disabled = false; }
      } }, 'Block');
      return [err, go, cancelBtn(done)];
    });
  }

  function reportDialog(f) {
    pop('Report ' + f.username, 'Tell us what is wrong. Your report is private and they will not be told.', done => {
      let pick = null;
      const opts = REASONS.map(r => el('button', { class: 'ms-opt', type: 'button', 'aria-pressed': 'false', onclick: e => {
        pick = r; go.disabled = false;
        opts.forEach(b => { const on = b === e.currentTarget; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
      } }, r));
      const note = el('textarea', { rows: 3, maxlength: 300, placeholder: 'Add details (optional)', 'aria-label': 'Details' });
      const err = el('p', { class: 'ferr', role: 'alert' });
      const go = el('button', { class: 'btn block', type: 'button', disabled: true, onclick: async () => {
        go.disabled = true;
        try { await api('report', 'POST', { id: f.id, reason: pick, details: note.value.trim() }); done(); toast('Report sent. Thank you.'); }
        catch (x) { err.textContent = x.message; go.disabled = false; }
      } }, 'Send report');
      return [el('div', { class: 'ms-opts' }, ...opts), note, err, go, cancelBtn(done)];
    });
  }

  /* a friend's profile page: photo, username and live location, drawn over the open chat */
  function showProfile(id) {
    closeProfile();
    let key = '', addr = '';
    const body = el('div', { class: 'ms-pbody' });
    profEl = el('div', { class: 'ms-prof', role: 'dialog', 'aria-label': 'Profile' },
      el('header', { class: 'ms-pbar' }, iconBtn('back', 'Back to chat', closeProfile), el('b', {}, 'Profile')), body);
    thread.append(profEl);
    profDraw = () => {
      const f = S.friends.find(x => x.id === id); if (!f) return closeProfile();
      const live = isLiveChat(f), has = f.lat != null && f.loc_at, k = has ? f.lat + ',' + f.lng : '';
      if (k !== key) { key = k; addr = ''; if (has) geocode({ lat: +f.lat, lng: +f.lng }).then(g => { if (key !== k || !g) return; addr = [g.street, g.area || g.city].filter(Boolean).join(', '); profDraw && profDraw(); }); }
      body.replaceChildren(
        el('span', { class: 'ms-pav' + (live ? ' live' : '') }, avatarEl(f)),
        el('h2', {}, '@' + f.username),
        el('div', { class: 'ms-ploc' },
          el('span', { class: 'k' }, 'Live location'),
          el('b', { class: live ? 'on' : '' }, live ? el('i', { class: 'ms-pulse' }) : '', status(f)),
          has ? el('p', {}, addr || 'Finding the address\u2026', el('small', {}, `${(+f.lat).toFixed(5)}, ${(+f.lng).toFixed(5)}`)) : el('p', {}, 'This friend is not sharing their location right now.'),
          has ? el('button', { class: 'btn sm', type: 'button', onclick: () => { S.focusFriend = id; showWorld(); } }, 'See on map ', icon('out', 16)) : ''));
    };
    profDraw();
  }

  function draw() {
    const unread = S.friends.reduce((n, f) => n + (f.unread && f.id !== S.chat ? f.unread : 0), 0);
    const count = (label, n) => [label, n ? el('i', { class: 'ms-count' }, n > 99 ? '99+' : String(n)) : ''];
    tabs.chats.replaceChildren(...count('Chats', unread));
    tabs.people.replaceChildren(...count('Friends', S.incoming.length));
    const badge = page.querySelector('[data-badge="chats"]');
    if (badge) { const n = unread + S.incoming.length; badge.hidden = !n; badge.textContent = n > 9 ? '9+' : n; }

    const sorted = [...S.friends].sort((a, b) => (b.unread || 0) - (a.unread || 0) || new Date(b.last?.created_at || 0) - new Date(a.last?.created_at || 0));
    chatList.replaceChildren(...(sorted.length ? sorted.map(f => {
      const n = f.id === S.chat ? 0 : f.unread;
      return person(f, preview(f, S.me.id), n ? [el('i', { class: 'ms-count' }, String(n))] : [], () => open(f.id), isLiveChat(f), f.id === S.chat);
    }) : [el('div', { class: 'ms-none' }, el('p', {}, 'No chats yet. Add a friend to start one.'), el('button', { class: 'btn sm', type: 'button', onclick: () => { setTab('people'); search.focus(); } }, 'Find friends'))]));

    reqs.replaceChildren(...(S.incoming.length ? [el('h2', {}, 'Friend requests'), ...S.incoming.map(r => person(r, 'Wants to be your friend', [
      el('button', { class: 'btn sm', type: 'button', onclick: () => respond(r.id, true) }, 'Accept'),
      iconBtn('close', 'Decline ' + r.username, () => respond(r.id, false))]))] : []));
    friends.replaceChildren(el('h2', {}, `Friends (${S.friends.length})`), ...(S.friends.length
      ? S.friends.map(f => person(f, status(f), [iconBtn('chats', 'Message ' + f.username, () => { setTab('chats'); open(f.id); })], null, isLiveChat(f)))
      : [el('p', { class: 'ms-none' }, 'Search a username above to add your first friend.')]));

    const f = S.friends.find(x => x.id === S.chat);
    if (f && headStatus) { headStatus.textContent = status(f); headAv.classList.toggle('live', isLiveChat(f)); }
    if (profDraw) profDraw();
  }

  let searchTimer;
  search.oninput = () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(async () => {
      const q = search.value.trim();
      if (!q) return found.replaceChildren();
      try {
        const r = await api('users?q=' + encodeURIComponent(q));
        if (q !== search.value.trim()) return;
        found.replaceChildren(...(r.length ? r.map(u => {
          const fr = S.friends.some(f => f.id === u.id), out = S.outgoing.some(o => o.username === u.username), inc = S.incoming.find(o => o.username === u.username);
          return person(u, null, [el('button', { class: 'btn sm', type: 'button', disabled: !u.blocked && (fr || out), onclick: async () => {
            try { if (u.blocked) { await api('block', 'POST', { id: u.id, block: false }); toast(u.username + ' is unblocked.'); return search.oninput(); } if (inc) await api('friends/respond', 'POST', { id: inc.id, accept: true }); else await api('friends/request', 'POST', { id: u.id }); search.value = ''; found.replaceChildren(); await refreshFriends(); } catch (x) { toast(x.message); }
          } }, u.blocked ? 'Unblock' : fr ? 'Friends' : out ? 'Sent' : inc ? 'Accept' : 'Add')]);
        }) : [el('p', { class: 'ms-none' }, 'No one by that name.')]));
      } catch (x) { toast(x.message); }
    }, 250);
  };

  function mediaNode(m, scroll) {
    const box = el('div', { class: 'ms-media' }, el('small', {}, m.kind === 'image' ? 'Loading photo\u2026' : 'Loading voice note\u2026'));
    if (!mediaCache.has(m.media_id)) mediaCache.set(m.media_id, api('media?id=' + m.media_id));
    mediaCache.get(m.media_id).then(d => {
      const src = `data:${d.mime};base64,${d.data}`;
      box.replaceChildren(m.kind === 'image' ? el('button', { class: 'ms-imgbtn', type: 'button', 'aria-label': 'View photo', onclick: () => viewPhoto(src) }, el('img', { src, alt: 'Photo', onload: scroll })) : voiceNote(src));
    }).catch(() => { mediaCache.delete(m.media_id); box.textContent = 'Could not load this.'; });
    return box;
  }

  function open(id) {
    const f = S.friends.find(x => x.id === id); if (!f) return;
    leaveChat();
    S.chat = id; S.last = 0;
    let day = '', lastFrom = null, stick = true, busy = false;
    const log = el('div', { class: 'ms-log', role: 'log' });
    msgs = log;
    const toBottom = () => { if (stick) log.scrollTop = log.scrollHeight; };
    log.onscroll = () => { stick = log.scrollHeight - log.scrollTop - log.clientHeight < 80; };
    const empty = el('p', { class: 'ms-hello' }, `No messages yet. Say hello to ${f.username}.`);

    const add = m => {
      empty.remove();
      const d = dayLabel(m.created_at);
      if (d !== day) { day = d; lastFrom = null; log.append(el('div', { class: 'ms-day' }, d)); }
      const media = m.kind === 'image' || m.kind === 'audio';
      log.append(el('div', { class: `ms-msg ${m.from_id === S.me.id ? 'mine' : 'theirs'} ${m.kind || 'text'}${lastFrom === m.from_id ? ' cont' : ''}` },
        media ? mediaNode(m, toBottom) : el('span', { class: 'ms-text' }, m.body),
        el('time', { datetime: m.created_at }, new Date(m.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }))));
      lastFrom = m.from_id;
    };

    poll = async () => {
      if (busy || msgs !== log) return;
      busy = true;
      try {
        const d = await api(`messages?with=${id}&after=${S.last}`);
        if (msgs !== log) return;
        const fresh = d.filter(m => m.id > S.last);
        fresh.forEach(m => { S.last = m.id; add(m); });
        if (!S.last && !empty.isConnected) log.append(empty);
        if (fresh.length) toBottom();
      } catch {} finally { busy = false; }
    };

    const sendMedia = async (blob, mime) => { try { await api('messages', 'POST', { to: id, media: { mime, data: await b64(blob) } }); stick = true; poll().then(refreshFriends); } catch (x) { toast(x.message); } };

    /* composer: mic while the box is empty, send arrow once there is text */
    const inp = el('input', { class: 'ms-input', placeholder: 'Message', maxlength: 1000, autocomplete: 'off', enterkeyhint: 'send', 'aria-label': 'Message' });
    const file = el('input', { type: 'file', accept: 'image/*', hidden: true, onchange: async e => { const p = e.target.files[0]; e.target.value = ''; if (!p) return; try { sendMedia(await shrink(p), 'image/jpeg'); } catch { toast('That photo cannot be sent.'); } } });
    const mic = iconBtn('mic', 'Record a voice note', () => record(), 'ms-round');
    const send = iconBtn('send', 'Send message', null, 'ms-round', 'submit');
    const sync = () => { const has = !!inp.value.trim(); send.hidden = !has; mic.hidden = has; };
    inp.oninput = sync; sync();

    const elapsed = el('span', { class: 'ms-elapsed' }, '0:00');
    const recBar = el('div', { class: 'ms-rec', hidden: true },
      iconBtn('trash', 'Discard recording', () => finish(false)),
      el('i', { class: 'ms-dot' }), elapsed, el('span', { class: 'ms-hint' }, 'Recording'),
      iconBtn('send', 'Send voice note', () => finish(true), 'ms-round'));

    const form = el('form', { class: 'ms-compose', onsubmit: async e => {
      e.preventDefault(); const t = inp.value.trim(); if (!t) return; inp.value = ''; sync();
      try { await api('messages', 'POST', { to: id, body: t }); stick = true; poll().then(refreshFriends); } catch (x) { toast(x.message); inp.value = t; sync(); }
    } }, el('div', { class: 'ms-pill' }, iconBtn('image', 'Send a photo', () => file.click()), file, inp), mic, send);

    let rec = null, asking = false, tick;
    const finish = keep => { if (!rec) return; rec.keep = keep; if (rec.state !== 'inactive') rec.stop(); };
    dropRecording = () => finish(false);
    async function record() {
      if (rec || asking) return;
      if (!navigator.mediaDevices || !window.MediaRecorder) return toast('Voice notes are not supported on this browser.');
      asking = true;
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        const off = () => stream.getTracks().forEach(t => t.stop());
        if (msgs !== log) return off();
        stopVoice();
        const chunks = [], mime = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg'].find(t => MediaRecorder.isTypeSupported(t)) || '';
        const r = new MediaRecorder(stream, mime ? { mimeType: mime } : {});
        r.ondataavailable = e => chunks.push(e.data);
        r.onstop = () => {
          clearInterval(tick); off(); rec = null; recBar.hidden = true; form.hidden = false;
          const type = (mime || 'audio/webm').split(';')[0], blob = new Blob(chunks, { type });
          if (r.keep !== false && blob.size > 1500) sendMedia(blob, type);
        };
        r.start(); rec = r;
        const began = Date.now(); elapsed.textContent = '0:00';
        tick = setInterval(() => { const s = (Date.now() - began) / 1000; elapsed.textContent = clock(s); if (s >= 60) finish(true); }, 250);
        form.hidden = true; recBar.hidden = false;
      } catch { toast('Allow microphone access to send voice notes.'); } finally { asking = false; }
    }

    headStatus = el('small', {}, status(f)); headAv = avatar(f, isLiveChat(f));
    const item = (name, label, onclick, cls = '') => el('button', { class: cls, type: 'button', role: 'menuitem', onclick: () => { menu.hidden = true; onclick(); } }, icon(name, 18), label);
    const menu = el('div', { class: 'ms-menu', role: 'menu', hidden: true }, item('flag', 'Report user', () => reportDialog(f)), item('block', 'Block user', () => blockDialog(f), 'danger'));
    const more = iconBtn('more', 'More options', e => { e.stopPropagation(); menu.hidden = !menu.hidden; more.setAttribute('aria-expanded', !menu.hidden); }, 'ms-more');
    more.setAttribute('aria-haspopup', 'menu');
    const away = e => { if (!menu.hidden && !menu.contains(e.target)) menu.hidden = true; };
    document.addEventListener('click', away); offAway = () => document.removeEventListener('click', away);
    thread.replaceChildren(
      el('header', { class: 'ms-chathead' }, iconBtn('back', 'Back to chats', close, 'ms-back'),
        el('button', { class: 'ms-avbtn', type: 'button', 'aria-label': `View ${f.username}\u2019s profile`, onclick: () => showProfile(id) }, headAv),
        el('span', { class: 'ms-who' }, el('b', {}, f.username), headStatus), more, menu),
      log, form, recBar);
    page.classList.add('in-chat');
    draw(); poll().then(refreshFriends);
  }

  document.querySelector('#app').replaceChildren(page);
  S.onFriends = draw;
  setTab(tab); draw();
  every(() => poll(), 2500);
  if (S.chat && S.friends.some(f => f.id === S.chat)) open(S.chat); else S.chat = null;
  refreshFriends();

  return () => { closeProfile(); offAway(); dropRecording(); stopVoice(); msgs = null; };
}
