// Texture: the opening screen's grid with drifting silver clouds and a still grain, for cards and panels.
// TX.mount(el) puts it behind el's content and keeps it moving (still when the phone asks for reduced motion).
// TX.burst(btn) plays a short burst of the same clouds over a button when it is tapped; the label stays on top.
(function () {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const sm = (t) => t * t * (3 - 2 * t);
  function noise(seed) {
    const hash = (x, y, z) => { let h = (x * 374761393 + y * 668265263 + z * 2147483647 + seed) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967295; };
    const vn = (x, y, z) => { const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), fx = sm(x - X), fy = sm(y - Y), fz = sm(z - Z); let r = 0;
      for (let k = 0; k < 2; k++) for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) r += hash(X + i, Y + j, Z + k) * (i ? fx : 1 - fx) * (j ? fy : 1 - fy) * (k ? fz : 1 - fz); return r; };
    return (x, y, z) => { let v = 0, a = 0.5, f = 1; for (let o = 0; o < 4; o++) { v += a * vn(x * f, y * f, z * f + o * 17); f *= 2.03; a *= 0.5; } return v / 0.9375; };
  }
  function params() { const R = Math.random, ang = R() * Math.PI; return { fbm: noise(Math.floor(R() * 1e9)), ca: Math.cos(ang), sa: Math.sin(ang), str: 1.8 + R() * 1.4, dx: (R() - 0.5) * 0.6, dy: (R() - 0.5) * 0.6, t0: performance.now() - R() * 20000 }; }
  const bgOf = (el) => { for (let e = el; e && e !== document.documentElement; e = e.parentElement) { const c = getComputedStyle(e).backgroundColor; if (c && c !== 'transparent' && !/,\s*0\)$/.test(c)) return c; } return getComputedStyle(document.body).backgroundColor; };
  let grainCv = null;
  function grain() {
    if (grainCv) return grainCv;
    grainCv = document.createElement('canvas'); grainCv.width = 512; grainCv.height = 512;
    const g = grainCv.getContext('2d'), im = g.createImageData(512, 512), d = im.data;
    for (let k = 0; k < d.length; k += 4) { const n = Math.random() * 255; d[k] = d[k + 1] = d[k + 2] = n > 127 ? 255 : 0; d[k + 3] = (Math.abs(n - 127) / 127) * 255; }
    g.putImageData(im, 0, 0); return grainCv;
  }
  const live = new Set(); let raf = 0;
  function paint(it, now) {
    const { P, CW, CH, img, mi } = it; const z = ((now - P.t0) / 1000) * 0.18 * (it.speed || 1), d = img.data, m = mi.data, pulse = 1 + 0.7 * Math.exp(-(now - it.flareAt) / 600);
    for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) {
      const u = (x * 6) / 100.5, v = (y * 6) / 100.5, ru = (u * P.ca + v * P.sa) / P.str + P.dx * z * 3, rv = (-u * P.sa + v * P.ca) + P.dy * z * 3;
      const c = P.fbm(ru, rv, z), g = P.fbm(ru * 0.7 + 40, rv * 0.7 + 40, z * 1.3);
      let b = Math.max(0, Math.min(1, (c - 0.46) / 0.22)); b = Math.min(1, sm(b) * (0.35 + 0.65 * g) * it.gain * pulse);
      const k = (y * CW + x) * 4, L = it.line + b * (it.peak - it.line);
      d[k] = L - 3; d[k + 1] = L; d[k + 2] = L + 5; d[k + 3] = 255; m[k + 3] = 6 + b * 34;
    }
    it.cx.putImageData(img, 0, 0); it.mx.putImageData(mi, 0, 0);
    const n = it.nx; n.globalCompositeOperation = 'copy';
    for (let y = 0; y < it.nv.height; y += 512) for (let x = 0; x < it.nv.width; x += 512) n.drawImage(grain(), x, y);
    n.globalCompositeOperation = 'destination-in'; n.imageSmoothingEnabled = true; n.drawImage(it.mc, 0, 0, it.nv.width, it.nv.height);
  }
  function loop(now) {
    raf = 0;
    for (const it of live) { if (!it.el.isConnected) { live.delete(it); continue; } paint(it, now); }
    if (live.size) raf = requestAnimationFrame(loop);
  }
  function mount(el, opt = {}) {
    if (el.querySelector(':scope > .tx')) return;
    const w = el.clientWidth, h = el.clientHeight; if (!w || !h) return;
    const m = (bgOf(el).match(/\d+/g) || [233, 235, 238]).map(Number); const bl = (m[0] + m[1] + m[2]) / 3; const light = bl > 128;
    const line = light ? Math.min(250, bl + 10) : bl + 9; const peak = light ? 150 : 236; const G = opt.grid || 48;
    el.classList.add('tx-on'); if (getComputedStyle(el).position === 'static') el.style.position = 'relative';
    el.style.setProperty('--txbg', `rgb(${m[0]},${m[1]},${m[2]})`); el.style.setProperty('--txl', `rgb(${line - 3},${line},${line + 5})`); el.style.setProperty('--txg', `${G}px`);
    const t = document.createElement('div'); t.className = 'tx'; t.innerHTML = '<div class="b"></div><div class="h"><canvas></canvas></div><canvas class="n"></canvas>'; el.prepend(t);
    const cv = t.querySelector('.h canvas'), nv = t.querySelector('.n');
    cv.width = Math.ceil(w / 6); cv.height = Math.ceil(h / 6); nv.width = Math.ceil(w); nv.height = Math.ceil(h);
    const mc = document.createElement('canvas'); mc.width = cv.width; mc.height = cv.height;
    const cx = cv.getContext('2d'), mx = mc.getContext('2d');
    const it = { el, P: opt.params || params(), CW: cv.width, CH: cv.height, cx, img: cx.createImageData(cv.width, cv.height), mx, mc, mi: mx.createImageData(cv.width, cv.height), nv, nx: nv.getContext('2d'), line, peak, gain: opt.gain || 1, flareAt: -1e9 };
    el._tx = it; paint(it, performance.now());
    if (!still) { live.add(it); if (!raf) raf = requestAnimationFrame(loop); }
    return it;
  }
  // A short flare: the clouds brighten, then settle (for reveals).
  const flare = (el) => { if (el?._tx) el._tx.flareAt = performance.now(); };
  function burst(b) {
    if (still || !b || !b.clientWidth) return;
    const c = document.createElement('canvas'); c.className = 'shim'; c.width = Math.ceil(b.clientWidth / 4); c.height = Math.ceil(b.clientHeight / 4); b.prepend(c);
    const x = c.getContext('2d'), img = x.createImageData(c.width, c.height), P = params(), t0 = performance.now();
    (function f(now) {
      if (!c.isConnected) return; const k = (now - t0) / 700; if (k >= 1) { c.remove(); return; }
      const d = img.data, z = k * 1.6, fade = Math.sin(Math.PI * k);
      for (let yy = 0; yy < c.height; yy++) for (let xx = 0; xx < c.width; xx++) {
        const u = (xx * 4) / 60, v = (yy * 4) / 60, ru = (u * P.ca + v * P.sa) / P.str, rv = -u * P.sa + v * P.ca;
        let bb = Math.max(0, Math.min(1, (P.fbm(ru, rv, z) - 0.42) / 0.25)); bb = sm(bb) * (0.4 + 0.6 * P.fbm(ru * 0.7 + 40, rv * 0.7 + 40, z));
        const q = (yy * c.width + xx) * 4; d[q] = 236; d[q + 1] = 240; d[q + 2] = 244; d[q + 3] = 255 * bb * 0.75 * fade;
      }
      x.putImageData(img, 0, 0); requestAnimationFrame(f);
    })(t0);
  }
  window.TX = { mount, flare, burst, params };
})();
