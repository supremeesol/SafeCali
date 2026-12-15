import './styles/tokens.css';
import './styles/base.css';
import './styles/landing.css';
import './styles/auth.css';
import './styles/world.css';
import './styles/clean-ui.css';
import './styles/community.css';
import './styles/shell.css';
import './styles/trust.css';
import './styles/theme.css';
/* Theme: light unless the person picks dark. */
let theme; try { theme = localStorage.getItem('safecali_theme'); } catch {}
document.documentElement.dataset.theme = theme === 'dark' ? 'dark' : 'light';
import { $, toast } from './lib/dom.js';
import { renderLanding } from './screens/landing.js';
import { createWorld } from './screens/world.js';
import { renderMessages } from './screens/messages.js';
import { locationPopup } from './lib/popup.js';
import { distM } from './lib/geo.js';
import { initAvatars } from './lib/avatar.js';
import { headline, isLive } from './lib/alerts.js';

/* Map: MapLibre GL + OpenFreeMap (OpenStreetMap data). No API key or billing needed. */
const MAP_STYLE = import.meta.env.VITE_MAP_STYLE || 'https://tiles.openfreemap.org/styles/liberty';

const S = { token: null, me: null, friends: [], incoming: [], outgoing: [], view: 'world', chat: null, last: 0, sharing: false, track: null, mePos: null, lastPost: 0, timers: [], fi: null, onFriends: null, onMe: null, shareBox: null, alerts: [], seen: new Set(), polled: false, alertsOn: false, ai: null, pos: null, onAlerts: null };
try { S.token = localStorage.getItem('safecali_token'); } catch {}
const every = (f, ms) => S.timers.push(setInterval(f, ms));
const clearTimers = () => { S.timers.forEach(clearInterval); S.timers = []; };

