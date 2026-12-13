/* Rain-risk warning from Open-Meteo forecast data (hourly precipitation, local time).
   It looks at the next 24 hours and the 24 hours after that, and only warns for heavy rain:
     watch: 25 mm or more in a window, or a peak of 8 mm/h or more
     high:  50 mm or more in a window, or a peak of 15 mm/h or more
   and only when the chance of rain is 50% or more. It is a forecast, so the banner says so. */
const WATCH_MM = 25, WATCH_PEAK = 8, HIGH_MM = 50, HIGH_PEAK = 15, MIN_PROB = 50;

export function rainRisk(j) {
  const h = j && j.hourly, now = j && j.current && j.current.time;
  if (!h || !h.time || !h.precipitation || !now) return null;
  const from = now.slice(0, 13); // "YYYY-MM-DDTHH": local hour, same format as hourly.time
  const start = h.time.findIndex(t => t.slice(0, 13) >= from);
  if (start < 0) return null;
  let best = null;
  [['in the next 24 hours', 0], ['in 1 to 2 days', 24]].forEach(([when, off]) => {
    let sum = 0, peak = 0, prob = 0, n = 0;
    for (let i = start + off; i < start + off + 24 && i < h.time.length; i++, n++) {
      const mm = h.precipitation[i] || 0;
      sum += mm; peak = Math.max(peak, mm); prob = Math.max(prob, (h.precipitation_probability && h.precipitation_probability[i]) || 0);
    }
    if (!n || (h.precipitation_probability && prob < MIN_PROB)) return;
    const level = sum >= HIGH_MM || peak >= HIGH_PEAK ? 'high' : sum >= WATCH_MM || peak >= WATCH_PEAK ? 'watch' : null;
    if (level && (!best || (level === 'high' && best.level !== 'high'))) best = { level, when, mm: Math.round(sum), peak: Math.round(peak * 10) / 10, prob };
  });
  return best;
}
