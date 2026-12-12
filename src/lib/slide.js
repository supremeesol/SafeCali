/* Slide-to-send: drag the knob to the end. Keyboard: arrow keys move it. Letting go early springs back. */
export function slideButton(el, { onDone }) {
  let p = 0, x0 = null, fired = false;
  const off = () => fired || el.getAttribute('aria-disabled') === 'true';
  const set = v => { p = Math.max(0, Math.min(1, v)); el.style.setProperty('--p', p); el.setAttribute('aria-valuenow', Math.round(p * 100)); };
  const done = () => { if (p < .95) return false; fired = true; set(1); if (navigator.vibrate) navigator.vibrate([60, 40, 120]); onDone(); return true; };
  const knob = el.querySelector('.knob');
  knob.addEventListener('pointerdown', e => { if (off()) return; x0 = e.clientX; knob.setPointerCapture(e.pointerId); });
  knob.addEventListener('pointermove', e => { if (x0 != null) set((e.clientX - x0) / (el.clientWidth - knob.offsetWidth - 8)); });
  knob.addEventListener('pointerup', () => { if (x0 == null) return; x0 = null; if (!done()) set(0); });
  knob.addEventListener('pointercancel', () => { x0 = null; set(0); });
  el.addEventListener('keydown', e => {
    const step = e.key === 'ArrowRight' ? .2 : e.key === 'ArrowLeft' ? -.2 : 0;
    if (!step || off()) return;
    e.preventDefault(); set(p + step); done();
  });
  el.addEventListener('blur', () => { if (!fired) set(0); });
  set(0);
  return { reset() { fired = false; x0 = null; set(0); } };
}
