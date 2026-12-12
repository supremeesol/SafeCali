/* Avatars: a profile photo when the user has one, otherwise a plain anonymous silhouette (never initials). */
import { el } from './dom.js';

const ANON = '<svg viewBox="0 0 40 40" aria-hidden="true"><rect width="40" height="40" fill="#3a3f45"/><circle cx="20" cy="15" r="7" fill="#9aa3ab"/><path d="M5 40c0-8.3 6.7-14 15-14s15 5.700 15 14z" fill="#9aa3ab"/></svg>';
const cache = new Map();
let load = null;

/** main.js hands in its api() so avatar photos load with the user's auth header. */
export const initAvatars = api => { load = id => {
  if (!cache.has(id)) cache.set(id, api('media?id=' + id).then(d => `data:${d.mime};base64,${d.data}`).catch(e => { cache.delete(id); throw e; }));
  return cache.get(id);
}; };

/** <span class="av"> showing the user's photo (avatar_id) or the anonymous silhouette. */
export function avatarEl(user, cls = '') {
  const s = el('span', { class: 'av ' + cls });
  s.innerHTML = ANON;
  const id = user && user.avatar_id;
  if (id && load) load(id).then(src => { s.replaceChildren(el('img', { src, alt: '' })); }).catch(() => {});
  return s;
}

/** Centre-crops a picked image to a small square JPEG and returns its base64 body. */
export async function squareJpeg(file, size = 256) {
  const bmp = await createImageBitmap(file), side = Math.min(bmp.width, bmp.height), c = document.createElement('canvas');
  c.width = c.height = size;
  c.getContext('2d').drawImage(bmp, (bmp.width - side) / 2, (bmp.height - side) / 2, side, side, 0, 0, size, size);
  return c.toDataURL('image/jpeg', .85).split(',')[1];
}
