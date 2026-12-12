/* Emergency numbers for Calabar and Cross River State. Each number is a tap-to-call link. */
import { el, html } from './dom.js';
import { svg } from './icons.js';

export const EMERGENCY_NUMBERS = [
  { name: 'National emergency line', note: 'Toll-free. Connects to all emergency dispatch units across Nigeria.', nums: ['112'] },
  { name: 'Cross River Police Control Room', note: 'Open 24/7', nums: ['07041777060', '07053355415', '08133568456'] },
  { name: 'Police Complaint Response Unit', note: 'Anti-extortion and misconduct', nums: ['08137083052', '08134096900'] },
  { name: 'Cross River State Fire Service', note: 'Marian HQ, opposite Akim Qua Town', nums: ['08064028394'] },
  { name: 'FRSC road accidents', note: 'Federal Road Safety Corps. 122 is toll-free.', nums: ['122', '08077690620'] },
  { name: 'UCTH Accident & Emergency', note: '24/7 tertiary trauma hospital', nums: ['08037237088'] },
  { name: 'General Hospital Calabar A&E', note: '24/7 tertiary trauma hospital', nums: ['08035528814'] }
];

/* a collapsed-by-default list; pass open = true to start expanded */
export function emergencyNumbers(open = false) {
  const d = el('details', { class: 'wd-nums' });
  d.open = open;
  d.append(
    html('summary', 'wd-nums-s', `<span class="wd-ic">${svg('phone', 16, 2)}</span><span>Emergency numbers in Calabar</span><i class="chev" aria-hidden="true"></i>`),
    el('ul', { class: 'wd-nums-l' }, ...EMERGENCY_NUMBERS.map(g => el('li', {},
      el('b', {}, g.name), el('small', {}, g.note),
      el('span', { class: 'wd-nums-c' }, ...g.nums.map(n => html('a', 'wd-num', `${svg('phone', 14, 2)}<span>${n}</span>`)))
    )))
  );
  d.querySelectorAll('a.wd-num').forEach(a => { a.href = 'tel:' + a.textContent.trim(); });
  return d;
}
