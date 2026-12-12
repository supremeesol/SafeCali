/* World screen: the live map, the instrument-panel HUD, and the whole alert flow.
   Raise a signal (slide to send), see live signals, react to incoming ones. main.js hands in everything it owns via `ctx`. */
import { el, html, ago, toast } from '../lib/dom.js';
import { svg, brandHtml } from '../lib/icons.js';
import { dockHtml } from '../lib/dock.js';
import { toJpeg, alertPhotos } from '../lib/photos.js';
import { slideButton } from '../lib/slide.js';
import { locationPopup } from '../lib/popup.js';
import { avatarEl, squareJpeg } from '../lib/avatar.js';
import { geocode } from '../lib/geo.js';
import { emergencyNumbers } from '../lib/emergency.js';

const CALABAR = { lat: 4.9517, lng: 8.322 };
const NOTE_MAX = 140; // server limit (str(b.note, 140))
const KINDS = [['fire', 'Fire'], ['accident', 'Accident'], ['medical', 'Medical'], ['robbery', 'Robbery'], ['assault', 'Assault'], ['flood', 'Flood'], ['unsafe', 'Feel unsafe'], ['emergency', 'Other']];
const KIND_NAME = Object.fromEntries(KINDS);

/* Open-Meteo WMO codes -> [icon, label] */
const wxInfo = (c, day) => c === 0 ? [day ? 'sun' : 'moon', day ? 'Sunny' : 'Clear'] : c <= 2 ? [day ? 'cloudsun' : 'cloudmoon', 'Partly cloudy'] : c === 3 ? ['cloud', 'Overcast']
  : c === 45 || c === 48 ? ['fog', 'Foggy'] : (c >= 51 && c <= 67) || (c >= 80 && c <= 82) ? ['rain', c >= 61 ? 'Rain' : 'Drizzle'] : c >= 95 ? ['storm', 'Thunderstorm'] : ['cloud', 'Cloudy'];
const SCALE_STEPS = [10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000, 50000];

const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const kindName = k => KIND_NAME[k] || 'Other';
const headline = k => k === 'unsafe' ? 'Someone feels unsafe' : k === 'emergency' ? 'Emergency' : kindName(k);
const place = a => a && a.street ? `${a.street}, ${a.city || 'Calabar'}` : null;
const reported = k => k === 'unsafe' ? 'Someone feels unsafe' : k === 'emergency' ? 'Emergency reported' : `${kindName(k)} reported`;
const coords = a => `${Math.abs(+a.lat).toFixed(5)}\u00B0${+a.lat >= 0 ? 'N' : 'S'}, ${Math.abs(+a.lng).toFixed(5)}\u00B0${+a.lng >= 0 ? 'E' : 'W'}`;
const byLine = a => a.mine ? 'Reported by you' : a.author ? `Reported by @${a.author}` : 'Reported by a SafeCali member';
const placeOf = g => g ? [g.street, g.area, g.city].filter((v, i, r) => v && r.indexOf(v) === i).join(', ') : '';
const incomingTitle = (k, street) => street ? `${headline(k)} on ${street}` : headline(k);
const callBtn = (cls = 'ghost') => html('span', 'wd-callwrap', `<a class="${cls} wd-call" href="tel:112">${svg('phone', 16, 2)}<span>Call 112</span></a>`).firstElementChild;

