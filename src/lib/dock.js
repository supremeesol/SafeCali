/* The bottom dock is shared by the map and the Messages page so the app feels like one place. */
import { svg } from './icons.js';

export const DOCK = [['map', 'Map', 'map'], ['signals', 'Signals', 'signals'], ['alert', 'SOS', null], ['chats', 'Messages', 'chats']];

export const dockHtml = () => DOCK.map(([k, t, ic]) => k === 'alert'
  ? `<button type="button" class="dk dk-sos" data-dock="alert" data-k="alert" aria-pressed="false" aria-label="Raise an alert"><span class="dk-ic">SOS</span><i class="dk-badge" data-badge="alert" hidden></i></button>`
  : `<button type="button" class="dk" data-dock="${k}" data-k="${k}" aria-pressed="false"><span class="dk-ic">${svg(ic, 21)}</span><span class="dk-t">${t}</span><i class="dk-badge${k === 'signals' ? ' red' : ''}" data-badge="${k}" hidden></i></button>`).join('');

export function dockNode(active, onPick) {
  const nav = document.createElement('nav');
  nav.className = 'dock'; nav.setAttribute('aria-label', 'Main');
  nav.innerHTML = dockHtml();
  nav.querySelectorAll('[data-dock]').forEach(b => {
    const on = b.dataset.dock === active;
    b.classList.toggle('on', on); b.setAttribute('aria-pressed', on);
    b.addEventListener('click', () => onPick(b.dataset.dock));
  });
  return nav;
}
