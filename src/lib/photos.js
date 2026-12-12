/* Photo helpers: shrink before upload, thumbnails for alerts, and a full-screen viewer with Save. */
import { el, html } from './dom.js';
import { svg } from './icons.js';

export async function toJpeg(file) {
  const bmp = await createImageBitmap(file), s = Math.min(1, 1280 / Math.max(bmp.width, bmp.height)), c = document.createElement('canvas');
  c.width = Math.round(bmp.width * s); c.height = Math.round(bmp.height * s); c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', .7);
}

const toBlob = src => { const [h, b] = src.split(','), bin = atob(b), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return new Blob([u], { type: (h.match(/:(.*?);/) || [])[1] || 'image/jpeg' }); };

/** Saves a data: URL image. iPhones get the share sheet (it has "Save Image"); everything else downloads. Resolves true when done. */
export async function savePhoto(src) {
  try {
    const blob = toBlob(src), name = `safecali-${Date.now()}.jpg`, file = new File([blob], name, { type: blob.type });
    if (/iPad|iPhone|iPod/.test(navigator.userAgent) && navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file] }); return true; }
    const url = URL.createObjectURL(blob), a = el('a', { href: url, download: name });
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 4000);
    return true;
  } catch { return false; }
}

export function viewPhoto(src) {
  const label = el('span', {}, 'Save');
  const save = el('button', { class: 'ph-b save', type: 'button', onclick: async () => {
    save.disabled = true; const ok = await savePhoto(src);
    label.textContent = ok ? 'Saved' : 'Could not save'; setTimeout(() => { label.textContent = 'Save'; save.disabled = false; }, 2000);
  } }, html('span', '', svg('download', 20)), label);
  const d = el('dialog', { class: 'ph-full', 'aria-label': 'Photo' },
    el('div', { class: 'ph-bar' }, el('button', { class: 'ph-b', type: 'button', 'aria-label': 'Close', onclick: () => d.close() }, html('span', '', svg('close', 22))), save),
    el('div', { class: 'ph-stage', onclick: e => { if (e.target === e.currentTarget) d.close(); } }, el('img', { src, alt: 'Photo' })));
  d.addEventListener('close', () => d.remove());
  document.body.append(d); d.showModal();
}

const cache = new Map();
export function alertPhotos(api, ids) {
  if (!ids || !ids.length) return null;
  return el('div', { class: 'ph-strip' }, ...ids.map(id => {
    const img = el('img', { alt: 'Alert photo' });
    const b = el('button', { type: 'button', 'aria-label': 'Open photo', onclick: () => img.src && viewPhoto(img.src) }, img);
    if (!cache.has(id)) cache.set(id, api('media?id=' + id));
    cache.get(id).then(d => { img.src = `data:${d.mime};base64,${d.data}`; }).catch(() => { cache.delete(id); b.remove(); });
    return b;
  }));
}
