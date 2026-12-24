// 밤바다 해도의 그림: 금박을 입힌 남색 해도, 돌아가는 행성, 얼굴 있는 해, 검은 별
import { rng, clamp, lerp } from '../lib/kit.js';

const cvs = (w, h = w) => { const c = document.createElement('canvas'); c.width = Math.round(w); c.height = Math.round(h); return c; };
export const GOLD = '#e3bd6d', CREAM = '#f6e8c3', TAU = Math.PI * 2;
const hex = (s) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16));

/* ---------- 구름무늬 난수 ---------- */
const P = new Uint8Array(512); { const r = rng(9); for (let i = 0; i < 256; i++) P[i] = i; for (let i = 255; i > 0; i--) { const j = r() * (i + 1) | 0; [P[i], P[j]] = [P[j], P[i]]; } P.copyWithin(256, 0, 256); }
function n3(x, y, z) {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z); x -= X; y -= Y; z -= Z; const u = x * x * (3 - 2 * x), v = y * y * (3 - 2 * y), w = z * z * (3 - 2 * z), a = P[X & 255] + (Y & 255), b = P[(X + 1) & 255] + (Y & 255), k = Z & 255;
  const c = (q, r) => P[(P[q & 511 & 255] + r) & 255]; const l = (p, q, t) => p + (q - p) * t;
  return l(l(l(c(a, k), c(b, k), u), l(c(a + 1, k), c(b + 1, k), u), v), l(l(c(a, k + 1), c(b, k + 1), u), l(c(a + 1, k + 1), c(b + 1, k + 1), u), v), w) / 255;
}
function fbm(x, y, z, o) { let a = .5, s = 0, n = 0; while (o--) { s += a * n3(x, y, z); n += a; a *= .5; x *= 2.03; y *= 2.01; z *= 2.02; } return s / n; }

