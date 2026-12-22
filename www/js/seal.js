// Folded letter: wax seal that peels back over itself, then the top and bottom thirds unfold.
export const SEAL_SVG = '<svg class="seal" aria-hidden="true" viewBox="0 0 62 62"><defs><radialGradient id="wx" cx="40%" cy="35%" r="70%"><stop offset="0" stop-color="#4A6389"/><stop offset=".6" stop-color="#33496A"/><stop offset="1" stop-color="#263A57"/></radialGradient></defs><g><path d="M50.26,31.00 50.16,34.03 49.16,36.90 47.84,39.58 46.13,41.99 44.03,44.03 41.83,45.90 39.49,47.67 36.65,48.40 33.81,48.77 31.00,49.04 28.22,48.57 25.37,48.33 22.54,47.60 19.65,46.62 17.19,44.81 15.01,42.62 13.63,39.85 13.15,36.80 12.95,33.86 13.09,31.00 13.57,28.24 13.73,25.39 14.62,22.66 16.06,20.15 17.98,17.98 19.99,15.85 22.55,14.42 25.16,13.03 27.99,11.98 31.00,11.55 34.06,11.67 36.89,12.86 39.48,14.35 41.54,16.50 43.51,18.49 45.27,20.63 46.76,22.97 48.40,25.34 49.68,28.04Z" fill="url(#wx)"/><circle cx="31" cy="31" r="15.6" fill="none" stroke="#24364F" stroke-width=".9" opacity=".45"/><g transform="translate(.6 .7)" opacity=".35"><g transform="translate(16.6 14.4) scale(1.2)" fill="#6F87AA"><circle cx="12" cy="13.5" r="8.2" fill="none" stroke="#6F87AA" stroke-width="1.6"/><rect x="11.2" y="2.9" width="1.6" height="1.8"/><rect x="9.8" y="1.3" width="4.4" height="1.6"/><g transform="rotate(-45 12 13.5)"><rect x="11.2" y="3.5" width="1.6" height="1.2"/><rect x="10.3" y="2.2" width="3.4" height="1.3"/></g><g transform="rotate(45 12 13.5)"><rect x="11.2" y="3.5" width="1.6" height="1.2"/><rect x="10.3" y="2.2" width="3.4" height="1.3"/></g><rect transform="rotate(45 12 13.5)" x="11.4" y="7" width="1.2" height="7.1"/></g></g><g transform="translate(16.6 14.4) scale(1.2)" fill="#1C2B40"><circle cx="12" cy="13.5" r="8.2" fill="none" stroke="#1C2B40" stroke-width="1.6"/><rect x="11.2" y="2.9" width="1.6" height="1.8"/><rect x="9.8" y="1.3" width="4.4" height="1.6"/><g transform="rotate(-45 12 13.5)"><rect x="11.2" y="3.5" width="1.6" height="1.2"/><rect x="10.3" y="2.2" width="3.4" height="1.3"/></g><g transform="rotate(45 12 13.5)"><rect x="11.2" y="3.5" width="1.6" height="1.2"/><rect x="10.3" y="2.2" width="3.4" height="1.3"/></g><rect transform="rotate(45 12 13.5)" x="11.4" y="7" width="1.2" height="7.1"/></g></g></svg>';
export const MARK_FK = '<svg class="lmark" viewBox="120 -920 680 880" aria-hidden="true"><path d="M285-80v-368q-52-11-88.5-52.5T160-600v-280h60v280h65v-280h60v280h65v-280h60v280q0 58-36.5 99.5T345-448v368h-60Z" fill="#111"/><path d="M700-80v-320H585v-305q0-79 48-127t127-48v800h-60Z" fill="#111"/></svg>';