const GENERIC = 'Something went wrong. Please try again.';
const PUBLIC = ['login', 'register', 'forgot', 'reset']; // no token sent, and a 401 here is not an expired session
async function api(path, method = 'GET', body) {
  const token = PUBLIC.includes(path) ? null : S.token;
  let r;
  try { r = await fetch('/api/' + path.replace(/^(friends|location|alerts)\//, '$1-'), { method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) }, body: body ? JSON.stringify(body) : undefined }); }
  catch (e) { console.warn('[api] network', path, e); throw new Error('Could not connect. Check your internet and try again.'); }
  let d = {}; try { d = await r.json(); } catch { if (!r.ok) console.error('[api] non-JSON reply', r.status, path); }
  if (r.status === 401 && token) { logout(); throw new Error('Session ended. Log in again.'); }
  if (!r.ok) {
    if (r.status >= 500 || !d.error) { console.error('[api] error', r.status, path, d.error || ''); throw new Error(GENERIC); }
    throw new Error(d.error);
  }
  return d;
}

initAvatars(api);

/* auth: the landing page owns the log in / join overlay */
/* The reset email links to /?reset=TOKEN. Read it once, then remove it from the address bar so it does not linger in history or referrers. */
let RESET = null;
try { const u = new URL(location.href); RESET = u.searchParams.get('reset'); if (RESET) { u.searchParams.delete('reset'); history.replaceState(null, '', u.pathname + u.search + u.hash); } } catch {}
const renderAuth = () => renderLanding({
  resetToken: RESET,
  forgot: email => api('forgot', 'POST', { email }),
  reset: async (token, password) => { const d = await api('reset', 'POST', { token, password }); RESET = null; S.token = d.token; try { localStorage.setItem('safecali_token', d.token); } catch {} document.body.style.overflow = ''; toast('Password updated. You are logged in.'); return boot(); },
  submit: async (mode, username, password, email) => {
  S.locP = requestLocation(); // runs inside the tap, so the browser shows its location prompt right after log in / sign up
  const d = await api(mode, 'POST', mode === 'register' ? { username, password, email } : { username, password });
  S.token = d.token; try { localStorage.setItem('safecali_token', d.token); } catch {}
  document.body.style.overflow = '';
  return boot();
} });

async function boot() {
  if (!S.token || RESET) return renderAuth(); // a reset link wins over a saved session
  try { S.me = await api('me'); } catch (e) { renderAuth(); return toast(e.message); }
  refreshFriends(); clearInterval(S.fi); S.fi = setInterval(refreshFriends, 6000);
  showWorld();
  if (S.me.share_loc) startShare();
  let off = false; try { off = localStorage.getItem('safecali_alerts') === '0'; } catch {}
  if (!off) startAlerts();
}

/* Map-first app with one focused Messages page. */
function leaveWorld() {
  if (S.leaveMessages) { S.leaveMessages(); S.leaveMessages = null; }
  if (S.world) { S.world.destroy(); S.world = null; }
  document.body.classList.remove('in-world');
}
function showWorld(openDock = null) {
  clearTimers(); if (S.off) { S.off(); S.off = null; }
  S.onFriends = S.onMe = S.onAlerts = null; S.shareBox = null;
  S.view = 'world';
  const w = createWorld({
    S, api, loadMaps, getML: () => ML, newMap, getPos, requestLocation, ring,
    pollAlerts, startAlerts, stopAlerts, startShare, stopShare, logout,
    openFriends: () => openMessages('people'), openChats: () => openMessages('chats')
  });
  S.world = w;
  document.body.classList.add('in-world');
  $('#app').replaceChildren(w.node);
  w.start();
  if (typeof openDock === 'string') w.openDock(openDock);
}

function logout() {
  leaveWorld(); stopShare(true); stopTrack(); clearTimers(); clearInterval(S.fi); clearInterval(S.ai); S.alertsOn = false; S.alerts = []; S.polled = false; S.seen = new Set();
  try { localStorage.removeItem('safecali_token'); } catch {}
  S.token = null; S.me = null; S.chat = null; S.friends = []; S.incoming = []; S.outgoing = []; S.view = 'world';
  renderAuth();
}

function openMessages(tab) {
  leaveWorld(); clearTimers();
  S.view = 'chats'; S.onFriends = S.onMe = S.onAlerts = null; S.shareBox = null;
  S.leaveMessages = renderMessages({ S, api, every, refreshFriends, startShare, stopShare, showWorld, logout }, tab);
}

async function refreshFriends() {
  try {
    Object.assign(S, await api('friends'));
    if (S.onFriends) S.onFriends();
  } catch {}
}

/* maps */
let mapsP, ML;
const MAP_OFF = 'The map is not available right now.';
const loadMaps = () => (mapsP ||= (async () => {
  let m;
  try { [m] = await Promise.all([import('maplibre-gl'), import('maplibre-gl/dist/maplibre-gl.css')]); }
  catch (e) { console.warn('[map] could not load', e); throw new Error(MAP_OFF); }
  ML = m.default || m;
})().catch(e => { mapsP = null; throw e; }));

const ll = p => [p.lng, p.lat];
const newMap = (container, center, zoom, preview, bare) => {
  const m = new ML.Map({ container, style: MAP_STYLE, center: ll(center), zoom, maxZoom: 19, attributionControl: false, interactive: !preview });
  if (!preview && !bare) m.addControl(new ML.NavigationControl({ showCompass: false }), 'top-right');
  m.getContainer().classList.add('dark-map'); // dark theme is applied with a CSS filter on the basemap canvas (see world.css)
  m.on('error', e => {
    const err = (e && e.error) || e || {};
    console.error('[map] error:', String(err.message || ''), err.status || '', err.url || '');
  });
  return m;
};
const ring = (p, km = 5, n = 64) => {
  const c = [];
  for (let i = 0; i <= n; i++) {
    const a = 2 * Math.PI * i / n;
    c.push([p.lng + km / (111.32 * Math.cos(p.lat * Math.PI / 180)) * Math.cos(a), p.lat + km / 111.32 * Math.sin(a)]);
  }
  return { type: 'Feature', geometry: { type: 'Polygon', coordinates: [c] } };
};

/* ---------- location ----------
   Phones usually return a coarse Wi-Fi/cell fix first and refine it to GPS a few seconds later. One long-lived watch keeps S.pos on the
   best recent fix (with its accuracy in metres) instead of trusting the first reading, and a much worse fix right after a good one is
   treated as noise, not as the person moving. */
const GOOD_ACC = 25; // metres: good enough to stop waiting
const toPos = g => ({ lat: g.coords.latitude, lng: g.coords.longitude, acc: g.coords.accuracy, t: Date.now() });
function takeFix(p) {
  const c = S.pos;
  if (c && Date.now() - c.t < 20000 && p.acc > c.acc * 2 && p.acc > 50 && distM(c, p) < c.acc + p.acc) return false;
  S.pos = p; return true;
}
let lastMe = 0;
function startTrack() {
  if (S.track != null || !navigator.geolocation || !window.isSecureContext) return;
  S.track = navigator.geolocation.watchPosition(g => {
    if (!takeFix(toPos(g))) return;
    if (S.sharing) {
      S.mePos = { ...S.pos };
      if (Date.now() - S.lastPost > 15000) { S.lastPost = Date.now(); api('location', 'POST', { lat: S.pos.lat, lng: S.pos.lng }).catch(() => {}); }
    }
    if (S.onMe && Date.now() - lastMe > 2500) { lastMe = Date.now(); S.onMe(); }
  }, e => {
    if (e.code !== 1) return; // timeouts and "unavailable" are temporary: the watch keeps going
    stopTrack();
    if (S.sharing) { stopShare(true); locationPopup('denied', startShare); }
  }, { enableHighAccuracy: true, maximumAge: 0, timeout: 30000 });
}
function stopTrack() { if (S.track != null) { navigator.geolocation.clearWatch(S.track); S.track = null; } }

function startShare() {
  if (!navigator.geolocation || !window.isSecureContext) { locationPopup(window.isSecureContext ? 'unsupported' : 'insecure'); if (S.shareBox) S.shareBox.checked = false; return; }
  if (S.sharing) return;
  S.sharing = true; S.lastPost = 0;
  if (S.pos) { S.mePos = { ...S.pos }; S.lastPost = Date.now(); api('location', 'POST', { lat: S.pos.lat, lng: S.pos.lng }).catch(() => {}); }
  startTrack();
  if (S.onMe) S.onMe();
}
function stopShare(server) {
  S.sharing = false;
  S.mePos = null; if (S.shareBox) S.shareBox.checked = false;
  if (server && S.token) api('location/off', 'POST', {}).catch(() => {});
  if (S.onMe) S.onMe();
}

/* Called straight from a tap so the browser shows its location permission prompt.
   Waits (up to 15 s) for a fix that is accurate to GOOD_ACC metres, and settles for the best one it saw. One request at a time. */
let locBusy = null;
const requestLocation = () => {
  if (!navigator.geolocation) return Promise.resolve({ err: 'unsupported' });
  if (!window.isSecureContext) return Promise.resolve({ err: 'insecure' });
  if (locBusy) return locBusy;
  return locBusy = new Promise(res => {
    let best = null, done = false, id = null, tm = null;
    const finish = r => {
      if (done) return; done = true; clearTimeout(tm);
      if (id != null) navigator.geolocation.clearWatch(id);
      locBusy = null;
      if (r.pos) { takeFix(r.pos); r.pos = S.pos; startTrack(); }
      res(r);
    };
    tm = setTimeout(() => finish(best ? { pos: best } : { err: 'timeout' }), 15000);
    id = navigator.geolocation.watchPosition(
      g => { const p = toPos(g); if (!best || p.acc <= best.acc) best = p; if (p.acc <= GOOD_ACC) finish({ pos: best }); },
      e => finish(best ? { pos: best } : { err: e.code === 1 ? 'denied' : e.code === 3 ? 'timeout' : 'unavailable' }),
      { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 });
  });
};

/* emergency and alerts: use the live fix if there is one, otherwise ask for a fresh one */
const getPos = () => new Promise(res => {
  const p = S.mePos || S.pos;
  if (p && Date.now() - p.t < (S.track != null ? 6e4 : 3e4)) return res(p);
  if (S.locP) { const lp = S.locP; S.locP = null; return lp.then(r => res(r.pos || null)); }
  requestLocation().then(r => res(r.pos || (S.pos && Date.now() - S.pos.t < 3e5 ? S.pos : null)));
});

async function pollAlerts() {
  if (!S.token) return;
  const p = await Promise.race([getPos(), new Promise(r => setTimeout(r, 4000, null))]); // only people within 15 km get an alert, so the server needs your position
  try {
    S.alerts = await api('alerts' + (p ? `?lat=${p.lat}&lng=${p.lng}` : ''));
    const fresh = S.alerts.filter(a => !a.mine && isLive(a) && !S.seen.has(a.id));
    S.alerts.forEach(a => S.seen.add(a.id));
    if (fresh.length && S.polled && S.alertsOn) notifyAlert(fresh[0]);
    S.polled = true;
    if (S.onAlerts) S.onAlerts();
  } catch {}
}
function notifyAlert(a) {
  const t = (a.kind === 'emergency' ? 'Alert' : headline(a.kind) + ' alert') + (a.km == null ? '' : ` (${Number(a.km).toFixed(1)} km from you)`) + (a.status === 'confirmed' ? ', confirmed' : ', not yet confirmed');
  toast(t); if (navigator.vibrate) navigator.vibrate([400, 150, 400, 150, 400]);
  try { if (window.Notification && Notification.permission === 'granted') new Notification(t, { body: a.note || 'Open SafeCali to see where.' }); } catch {}
}
function startAlerts(ask) {
  if (S.alertsOn) return; S.alertsOn = true;
  try { localStorage.removeItem('safecali_alerts'); } catch {}
  if (ask) try { if (window.Notification && Notification.permission === 'default') Notification.requestPermission(); } catch {}
  pollAlerts(); S.ai = setInterval(pollAlerts, 15000);
}
function stopAlerts() {
  S.alertsOn = false; clearInterval(S.ai);
  try { localStorage.setItem('safecali_alerts', '0'); } catch {}
}

boot();
