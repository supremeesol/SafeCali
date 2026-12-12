/* Messages: chats and people in one list, with the open conversation beside it (or full screen on phones). */
import { el, html, ago, toast } from '../lib/dom.js';
import { svg } from '../lib/icons.js';
import { dockNode } from '../lib/dock.js';
import { voiceNote, stopVoice, clock } from '../lib/voice.js';
import { avatarEl } from '../lib/avatar.js';
import { viewPhoto } from '../lib/photos.js';
import { geocode } from '../lib/geo.js';

const mediaCache = new Map();
const b64 = blob => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1]); r.onerror = rej; r.readAsDataURL(blob); });
async function shrink(file) {
  const bmp = await createImageBitmap(file), s = Math.min(1, 1280 / Math.max(bmp.width, bmp.height)), c = document.createElement('canvas');
  c.width = Math.round(bmp.width * s); c.height = Math.round(bmp.height * s); c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  return new Promise(r => c.toBlob(r, 'image/jpeg', .8));
}

const icon = (name, size = 22) => html('span', 'ms-ic', svg(name, size));
const iconBtn = (name, label, onclick, cls = '', type = 'button') => el('button', { class: 'ms-btn ' + cls, type, 'aria-label': label, title: label, onclick }, icon(name));
const isLive = f => f.loc_at && Date.now() - new Date(f.loc_at) < 12e4;
const status = f => f.loc_at ? (isLive(f) ? 'Sharing live location' : 'Location seen ' + ago(f.loc_at)) : 'Not sharing location';
const avatar = (user, live) => el('span', { class: 'ms-av' + (live ? ' live' : '') }, avatarEl(user));
const REASONS = ['Harassment or bullying', 'Spam or scam', 'Inappropriate photos or messages', 'Fake account or impersonation', 'Other'];
const preview = (f, me) => { const l = f.last; if (!l) return 'No messages yet'; return (l.from_id === me ? 'You: ' : '') + (l.kind === 'image' ? 'Photo' : l.kind === 'audio' ? 'Voice note' : l.body); };
const dayLabel = d => {
  const days = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(d).setHours(0, 0, 0, 0)) / 864e5);
  return days === 0 ? 'Today' : days === 1 ? 'Yesterday' : new Date(d).toLocaleDateString([], { day: 'numeric', month: 'long' });
};

/* Returns a cleanup function that releases the microphone and any playing audio. */
export function renderMessages(ctx, tab = 'chats') {
  const { S, api, every, refreshFriends, startShare, stopShare, showWorld, logout } = ctx;
  let msgs, headStatus, headAv, profDraw = null, profEl = null, offAway = () => {}, poll = async () => {}, dropRecording = () => {};

  const header = el('header', { class: 'ms-head' },
    iconBtn('back', 'Back to the map', () => showWorld()),
    el('h1', { class: 'ms-who' }, 'Messages', el('small', {}, '@' + S.me.username)),
    iconBtn('logout', 'Log out', logout));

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
      const live = isLive(f), has = f.lat != null && f.loc_at, k = has ? f.lat + ',' + f.lng : '';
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
      return person(f, preview(f, S.me.id), n ? [el('i', { class: 'ms-count' }, String(n))] : [], () => open(f.id), isLive(f), f.id === S.chat);
    }) : [el('div', { class: 'ms-none' }, el('p', {}, 'No chats yet. Add a friend to start one.'), el('button', { class: 'btn sm', type: 'button', onclick: () => { setTab('people'); search.focus(); } }, 'Find friends'))]));

    reqs.replaceChildren(...(S.incoming.length ? [el('h2', {}, 'Friend requests'), ...S.incoming.map(r => person(r, 'Wants to be your friend', [
      el('button', { class: 'btn sm', type: 'button', onclick: () => respond(r.id, true) }, 'Accept'),
      iconBtn('close', 'Decline ' + r.username, () => respond(r.id, false))]))] : []));
    friends.replaceChildren(el('h2', {}, `Friends (${S.friends.length})`), ...(S.friends.length
      ? S.friends.map(f => person(f, status(f), [iconBtn('chats', 'Message ' + f.username, () => { setTab('chats'); open(f.id); })], null, isLive(f)))
      : [el('p', { class: 'ms-none' }, 'Search a username above to add your first friend.')]));

    const f = S.friends.find(x => x.id === S.chat);
    if (f && headStatus) { headStatus.textContent = status(f); headAv.classList.toggle('live', isLive(f)); }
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

    headStatus = el('small', {}, status(f)); headAv = avatar(f, isLive(f));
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