/* ---------- 행성의 겉모습 ---------- */
export const ROCK = [
  { id: 'sea', ramp: ['#0d3a78', '#1f6fae', '#49b0c8', '#5f9d4d', '#c9b878'], cut: [0, .36, .5, .54, .74], cloud: .62, tint: '#5fb6dc', f: 1.9 },
  { id: 'rust', ramp: ['#6d2413', '#a8431f', '#d9763b', '#f3bd84'], cut: [.2, .42, .56, .78], cap: '#fbeee0', tint: '#ee8450', f: 2.4 },
  { id: 'ice', ramp: ['#3f7fae', '#8fcbe2', '#e9f8fc', '#ffffff'], cut: [.25, .45, .55, .75], tint: '#a9e4f5', f: 2.8 },
  { id: 'jade', ramp: ['#0b443f', '#17806f', '#55c4a0', '#d9f5c6'], cut: [.2, .42, .58, .8], cloud: .68, tint: '#5fd6b0', f: 2.1 },
  { id: 'plum', ramp: ['#33205c', '#6d489f', '#b57fd0', '#f2cdef'], cut: [.22, .42, .58, .8], tint: '#c693e6', f: 2.6 },
  { id: 'sand', ramp: ['#9a6420', '#d9a04a', '#f3d38a', '#fff0c4'], cut: [.2, .42, .58, .82], tint: '#f0c56e', f: 1.5, flow: 2.2 },
  { id: 'gray', ramp: ['#4a443f', '#857c72', '#b9afa1', '#e6ddcf'], cut: [.22, .42, .56, .8], tint: '#c9beae', f: 3.6, pits: 1 }
];
export const GAS = [
  { id: 'amber', bands: ['#8a4a24', '#d9995a', '#f6dcae', '#b9683a', '#f1c58c', '#a5562e', '#e9b97e'], tint: '#eab070', spot: '#c4472a' },
  { id: 'ringed', bands: ['#b98a45', '#e8cc8c', '#fbeab8', '#d0a45c', '#f1d999'], tint: '#f0d28e', ring: 1 },
  { id: 'deep', bands: ['#173a8c', '#2f6fd0', '#62a9ee', '#2457b4', '#8cc8f6'], tint: '#6aaaf2', spot: '#122f70' },
  { id: 'rose', bands: ['#8c2f55', '#d9698c', '#f8b7c4', '#b5476f', '#ee93aa'], tint: '#f08eac' }
];
const LAVA = { ramp: ['#ffe9a0', '#ff9a2e', '#d8380f', '#3b0f0c'], cut: [.34, .44, .52, .64], f: 2.8 };
const cache = new Map(), TW = 208, TH = 104;
function paint(v) { // 위도·경도 띠. 원 안에서 옆으로 밀면 도는 것처럼 보인다
  const c = cvs(TW, TH), g = c.getContext('2d'), im = g.createImageData(TW, TH), D = im.data, col = (v.ramp || v.bands).map(hex), cap = v.cap && hex(v.cap), spot = v.spot && hex(v.spot), o = (v.id || 'x').charCodeAt(0) * 3.1;
  for (let y = 0; y < TH; y++) for (let x = 0; x < TW; x++) {
    const la = (y / (TH - 1) - .5) * Math.PI, lo = x / TW * TAU, X = Math.cos(la) * Math.cos(lo), Y = Math.sin(la), Z = Math.cos(la) * Math.sin(lo); let R, G, B;
    if (v.bands) {
      const w = fbm(X * 2.2 + o, Y * 5, Z * 2.2, 3) - .5, t = clamp((Y + w * .3) * .5 + .5, 0, .999) * (col.length * 1.6), i = Math.floor(t), a = col[i % col.length], b = col[(i + 1) % col.length], k = clamp((t - i - .3) / .4), s = .9 + .24 * (fbm(X * 7, Y * 26, Z * 7 + o, 2) - .3);
      [R, G, B] = a.map((q, j) => lerp(q, b[j], k * k * (3 - 2 * k)) * s); if (spot) { const dl = (lo - 2.2) * 1.0, dy = (la - .42) * 2.1, q = clamp(1.5 - (dl * dl + dy * dy) * 14); if (q > 0) { R = lerp(R, spot[0], q * .85); G = lerp(G, spot[1], q * .85); B = lerp(B, spot[2], q * .85); } }
    } else {
      let t = fbm(X * v.f + o, Y * v.f * (v.flow || 1), Z * v.f, 4); t = clamp((t - .5) * 1.5 + .5); const q = v.cut; let i = 0; while (i < q.length - 2 && t > q[i + 1]) i++; const k = clamp((t - q[i]) / (q[i + 1] - q[i])), a = col[i], b = col[i + 1]; [R, G, B] = a.map((z, j) => lerp(z, b[j], k));
      if (v.pits) { const h = n3(X * 7 + 3, Y * 7, Z * 7); if (h > .7) { const d = 1 - (h - .7) * 1.5; R *= d; G *= d; B *= d; } }
      if (cap) { const e = clamp((Math.abs(Y) - .84 + (t - .5) * .22) * 12); R = lerp(R, cap[0], e); G = lerp(G, cap[1], e); B = lerp(B, cap[2], e); }
      if (v.cloud) { const e = clamp((fbm(X * 2.6 - o, Y * 4.2, Z * 2.6 + 7, 3) - v.cloud + .1) * 6) * .85; R = lerp(R, 255, e); G = lerp(G, 255, e); B = lerp(B, 255, e); }
    }
    const i = (y * TW + x) * 4; D[i] = R; D[i + 1] = G; D[i + 2] = B; D[i + 3] = 255;
  }
  g.putImageData(im, 0, 0); return c;
}
export const skin = (v) => { let c = cache.get(v); if (!c) cache.set(v, c = paint(v)); return c; };
/** 시간이 날 때 하나씩 미리 그려 둔다. 다 그렸으면 false */
const queue = [LAVA, ...ROCK, ...GAS]; export const warm = () => { const v = queue.find((q) => !cache.has(q)); if (v) skin(v); return !!v; };

/* 빛은 +x 쪽에서 온다. 돌려서 얹는다 */
const SHADE = (() => { const S = 160, c = cvs(S), g = c.getContext('2d'), im = g.createImageData(S, S), D = im.data; for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const X = (x + .5) / S * 2 - 1, Y = (y + .5) / S * 2 - 1, q = X * X + Y * Y, i = (y * S + x) * 4; if (q > 1) continue; const Z = Math.sqrt(1 - q), l = X * .8 + Z * .6, d = clamp(l * 1.15 + .1), rim = (1 - Z) ** 2.2, sp = clamp((X * .52 + Y * -.1 + Z * .85 - .955) * 22), li = Math.max(sp * .55, rim * clamp(l * 1.6) * .7), dk = (1 - d) ** 1.15 * .93; if (li > dk) { D[i] = 255; D[i + 1] = 250; D[i + 2] = 232; D[i + 3] = li * 255; } else { D[i] = 4; D[i + 1] = 8; D[i + 2] = 26; D[i + 3] = dk * 255; } if (q > .94) D[i + 3] *= 1; } g.putImageData(im, 0, 0); return c; })();
const glows = new Map();
export function glow(color) { let c = glows.get(color); if (c) return c; c = cvs(128); const g = c.getContext('2d'), q = g.createRadialGradient(64, 64, 0, 64, 64, 64), [r, a, b] = hex(color); for (const [t, o] of [[0, 1], [.12, .72], [.28, .36], [.5, .13], [.75, .035], [1, 0]]) q.addColorStop(t, `rgba(${r},${a},${b},${o})`); g.fillStyle = q; g.fillRect(0, 0, 128, 128); glows.set(color, c); return c; }