// Panel height: open letter is 2.8 panels (top flap 0.8, middle 1, bottom 1). Shrinks type if the room is short.
export function fitLetter() {
  const lt = document.querySelector('.ltr'); if (!lt) return;
  const wrap = lt.parentElement, probe = lt.querySelector('.p1 .slice .txt');
  const room = wrap.clientHeight - 24;
  let fit = false;
  for (let fs = 17; fs >= 14; fs--) {
    wrap.style.setProperty('--fs', fs + 'px');
    const need = probe.offsetHeight + 22 + 56;               // padding top + room for the mark
    const p = Math.max(130, Math.ceil(need / 2.8));
    wrap.style.setProperty('--p', p + 'px');
    if (p * 2.8 <= room) { fit = true; break; }
  }
  // Too long even at 14px: size the letter to the room; once open it becomes one scrolling sheet.
  wrap.classList.toggle('long', !fit);
  if (!fit) wrap.style.setProperty('--p', Math.max(110, Math.floor(room / 2.8)) + 'px');
  if (lt.classList.contains('open')) { lt.classList.add('done'); if (!fit) lt.classList.add('flat-on'); }
  prep(lt);
  if (window.TX && !document.querySelector('.env-wrap > .tx')) window.TX.mount(wrap, { grid: 72 });
}

const DPR = 2, W = 220, OFF = 16, S = 66, R = 9;
let src = null;
function prep(lt) {
  if (src) return;
  const svg = lt.querySelector('svg.seal').cloneNode(true);
  svg.setAttribute('xmlns', 'http://www.w3.org/2000/svg'); svg.setAttribute('width', S * DPR); svg.setAttribute('height', S * DPR); svg.removeAttribute('class');
  const img = new Image();
  img.onload = () => { const c = document.createElement('canvas'); c.width = c.height = S * DPR; const x = c.getContext('2d'); x.drawImage(img, 0, 0); src = x.getImageData(0, 0, S * DPR, S * DPR); };
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg.outerHTML);
}

// The seal sticks, its top-left edge lifts and curls back over itself, then it rolls off to the bottom right.
export function peel(lt) {
  const cv = lt.querySelector('.curl'); if (!cv || !src) return;
  const N = W * DPR; cv.width = cv.height = N; const ctx = cv.getContext('2d'); const out = ctx.createImageData(N, N);
  const sd = src.data, SN = S * DPR, c0 = (OFF + S / 2) * DPR, r = R * DPR, K = Math.SQRT1_2;
  const samp = (p, w) => { const sx = Math.round((p - w) * K + SN / 2), sy = Math.round((p + w) * K + SN / 2); if (sx < 0 || sy < 0 || sx >= SN || sy >= SN) return -1; const i = (sy * SN + sx) * 4; return sd[i + 3] > 20 ? i : -1; };
  const t0 = performance.now(), DUR = 1700;
  const frame = (now) => {
    if (!lt.isConnected) return;
    const t = Math.min(1, (now - t0) / DUR);
    const e = t < 0.2 ? 0.05 * (t / 0.2) : 0.05 + 0.95 * Math.pow((t - 0.2) / 0.8, 1.15);
    const d = (-30 + 120 * e) * DPR, fade = t < 0.8 ? 1 : Math.max(0, 1 - (t - 0.8) / 0.2);
    const o = out.data; o.fill(0);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const X = x - c0, Y = y - c0, q = (X + Y) * K, w = (Y - X) * K; let i = -1, f = 1, under = false;
      if (q >= d) { i = samp(d - (q - d + Math.PI * r), w); if (i >= 0) { under = true; f = 0.9; } }
      if (i < 0 && q <= d && q >= d - r) {
        const a = Math.asin(Math.min(1, (d - q) / r));
        i = samp(d - r * (Math.PI - a), w); if (i >= 0) { under = true; f = 0.72 + 0.3 * Math.sin(Math.PI - a); }
        if (i < 0) { i = samp(d - r * a, w); if (i >= 0) { under = true; f = 0.55 + 0.3 * Math.sin(a); } }
      }
      if (i < 0 && q >= d) { i = samp(q, w); if (i >= 0) f = q - d < 3 * r ? 0.7 + 0.3 * (q - d) / (3 * r) : 1; }
      if (i < 0) continue;
      const j = (y * N + x) * 4;
      if (under) { o[j] = 58 * f; o[j + 1] = 80 * f; o[j + 2] = 112 * f; } else { o[j] = sd[i] * f; o[j + 1] = sd[i + 1] * f; o[j + 2] = sd[i + 2] * f; }
      o[j + 3] = sd[i + 3] * fade;
    }
    ctx.putImageData(out, 0, 0);
    if (t < 1) requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
