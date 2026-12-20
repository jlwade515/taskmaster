// Photos and videos of attempts. The files live on this phone in IndexedDB (too big for
// localStorage); a small index of who/what/when lives in the main store so lists draw instantly.
const DB = 'ytsn-media'; const OS = 'files';
let dbp;
const open = () => (dbp ||= new Promise((res, rej) => {
  const r = indexedDB.open(DB, 1);
  r.onupgradeneeded = () => r.result.createObjectStore(OS);
  r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
}));
const tx = async (mode, fn) => { const db = await open(); return new Promise((res, rej) => { const t = db.transaction(OS, mode); const out = fn(t.objectStore(OS)); t.oncomplete = () => res(out?.result); t.onerror = () => rej(t.error); }); };
export const putFile = (id, rec) => tx('readwrite', (s) => s.put(rec, id));
export const getFile = (id) => tx('readonly', (s) => s.get(id));
export const delFile = (id) => tx('readwrite', (s) => s.delete(id));

// Ask the browser to keep this storage instead of clearing it when space runs low.
export const askPersist = () => { try { navigator.storage?.persist?.(); } catch {} };

const urls = new Map();
export async function urlFor(id) {
  if (urls.has(id)) return urls.get(id);
  const rec = await getFile(id);
  if (!rec?.blob) return null;
  const u = URL.createObjectURL(rec.blob); urls.set(id, u); return u;
}
export const dropUrl = (id) => { const u = urls.get(id); if (u) URL.revokeObjectURL(u); urls.delete(id); };

// Fill every thumbnail on screen once its file is read. Layout never changes: boxes are fixed size.
export async function hydrate(root = document) {
  for (const el of root.querySelectorAll('[data-mid]:not([data-ok])')) {
    el.dataset.ok = '1';
    const u = await urlFor(el.dataset.mid);
    if (!u) continue;
    const kind = el.dataset.kind;
    if (el.classList.contains('vimg')) {
      el.querySelector('img,video')?.remove();
      el.insertAdjacentHTML('afterbegin', kind === 'video' ? `<video src="${u}" controls playsinline></video>` : `<img src="${u}" alt="">`);
    } else {
      el.insertAdjacentHTML('afterbegin', kind === 'video' ? `<video src="${u}#t=0.1" muted playsinline preload="metadata"></video>` : `<img src="${u}" alt="">`);
    }
  }
}

export function videoLength(file) {
  return new Promise((res) => {
    const v = document.createElement('video'); v.preload = 'metadata';
    const u = URL.createObjectURL(file);
    v.onloadedmetadata = () => { URL.revokeObjectURL(u); res(Number.isFinite(v.duration) ? Math.round(v.duration) : null); };
    v.onerror = () => { URL.revokeObjectURL(u); res(null); };
    v.src = u;
  });
}

const loadImg = (blob) => new Promise((res, rej) => { const u = URL.createObjectURL(blob); const i = new Image(); i.onload = () => { URL.revokeObjectURL(u); res(i); }; i.onerror = rej; i.src = u; });
const toBlob = (c) => new Promise((res) => c.toBlob(res, 'image/jpeg', 0.9));

export async function rotateBlob(blob) {
  const i = await loadImg(blob);
  const c = document.createElement('canvas'); c.width = i.naturalHeight; c.height = i.naturalWidth;
  const x = c.getContext('2d'); x.translate(c.width, 0); x.rotate(Math.PI / 2); x.drawImage(i, 0, 0);
  return toBlob(c);
}
// box: { x, y, w, h } as fractions of the image.
export async function cropBlob(blob, box) {
  const i = await loadImg(blob);
  const sx = Math.round(box.x * i.naturalWidth); const sy = Math.round(box.y * i.naturalHeight);
  const sw = Math.max(1, Math.round(box.w * i.naturalWidth)); const sh = Math.max(1, Math.round(box.h * i.naturalHeight));
  const c = document.createElement('canvas'); c.width = sw; c.height = sh;
  c.getContext('2d').drawImage(i, sx, sy, sw, sh, 0, 0, sw, sh);
  return toBlob(c);
}

// Save to the phone: the share sheet on iPhone (Save Image / Save Video), a download elsewhere.
export async function saveOut(id, name) {
  const rec = await getFile(id);
  if (!rec?.blob) return false;
  const ext = (rec.blob.type.split('/')[1] || 'bin').replace('quicktime', 'mov').replace('jpeg', 'jpg');
  const file = new File([rec.blob], `${name}.${ext}`, { type: rec.blob.type });
  if (navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file] }); return true; } catch { return false; } }
  const a = document.createElement('a'); a.href = await urlFor(id); a.download = file.name; document.body.append(a); a.click(); a.remove();
  return true;
}