export function createWorld(ctx) {
  const { S, api } = ctx;
  const st = { viewed: null, kind: null, note: '', photos: [], pin: null, panel: null, focus: null, sending: false, min: false, minMine: false };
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
      <div class="cell wd-safety" data-status><span class="k">Status</span><b><i class="d"></i><span data-safe>All clear</span></b></div>
      <button class="wd-me" type="button" data-me aria-haspopup="true" aria-expanded="false" aria-label="Account menu"></button>
    </header>
    <div class="wd-banner" data-banner hidden></div>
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
  const mapIn = q('.wd-mapin'), panel = q('[data-panel]'), banner = q('[data-banner]'), incoming = q('[data-incoming]'), mineCard = q('[data-mine]'), menu = q('[data-menu]'), meBtn = q('[data-me]');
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

  function drawAlertMarks() {
    if (!map) return;
    const list = visibleAlerts(), ids = new Set(list.map(a => a.id));
    Object.keys(marks).forEach(k => { if (!ids.has(+k)) { marks[k].remove(); delete marks[k]; } });
    list.forEach(a => {
      if (marks[a.id]) return;
      const e = el('button', { class: 'wd-alert', type: 'button', title: headline(a.kind), 'aria-label': headline(a.kind) + ' alert', onclick: ev => { ev.stopPropagation(); a.mine ? showMine(a) : openIncoming(a); } }, '!');
      marks[a.id] = putMarker(e, { lat: +a.lat, lng: +a.lng }, { anchor: 'bottom', offset: [0, -4] });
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
      const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${p.lat.toFixed(3)}&longitude=${p.lng.toFixed(3)}&current=temperature_2m,weather_code,is_day&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&forecast_days=7&timezone=auto`);
      if (!r.ok) throw new Error('wx ' + r.status);
      const j = await r.json(), c = j.current; if (destroyed || !c) return;
      wxKey = key; wxAt = Date.now(); wxData = j;
      const [icon, label] = wxInfo(c.weather_code, c.is_day === 1);
      q('[data-wx-i]').innerHTML = svg(icon, 20); q('[data-wx]').dataset.k = icon;
      q('[data-wx-t]').textContent = Math.round(c.temperature_2m) + '\u00B0C'; q('[data-wx-d]').textContent = label;
      if (!wxp.hidden) drawWx();
    } catch { /* keep the placeholder; try again on the next tick */ }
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
    const others = S.alertsOn ? (S.alerts || []).filter(a => !a.mine) : [], warn = others.length > 0;
    q('[data-safe]').textContent = warn ? `${others.length} active` : 'All clear';
    q('[data-status]').classList.toggle('warn', warn);
    const n = (S.friends || []).filter(f => f.lat != null && f.loc_at && Date.now() - new Date(f.loc_at) < 12e4).length;
    q('[data-live]').textContent = n ? `${n} live` : 'None live';
    q('.wd-live').classList.toggle('on', n > 0);
    const unread = (S.friends || []).reduce((s, f) => s + (f.unread || 0), 0);
    const setBadge = (k, v) => { const b = q(`[data-badge="${k}"]`); if (b) { b.hidden = !v; b.textContent = v > 9 ? '9+' : v; } };
    setBadge('signals', others.length); setBadge('chats', unread + (S.incoming || []).length);
  }

  function drawBanner() {
    const others = S.alertsOn ? (S.alerts || []).filter(a => !a.mine) : [], a = others.find(x => !dismissed.has(x.id));
    banner.hidden = !a; node.classList.toggle('has-banner', !!a);
    if (!a) return;
    const more = others.length > 1 ? ` \u00B7 +${others.length - 1} more` : '';
    const sub = el('span', {}, `${a.km == null ? '' : Number(a.km).toFixed(1) + ' km from you \u00B7 '}${cap(ago(a.created_at))}${more}`);
    banner.replaceChildren(
      html('span', 'wd-bi', svg('alert', 22, 2)),
      el('button', { class: 'wd-bt', type: 'button', onclick: () => openIncoming(a) }, el('b', {}, reported(a.kind)), sub),
      html('span', 'wd-go', svg('out', 18, 2.2)),
      el('button', { class: 'wd-bx', type: 'button', 'aria-label': 'Dismiss banner', onclick: () => { dismissed.add(a.id); drawBanner(); layout(); } }, html('span', '', svg('close', 16, 2.2))));
    geocode({ lat: +a.lat, lng: +a.lng }).then(g => { if (g && g.street && banner.contains(sub)) sub.textContent = `${g.street} \u00B7 ${sub.textContent}`; });
  }

  /* ---------- cards ---------- */
  function openIncoming(a) {
    st.panel = null; st.focus = a.id; st.viewed = null; st.min = false;
    const title = el('h3', {}, incomingTitle(a.kind));
    const where = el('p', { class: 'wd-where-line' }, coords(a));
    incoming.replaceChildren(
      el('div', { class: 'wd-ch' }, el('span', { class: 'k sig' }, `Signal / ${ago(a.created_at)}`),
        el('span', { class: 'wd-chb' }, minBtn(() => { st.min = !st.min; layout(); }), el('button', { class: 'wd-x', type: 'button', 'aria-label': 'Close', onclick: closeCards }, html('span', '', svg('close', 18))))),
      title,
      el('p', { class: 'wd-by' }, byLine(a)), where,
      el('p', {}, a.note || 'No details were added.', el('br'), 'Take care if you\u2019re passing through.'),
      alertPhotos(api, a.media_ids) || '',
      el('div', { class: 'wd-acts' },
        el('button', { class: 'btn', type: 'button', onclick: () => { const x = byId(a.id) || a; st.viewed = a.id; closeCards(); fitZone({ lat: +x.lat, lng: +x.lng }, 'none'); } }, 'View on map ', html('span', 'ico', svg('out', 16, 2.2))),
        callBtn()));
    geocode({ lat: +a.lat, lng: +a.lng }).then(g => { if (!g || st.focus !== a.id) return; if (g.street) title.textContent = incomingTitle(a.kind, g.street); const pl = placeOf(g); if (pl) where.textContent = `${pl} \u00B7 ${coords(a)}`; });
    layout(); drawZone(); fitZone({ lat: +a.lat, lng: +a.lng }, 'left');
  }

  const minBtn = onclick => el('button', { class: 'wd-x', type: 'button', 'data-min': '', 'aria-label': 'Minimize', 'aria-expanded': 'true', onclick }, html('span', '', svg('minus', 18)));

  function showMine(a) { st.panel = null; st.focus = null; st.viewed = a.id; layout(); drawZone(); fitZone({ lat: +a.lat, lng: +a.lng }, 'none'); }

  function closeCards() { st.focus = null; layout(); drawZone(); }

  function drawMine() {
    const a = (S.alerts || []).find(x => x.mine);
    if (!a) { mineCard.replaceChildren(); return; }
    const stop = el('button', { class: 'ghost sm danger wd-stop', type: 'button', onclick: async () => {
      stop.disabled = true;
      try { await api('alerts/stop', 'POST', { id: a.id }); S.alerts = S.alerts.filter(x => x.id !== a.id); toast('Signal stopped'); ctx.pollAlerts(); } catch (x) { toast(x.message); stop.disabled = false; }
      onAlerts();
    } }, 'Stop signal');
    mineCard.replaceChildren(
      el('div', { class: 'wd-ch' }, el('span', { class: 'k sig' }, el('i', { class: 'live' }), `Your signal / ${ago(a.created_at)}`), minBtn(() => { st.minMine = !st.minMine; layout(); })),
      el('h3', {}, `${kindName(a.kind)} signal is live`),
      el('p', {}, 'Everyone on SafeCali can see where you are.'),
      alertPhotos(api, a.media_ids) || '',
      el('div', { class: 'wd-acts' }, callBtn('ghost sm'), stop));
  }

  /* what is visible, and where it sits */
  function layout() {
    const idle = !st.panel && !st.focus, mine = (S.alerts || []).some(a => a.mine);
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
      toast('Signal sent. Everyone on SafeCali can see it.'); layout(); await ctx.pollAlerts(); onAlerts();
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
        el('small', { class: 'wd-hint' }, 'Everyone on SafeCali will see this. It does not replace emergency services.')));
    layout(); drawZone(); updateLocRow(); syncSend();
  }

  /* ---------- live signals list ---------- */
  function renderSignals() {
    st.panel = 'signals';
    const list = visibleAlerts().slice().sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
    const items = list.map(a => {
      const loc = el('small', { class: 'sg-loc' }, coords(a));
      const sub = el('small', {}, [a.mine ? 'Yours' : null, a.km == null ? null : Number(a.km).toFixed(1) + ' km away', cap(ago(a.created_at))].filter(Boolean).join(' \u00B7 '));
      const b = el('button', { class: 'sg' + (a.mine ? ' mine' : ''), type: 'button', onclick: () => { closePanel(); a.mine ? showMine(a) : openIncoming(a); } },
        html('span', 'sg-k', svg('k_' + (KIND_NAME[a.kind] ? a.kind : 'emergency'), 22, 1.8)),
        el('span', { class: 'sg-b' }, el('b', {}, headline(a.kind)), sub, el('small', { class: 'sg-by' }, byLine(a)), loc, a.note ? el('em', {}, a.note) : null, a.media_ids?.length ? el('small', {}, `${a.media_ids.length} photo${a.media_ids.length > 1 ? 's' : ''}`) : null),
        html('span', 'sg-go', svg('out', 16, 2)));
      geocode({ lat: +a.lat, lng: +a.lng }).then(g => { if (!g || !b.isConnected) return; if (g.street) b.querySelector('b').textContent = incomingTitle(a.kind, g.street); const pl = placeOf(g); if (pl) loc.textContent = `${pl} \u00B7 ${coords(a)}`; });
      return el('li', {}, b);
    });
    const top = panel.querySelector('.wd-body')?.scrollTop || 0;
    const numsOpen = !!panel.querySelector('.wd-nums')?.open;
    panel.replaceChildren(
      grab(),
      el('header', { class: 'wd-ph' }, el('div', {}, el('span', { class: 'k sig' }, 'Live signals'), el('h2', {}, list.length ? `${list.length} active` : 'All quiet')), closeBtn()),
      el('div', { class: 'wd-body' }, list.length ? el('ul', { class: 'wd-sglist' }, ...items)
        : el('p', { class: 'wd-quiet' }, 'Nothing has been reported in Calabar in the last 6 hours. When someone raises a signal, it shows up here and on the map.'),
        emergencyNumbers(numsOpen)),
      el('div', { class: 'wd-pfoot' }, el('button', { class: 'btn block', type: 'button', onclick: () => togglePanel('send') }, 'Raise a signal'),
      el('small', { class: 'wd-hint' }, S.alertsOn ? 'Signals stay active for 6 hours or until their sender stops them.' : 'Alerts are switched off in your account menu, so only your own signals are shown.')));
    panel.querySelector('.wd-body').scrollTop = top;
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
    if (name === 'send') { renderSend(); fitZone(alertLoc()); } else renderSignals();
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
      el('label', { class: 'wd-sw' }, el('span', {}, 'Share my location with friends'), share),
      el('label', { class: 'wd-sw' }, el('span', {}, 'Show emergency alerts'), al),
      html('span', 'wd-menu-call', `<a href="tel:112">${svg('phone', 16, 2)}<span>Call 112</span></a>`),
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
    const all = S.alerts || [], others = S.alertsOn ? all.filter(a => !a.mine) : [];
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
