/* Landing page. A rounded hero card with a playable beacon, a signal-type ticker, how it works, what's inside, and the join call. */
import { $, el } from '../lib/dom.js';
import { svg, brandHtml } from '../lib/icons.js';
import { reveal, marquee } from '../lib/fx.js';
import { createAuth } from './auth.js';

const KINDS = [['Flood', 'k_flood'], ['Landslide', 'k_landslide'], ['Fire', 'k_fire'], ['Accident', 'k_accident'], ['Medical', 'k_medical'], ['Robbery', 'k_robbery'], ['Other', 'k_emergency']];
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
  const chips = KINDS.map(([k, i]) => `<span class="it">${svg(i, 18, 1.8)}${k}</span>`).join('');
  page.innerHTML = `
    <div class="lp-frame">
      <header class="lp-top">
        <a class="brand" href="/" aria-label="SafeCali home">${brandHtml(30)}</a>
        <nav class="lp-links" aria-label="Sections"><a href="#how">How it works</a><a href="#features">Features</a><a href="#join">Get started</a></nav>
        <div class="lp-navr"><button class="lp-tlogin" type="button" data-m="login"><span>Log in</span>${svg('out', 16, 2.2)}</button><button class="pill sm lp-joinsm" type="button" data-m="register"><span>Join SafeCali</span><i class="pi">${svg('out', 14, 2.2)}</i></button></div>
      </header>

      <section class="lp-hero">
        <div class="lp-hin">
          <p class="lp-hey">Hey Calabar,</p>
          <h1 class="lp-h1">One signal.<br>The whole<br>city <mark>hears.</mark></h1>
          <p class="lp-tagh">In 2026, floods, landslides and fires cost lives in Calabar. SafeCali gives early warning, confirmed reports, and clear steps to take.</p>
          <div class="lp-cta">${pill('', 'Join SafeCali', 'register')}<p class="lp-member">Already a member? <button type="button" data-m="login">Log in</button></p></div>
        </div>
        <ul class="lp-quick" aria-label="What you can do">${QUICK.map(([n, t]) => `<li><span class="k">#${n}</span>${t}</li>`).join('')}</ul>
      </section>

      <section class="lp-ticker" aria-label="Kinds of signal">
        <p class="lp-tlabel">Signals people raise on SafeCali</p>
        <div class="lp-tview"><div class="lp-track" data-track>${chips}${chips}${chips}${chips}</div></div>
      </section>

      <section class="lp-sec" id="how">
        <div class="lp-shead">
          <div>
            <p class="lp-label" data-r>How it works</p>
            <h2 class="lp-h2" data-r>Raise it. Share it. Stay connected.</h2>
          </div>
          <div class="lp-side" data-r>
            <p class="lp-lede">Raise a signal and people within 15 km see it on the live map, confirm it, and know what to do.</p>
            <p class="lp-mute">Built so nothing has to be learned in the middle of a crisis.</p>
            ${pill('acc', 'Join SafeCali', 'register')}
          </div>
        </div>
        <ol class="lp-steps">${STEPS.map(([n, t, p, tag]) => `<li class="step" data-r><span class="n">${n}</span><h3>${t}</h3><p>${p}</p><span class="tg">${tag}</span></li>`).join('')}</ol>
      </section>

      <section class="lp-sec alt" id="features">
        <div class="lp-split">
          <div class="lp-split-l" data-r>
            <p class="lp-label">What is inside</p>
            <h2 class="lp-h2">Built for the worst day</h2>
            <p class="lp-lede">One map. Seven kinds of signal, floods and landslides first. You stay in control of who sees you, and when.</p>
          </div>
          <ul class="lp-flist">${FEATS.map(([i, t, p], n) => `<li data-r><span class="fi">${svg(i, 22, 1.7)}</span><div><h3>${t}</h3><p>${p}</p></div><span class="fn">#0${n + 1}</span></li>`).join('')}</ul>
        </div>
      </section>

      <section class="lp-sec tight" id="join">
        <div class="lp-end" data-r>
          <h2 class="lp-giant">Be the signal.</h2>
          <p class="lp-endp">Free to join. Location sharing stays off until you switch it on.</p>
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
