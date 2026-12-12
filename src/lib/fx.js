/* Landing-page motion: scroll reveals, a pointer-following cursor, and a marquee that reacts to scroll speed. */

export function reveal(root) {
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: .14, rootMargin: '0px 0px -6% 0px' });
  root.querySelectorAll('[data-r]').forEach(n => io.observe(n));
  return () => io.disconnect();
}

export function marquee(track) {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let pos = 0, last = scrollY, vel = 0, raf = 0;
  const half = () => track.scrollWidth / 2;
  const loop = () => {
    if (!track.isConnected) return;
    const dy = scrollY - last; last = scrollY; vel += (dy - vel) * .12;
    pos -= (reduce ? 0 : .7 + Math.abs(vel) * .35); const w = half(); if (w && -pos >= w) pos += w;
    track.style.transform = `translate3d(${pos}px,0,0)`; raf = requestAnimationFrame(loop);
  };
  loop(); return () => cancelAnimationFrame(raf);
}
