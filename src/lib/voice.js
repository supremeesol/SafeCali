/* Telegram-style voice note: round play button, waveform you can tap to seek, and a running time. */
import { el } from './dom.js';

const BARS = 36;
const PLAY = '<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><path d="M8 5.1v13.8a1 1 0 0 0 1.5.86l11-6.9a1 1 0 0 0 0-1.72l-11-6.9A1 1 0 0 0 8 5.1z"/></svg>';
const PAUSE = '<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><rect x="6" y="5" width="4" height="14" rx="1.2"/><rect x="14" y="5" width="4" height="14" rx="1.2"/></svg>';
export const clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

let ctx, current;
export const stopVoice = () => { if (current) current.pause(); current = null; };

/* Loudness per bar from the real audio. Browsers that cannot decode the format keep flat bars. */
async function peaks(src) {
  ctx ||= new (window.AudioContext || window.webkitAudioContext)();
  const buf = await ctx.decodeAudioData(await (await fetch(src)).arrayBuffer());
  const data = buf.getChannelData(0), step = Math.floor(data.length / BARS) || 1;
  const levels = Array.from({ length: BARS }, (_, i) => {
    let sum = 0, n = 0;
    for (let j = i * step; j < (i + 1) * step && j < data.length; j += 8) { sum += data[j] * data[j]; n++; }
    return n ? Math.sqrt(sum / n) : 0;
  });
  const max = Math.max(...levels) || 1;
  return { levels: levels.map(v => v / max), seconds: buf.duration };
}

export function voiceNote(src) {
  const audio = new Audio();
  const btn = el('button', { class: 'vn-play', type: 'button', 'aria-label': 'Play voice note' });
  const bars = Array.from({ length: BARS }, () => el('i'));
  const wave = el('div', { class: 'vn-wave', role: 'slider', tabindex: 0, 'aria-label': 'Seek voice note', 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': 0 }, ...bars);
  const time = el('span', { class: 'vn-time' }, '0:00');
  let total = 0, probing = false;
  const length = () => (Number.isFinite(audio.duration) && audio.duration) || total;
  const paint = () => {
    if (probing) return;
    const d = length(), p = d ? Math.min(1, audio.currentTime / d) : 0;
    bars.forEach((b, i) => b.classList.toggle('on', i / BARS < p));
    wave.setAttribute('aria-valuenow', Math.round(p * 100));
    time.textContent = clock(audio.currentTime || d || 0);
  };
  const icon = () => { btn.innerHTML = audio.paused ? PLAY : PAUSE; btn.setAttribute('aria-label', audio.paused ? 'Play voice note' : 'Pause voice note'); };
  const seek = p => { const d = length(); if (d) { audio.currentTime = Math.max(0, Math.min(1, p)) * d; paint(); } };

  btn.onclick = () => {
    if (!audio.paused) return audio.pause();
    if (current && current !== audio) current.pause();
    current = audio; audio.play().catch(() => { time.textContent = 'Cannot play'; });
  };
  wave.onclick = e => { const r = wave.getBoundingClientRect(); seek((e.clientX - r.left) / r.width); };
  wave.onkeydown = e => {
    const step = e.key === 'ArrowRight' ? .05 : e.key === 'ArrowLeft' ? -.05 : 0;
    if (step && length()) { e.preventDefault(); seek(audio.currentTime / length() + step); }
  };
  audio.onplay = audio.onpause = icon;
  audio.ontimeupdate = paint;
  audio.onended = () => { audio.currentTime = 0; paint(); };
  /* Recorded webm files report an endless duration until the browser has been made to read to the end. */
  audio.onloadedmetadata = () => {
    if (audio.duration !== Infinity) return paint();
    probing = true;
    audio.ondurationchange = () => { if (Number.isFinite(audio.duration)) { audio.ondurationchange = null; audio.currentTime = 0; probing = false; paint(); } };
    audio.currentTime = 1e7;
  };
  audio.preload = 'metadata'; audio.src = src; icon();

  peaks(src).then(({ levels, seconds }) => {
    total = seconds; levels.forEach((v, i) => { bars[i].style.height = Math.round(12 + v * 88) + '%'; }); paint();
  }).catch(() => {});

  return el('div', { class: 'vn' }, btn, el('div', { class: 'vn-body' }, wave, time));
}