export function planet(g, x, y, r, v, spin, light, hot = 0) {
  const t = skin(v), w = r * 4, off = ((spin % 1) + 1) % 1 * w; g.save(); g.translate(x, y);
  if (v.ring) ring(g, r, -1);
  g.save(); g.beginPath(); g.arc(0, 0, r, 0, 7); g.clip(); g.rotate(-.32); g.drawImage(t, -r - off, -r, w, r * 2); if (off > w - r * 2) g.drawImage(t, -r - off + w - .5, -r, w, r * 2);
  if (hot > .02) { g.globalAlpha = Math.min(1, hot); const l = skin(LAVA); g.drawImage(l, -r - off, -r, w, r * 2); if (off > w - r * 2) g.drawImage(l, -r - off + w - .5, -r, w, r * 2); g.globalAlpha = 1; }
  g.restore(); g.save(); g.rotate(light); g.globalAlpha = 1 - Math.min(.75, hot * .8); const s = r * 1.015; g.drawImage(SHADE, -s, -s, s * 2, s * 2); g.restore();
  if (v.ring) ring(g, r, 1); g.restore();
}
function ring(g, r, side) { g.save(); g.rotate(-.42); g.scale(1, .3); for (const [q, w, c] of [[1.52, .2, 'rgba(214,176,112,.85)'], [1.78, .22, 'rgba(247,226,176,.9)'], [2.04, .14, 'rgba(196,154,92,.75)']]) { g.strokeStyle = c; g.lineWidth = r * w; g.beginPath(); g.arc(0, 0, r * q, side > 0 ? 0 : Math.PI, side > 0 ? Math.PI : TAU); g.stroke(); } g.restore(); }

