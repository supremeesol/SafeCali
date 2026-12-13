/* Shared alert vocabulary: kinds, trust status, the "source and time" line, and the WhatsApp share text.
   Safety wording rule: nothing here ever promises safety. "All clear" is only used once an incident is marked Resolved. */
import { ago } from './dom.js';
import { cachedGeo } from './geo.js';

export const RADIUS_KM = 15;   // must match RADIUS_KM in api/[...path].js
export const CONFIRM_AT = 3;   // must match CONFIRM_AT in api/[...path].js

/* Order matters: floods and landslides first, then the rest. */
export const KINDS = [['flood', 'Flood'], ['landslide', 'Landslide'], ['fire', 'Fire'], ['accident', 'Accident'], ['medical', 'Medical'], ['robbery', 'Robbery'], ['emergency', 'Other']];
const KIND_NAME = Object.fromEntries(KINDS);
export const STATUS = { unconfirmed: 'Unconfirmed', confirmed: 'Confirmed', resolved: 'Resolved', disputed: 'Disputed' };

export const kindName = k => KIND_NAME[k] || 'Other';
export const kindIcon = k => 'k_' + (KIND_NAME[k] ? k : 'emergency');
export const headline = k => kindName(k);
export const reported = k => k === 'emergency' ? 'Alert reported' : `${kindName(k)} reported`;
export const isLive = a => a.status !== 'resolved';

const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

/* "Reported by a resident, 3 confirmations, 10 min ago" */
export const sourceLine = a => {
  const c = a.confirms || 0;
  return [
    a.mine ? 'Reported by you' : 'Reported by a resident',
    a.official ? 'verified by a moderator' : null,
    c ? plural(c, 'confirmation') : a.official ? null : 'not yet confirmed',
    ago(a.created_at)
  ].filter(Boolean).join(', ');
};

/* short form for map pins: "10 min · 3 confirmed" */
export const pinLine = a => [a.official ? 'Official' : null, ago(a.created_at).replace(' ago', ''), a.status === 'resolved' ? 'Resolved' : (a.confirms || 0) ? `${a.confirms} confirmed` : 'unconfirmed'].filter(Boolean).join(' \u00B7 ');

const clock = d => new Date(d).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

/* WhatsApp text. Uses a clock time rather than "10 min ago", because a forwarded message gets read later. */
export function shareText(a) {
  const g = cachedGeo({ lat: +a.lat, lng: +a.lng });
  const where = g && (g.street || g.area) ? [g.street, g.area, g.city].filter((v, i, r) => v && r.indexOf(v) === i).join(', ') : 'Calabar';
  const c = a.confirms || 0;
  const trust = a.status === 'resolved' ? 'Resolved' : a.official ? 'Official, verified by a moderator' : c ? `Confirmed by ${plural(c, 'resident')}` : 'Not yet confirmed';
  return [
    `SafeCali alert: ${headline(a.kind)} near ${where}.`,
    `${trust}. Reported by a resident at ${clock(a.created_at)}.`,
    `Map: https://www.openstreetmap.org/?mlat=${(+a.lat).toFixed(5)}&mlon=${(+a.lng).toFixed(5)}#map=16/${(+a.lat).toFixed(5)}/${(+a.lng).toFixed(5)}`,
    'In danger? Call 112.',
    'More on SafeCali: ' + location.origin
  ].join('\n');
}
export const shareUrl = a => 'https://wa.me/?text=' + encodeURIComponent(shareText(a));
