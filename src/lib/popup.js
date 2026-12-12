/* Location pop-up: explains why location is needed and offers a retry. */
import { el, html } from './dom.js';
import { svg } from './icons.js';

const COPY = {
  denied: ['Location is blocked', 'Open your browser\u2019s site settings, allow Location for SafeCali, then try again.'],
  insecure: ['Secure connection needed', 'Location only works when SafeCali is opened over https.'],
  unsupported: ['Location not supported', 'This browser cannot share your location. Try another browser.'],
  timeout: ['We couldn\u2019t find you', 'Check that location is on for your device, then try again.']
};

export function locationPopup(code, retry) {
  if (document.querySelector('.lp-pop')) return;
  const [title, text] = COPY[code] || COPY.timeout;
  const d = el('dialog', { class: 'lp-pop', 'aria-label': title });
  const close = () => { d.close(); d.remove(); };
  d.append(html('span', 'lp-pop-ic', svg('pin', 28)), el('h2', {}, title), el('p', {}, text),
    retry && code !== 'unsupported' && code !== 'insecure' ? el('button', { class: 'btn block', type: 'button', onclick: () => { close(); retry(); } }, 'Try again') : '',
    el('button', { class: 'lp-pop-no', type: 'button', onclick: close }, 'Not now'));
  d.addEventListener('cancel', () => d.remove());
  document.body.append(d); d.showModal();
}
