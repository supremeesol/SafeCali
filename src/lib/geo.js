/* Reverse geocoding with OpenStreetMap Nominatim (free, no key). Cached, and queued to stay under about 1 request/second. */
const cache = new Map();
let queue = Promise.resolve();
const fetchOne = p => queue = queue.catch(() => {}).then(async () => {
  const r = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&addressdetails=1&zoom=18&accept-language=en&lat=${p.lat}&lon=${p.lng}`);
  await new Promise(res => setTimeout(res, 1100));
  return r.ok ? r.json() : null;
});

/* Synchronous lookup of an address that was already fetched (used where a click must not wait, like opening WhatsApp). */
export const cachedGeo = p => (p && cache.get(p.lat.toFixed(4) + ',' + p.lng.toFixed(4))) || null;

export async function geocode(p) {
  if (!p) return null;
  const k = p.lat.toFixed(4) + ',' + p.lng.toFixed(4);
  if (cache.has(k)) return cache.get(k);
  try {
    const d = await fetchOne(p), a = d && d.address;
    if (!a) return null;
    const g = {
      street: a.road || a.pedestrian || a.residential || '',
      area: a.neighbourhood || a.suburb || a.quarter || a.hamlet || a.village || '',
      city: a.city || a.town || a.municipality || a.county || ''
    };
    cache.set(k, g);
    return g;
  } catch { return null; }
}

/* Distance in metres between two {lat, lng} points. */
export const distM = (a, b) => {
  const R = 6371000, r = Math.PI / 180, dLat = (b.lat - a.lat) * r, dLng = (b.lng - a.lng) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
};