/* ---------- 해: 빛살과 얼굴 ---------- */
const suns = new Map();
function sunArt(red) {
  const k = red ? 'r' : 'y'; if (suns.has(k)) return suns.get(k); const S = 320, m = S / 2, r = S * .2, A = red ? ['#ffd9a0', '#f2603a', '#a81f1c', '#5c0f12'] : ['#fffbe0', '#ffd75a', '#f09a1f', '#7a3a08'];
  const rays = cvs(S), g = rays.getContext('2d'); g.translate(m, m); for (let i = 0; i < 24; i++) { g.save(); g.rotate(i / 24 * TAU); const q = g.createLinearGradient(r, 0, r * 2.4, 0); q.addColorStop(0, A[1]); q.addColorStop(1, A[2]); g.fillStyle = q; g.beginPath(); if (i % 2) { g.moveTo(r * .9, -r * .13); g.bezierCurveTo(r * 1.4, -r * .42, r * 1.55, r * .3, r * 2.3, 0); g.bezierCurveTo(r * 1.6, r * .5, r * 1.4, -.05 * r, r * .9, r * .16); } else { g.moveTo(r * .9, -r * .17); g.lineTo(r * 1.95, 0); g.lineTo(r * .9, r * .17); } g.fill(); g.restore(); }
  const face = cvs(S), f = face.getContext('2d'); f.translate(m, m); const q = f.createRadialGradient(-r * .3, -r * .35, r * .1, 0, 0, r * 1.02); q.addColorStop(0, A[0]); q.addColorStop(.55, A[1]); q.addColorStop(1, A[2]); f.fillStyle = q; f.beginPath(); f.arc(0, 0, r, 0, 7); f.fill(); f.strokeStyle = f.fillStyle = A[3]; f.lineCap = 'round'; f.lineWidth = r * .065;
  f.fillStyle = red ? 'rgba(255,190,130,.35)' : 'rgba(255,140,60,.38)'; for (const s of [-1, 1]) { f.beginPath(); f.arc(s * r * .52, r * .2, r * .17, 0, 7); f.fill(); } f.beginPath(); for (const s of [-1, 1]) { f.moveTo(s * r * .54, -r * .28); f.quadraticCurveTo(s * r * .34, -r * .45, s * r * .16, -r * .28); if (red) { f.moveTo(s * r * .5, -r * .06); f.quadraticCurveTo(s * r * .34, r * .08, s * r * .18, -r * .06); } } f.moveTo(0, -r * .16); f.quadraticCurveTo(-r * .14, r * .16, r * .05, r * .19); f.moveTo(-r * .32, r * .42); f.quadraticCurveTo(0, r * (red ? .56 : .68), r * .32, r * .42); f.stroke(); if (!red) { f.fillStyle = A[3]; for (const s of [-1, 1]) { f.beginPath(); f.ellipse(s * r * .34, -r * .08, r * .075, r * .1, 0, 0, 7); f.fill(); } }
  const o = { rays, face, k: S / r / 2 }; suns.set(k, o); return o;
}
export function sun(g, x, y, r, red, time, still, bare) {
  const a = sunArt(red), s = r * a.k; g.save(); g.translate(x, y); g.globalCompositeOperation = 'lighter'; const G = glow(red ? '#ff5a2c' : '#ffb347'), q = r * (6.2 + (still ? 0 : Math.sin(time * 1.7 + x * .01) * .35)); g.globalAlpha = .8; if (!bare) g.drawImage(G, -q, -q, q * 2, q * 2); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
  g.save(); g.rotate(still ? 0 : time * .16); const z = 1 + (still ? 0 : Math.sin(time * 2.3) * .035); g.scale(z, z); g.drawImage(a.rays, -s, -s, s * 2, s * 2); g.restore(); g.rotate(still ? 0 : Math.sin(time * .6) * .08); g.drawImage(a.face, -s, -s, s * 2, s * 2); g.restore();
}
let holeArt = null;
export function hole(g, x, y, r, time, still, bare) {
  if (!holeArt) { const S = 320, c = holeArt = cvs(S), h = c.getContext('2d'), R = rng(5); h.translate(S / 2, S / 2); h.globalCompositeOperation = 'lighter'; h.lineCap = 'round'; for (let i = 0; i < 420; i++) { const q = 46 + R() ** 1.6 * 108, a = R() * TAU, l = .3 + R() * .9, t = (q - 46) / 108; h.strokeStyle = `hsla(${lerp(46, 14, t)},100%,${lerp(82, 46, t)}%,${.34 * (1 - t) + .05})`; h.lineWidth = 1 + R() * 2.6; h.beginPath(); h.arc(0, 0, q, a, a + l); h.stroke(); } }
  g.save(); g.translate(x, y); g.globalCompositeOperation = 'lighter'; g.globalAlpha = .7; const G = glow('#ff8a3c'), q = r * (bare ? 2.4 : 4.6); g.drawImage(G, -q, -q, q * 2, q * 2); g.globalAlpha = 1; const s = r * 2.7; g.save(); g.rotate(-.35); g.scale(1, .5); g.rotate(still ? 0 : -time * 2.1); g.drawImage(holeArt, -s, -s, s * 2, s * 2); g.restore(); g.globalCompositeOperation = 'source-over'; g.fillStyle = '#02030a'; g.beginPath(); g.arc(0, 0, r * .74, 0, 7); g.fill(); g.strokeStyle = '#ffe9bd'; g.lineWidth = Math.max(1.4, r * .07); g.beginPath(); g.arc(0, 0, r * .8, 0, 7); g.stroke();
  g.save(); g.beginPath(); g.rect(-s, 0, s * 2, s); g.rotate(-.35); g.clip(); g.scale(1, .5); g.rotate(still ? 0 : -time * 2.1); g.globalCompositeOperation = 'lighter'; g.globalAlpha = .8; g.drawImage(holeArt, -s, -s, s * 2, s * 2); g.restore(); g.restore();
}

