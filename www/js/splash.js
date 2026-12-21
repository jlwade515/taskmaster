// Opening screen: shows about 2 seconds on launch, tap to skip. Skipped in automated tests.
// Silver clouds drift through the grid lines only, shaped and steered at random each launch;
// the grain stays in place and comes up where the clouds pass. Same cloud engine as FOOD FEUD.
(function splash() {
  const el = document.getElementById('splash');
  if (!el) return;
  if (navigator.webdriver) { el.remove(); return; }
  let theme = 'auto';
  try { theme = JSON.parse(localStorage.getItem('taskmaster.ui') || '{}').theme || 'auto'; } catch {}
  const dark = theme === 'dark' || (theme === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const W = innerWidth, H = innerHeight, SC = Math.min(W / 402, H / 874);
  el.style.setProperty('--s', SC);
  const cv = document.getElementById('spC'), cx = cv.getContext('2d');
  cv.width = Math.ceil(W / 6); cv.height = Math.ceil(H / 6);
  const CW = cv.width, CH = cv.height, img = cx.createImageData(CW, CH), R = Math.random, seed = Math.floor(R() * 1e9);
  const hash = (x, y, z) => { let h = (x * 374761393 + y * 668265263 + z * 2147483647 + seed) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967295; };
  const sm = (t) => t * t * (3 - 2 * t);
  const vn = (x, y, z) => { const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), fx = sm(x - X), fy = sm(y - Y), fz = sm(z - Z); let r = 0;
    for (let k = 0; k < 2; k++) for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) r += hash(X + i, Y + j, Z + k) * (i ? fx : 1 - fx) * (j ? fy : 1 - fy) * (k ? fz : 1 - fz); return r; };
  const fbm = (x, y, z) => { let v = 0, a = 0.5, f = 1; for (let o = 0; o < 4; o++) { v += a * vn(x * f, y * f, z * f + o * 17); f *= 2.03; a *= 0.5; } return v / 0.9375; };
  // random each launch: stretch direction and amount, drift direction
  const ang = R() * Math.PI, str = 1.8 + R() * 1.4, ca = Math.cos(ang), sa = Math.sin(ang), dx = (R() - 0.5) * 0.6, dy = (R() - 0.5) * 0.6, t0 = performance.now() - R() * 20000;
  // grain: drawn once, then shown through a mask that follows the clouds
  const nv = document.getElementById('spN'), nx = nv.getContext('2d'); nv.width = Math.ceil(W); nv.height = Math.ceil(H);
  const grain = document.createElement('canvas'); grain.width = nv.width; grain.height = nv.height;
  { const g = grain.getContext('2d'), im = g.createImageData(grain.width, grain.height), d = im.data;
    for (let k = 0; k < d.length; k += 4) { const n = R() * 255; d[k] = d[k + 1] = d[k + 2] = n > 127 ? 255 : 0; d[k + 3] = (Math.abs(n - 127) / 127) * 255; } g.putImageData(im, 0, 0); }
  const mc = document.createElement('canvas'); mc.width = CW; mc.height = CH; const mx = mc.getContext('2d'), mi = mx.createImageData(CW, CH);
  let run = true;
  function frame() {
    if (!run) return;
    const z = ((performance.now() - t0) / 1000) * 0.18, d = img.data, m = mi.data;
    for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) {
      const u = (x * 6) / (100.5 * SC), v = (y * 6) / (100.5 * SC), ru = (u * ca + v * sa) / str + dx * z * 3, rv = (-u * sa + v * ca) + dy * z * 3;
      const c = fbm(ru, rv, z), g = fbm(ru * 0.7 + 40, rv * 0.7 + 40, z * 1.3);
      let b = Math.max(0, Math.min(1, (c - 0.46) / 0.22)); b = sm(b) * (0.35 + 0.65 * g);
      const k = (y * CW + x) * 4;
      if (dark) { const L = 40 + b * 196; d[k] = L * 0.98; d[k + 1] = L * 0.99 + 1; d[k + 2] = L + 3; }
      else { const L = 245 - b * 95; d[k] = L - 4; d[k + 1] = L; d[k + 2] = L + 6; }
      d[k + 3] = 255; m[k + 3] = 6 + b * 34;
    }
    cx.putImageData(img, 0, 0); mx.putImageData(mi, 0, 0);
    nx.globalCompositeOperation = 'copy'; nx.drawImage(grain, 0, 0);
    nx.globalCompositeOperation = 'destination-in'; nx.imageSmoothingEnabled = true; nx.drawImage(mc, 0, 0, nv.width, nv.height);
    if (!still) requestAnimationFrame(frame);
  }
  frame();
  const close = () => { if (!run || el.classList.contains('out')) return; el.classList.add('out'); setTimeout(() => { run = false; el.remove(); }, 460); };
  el.addEventListener('pointerdown', close);
  setTimeout(close, 2200);
})();