/* ---------- 남색 해도 ---------- */
export function chart(w, h, d, phone) {
  const c = cvs(w * d, h * d), g = c.getContext('2d'), R = rng(77); g.scale(d, d); const b = g.createRadialGradient(w / 2, h * .48, 0, w / 2, h * .48, Math.hypot(w, h) * .56); b.addColorStop(0, '#1c3e63'); b.addColorStop(.5, '#122a4a'); b.addColorStop(1, '#071127'); g.fillStyle = b; g.fillRect(0, 0, w, h);
  const n = cvs(256), ng = n.getContext('2d'), im = ng.createImageData(256, 256); for (let i = 0; i < 65536; i++) { const v = R() * 255; im.data.set([v * .7, v * .85, v, 10 + R() * 12], i * 4); } ng.putImageData(im, 0, 0); g.fillStyle = g.createPattern(n, 'repeat'); g.fillRect(0, 0, w, h);
  for (let i = 0; i < 16; i++) { const x = R() * w, y = R() * h, r = 80 + R() * 240, q = g.createRadialGradient(x, y, 0, x, y, r), t = R() < .5 ? '64,140,160' : '96,74,150'; q.addColorStop(0, `rgba(${t},${.05 + R() * .07})`); q.addColorStop(1, `rgba(${t},0)`); g.fillStyle = q; g.fillRect(0, 0, w, h); }
  for (let i = 0; i < w * h / 1500; i++) { const x = R() * w, y = R() * h, s = R() ** 4 * 1.5 + .4; g.fillStyle = R() < .3 ? 'rgba(255,214,150,.8)' : `rgba(220,236,255,${.25 + R() * .5})`; g.beginPath(); g.arc(x, y, s, 0, 7); g.fill(); if (s > 1.35) { g.strokeStyle = 'rgba(255,240,205,.45)'; g.lineWidth = .7; g.beginPath(); g.moveTo(x - 5, y); g.lineTo(x + 5, y); g.moveTo(x, y - 5); g.lineTo(x, y + 5); g.stroke(); } }
  for (const x of phone ? [w / 2] : [w / 3, w * 2 / 3]) { const q = g.createLinearGradient(x - 14, 0, x + 14, 0); q.addColorStop(0, 'rgba(0,4,16,0)'); q.addColorStop(.48, 'rgba(0,4,16,.2)'); q.addColorStop(.52, 'rgba(180,215,240,.09)'); q.addColorStop(1, 'rgba(180,215,240,0)'); g.fillStyle = q; g.fillRect(x - 14, 0, 28, h); }
  const m = phone ? 6 : 22, t = phone ? 5 : 9; g.save(); g.beginPath(); g.rect(m + t + 4, m + t + 4, w - 2 * (m + t + 4), h - 2 * (m + t + 4)); g.clip(); const cx = phone ? w / 2 : 158, cy = phone ? h / 2 : h - 212; for (let i = 0; i < 32; i++) { const a = i / 32 * TAU; g.strokeStyle = i % 4 ? 'rgba(227,189,109,.055)' : 'rgba(227,189,109,.13)'; g.lineWidth = 1; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * 3000, cy + Math.sin(a) * 3000); g.stroke(); } g.restore();
  const gold = g.createLinearGradient(0, 0, w, h); for (let i = 0; i <= 6; i++) gold.addColorStop(i / 6, i % 2 ? '#f0d28c' : '#b0843c'); g.strokeStyle = g.fillStyle = gold; g.lineWidth = 1.4; g.strokeRect(m, m, w - 2 * m, h - 2 * m); g.strokeRect(m + t, m + t, w - 2 * (m + t), h - 2 * (m + t)); g.lineWidth = .7; g.strokeRect(m + t + 4, m + t + 4, w - 2 * (m + t + 4), h - 2 * (m + t + 4)); const L = phone ? 26 : 40;
  const nx = Math.round((w - 2 * m) / L), ny = Math.round((h - 2 * m) / L); for (let i = 0; i < nx; i += 2) { const a = m + i * (w - 2 * m) / nx; g.fillRect(a, m, (w - 2 * m) / nx, t); g.fillRect(a, h - m - t, (w - 2 * m) / nx, t); } for (let i = 1; i < ny; i += 2) { const a = m + i * (h - 2 * m) / ny; g.fillRect(m, a, t, (h - 2 * m) / ny); g.fillRect(w - m - t, a, t, (h - 2 * m) / ny); }
  if (!phone) { // 금박 나침도
    const r = 78; g.save(); g.translate(158, h - 212); g.globalAlpha = .8; g.strokeStyle = GOLD; g.lineWidth = 1; g.beginPath(); g.arc(0, 0, r * .62, 0, 7); g.moveTo(r * .56, 0); g.arc(0, 0, r * .56, 0, 7); g.stroke(); for (const [k, len, wd, off] of [[8, .62, .10, Math.PI / 8], [4, .80, .14, Math.PI / 4], [4, 1, .17, 0]]) for (let i = 0; i < k; i++) { g.save(); g.rotate(off + i * TAU / k); for (const s of [-1, 1]) { g.beginPath(); g.moveTo(0, 0); g.lineTo(s * r * wd, -r * wd); g.lineTo(0, -r * len); g.closePath(); g.fillStyle = s < 0 ? '#12294a' : i || off ? GOLD : '#e8663c'; g.fill(); g.stroke(); } g.restore(); } g.fillStyle = CREAM; g.font = '700 15px "Nanum Myeongjo", serif'; g.textAlign = 'center'; g.fillText('북', 0, -r - 7); g.restore();
  }
  return c;
}
