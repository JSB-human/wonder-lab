/* 넘어가는 글자판. 바뀌는 칸만 다시 그린다(배터리를 아끼려고). 글자 면은 미리 그려 두고 반으로 접어 넘긴다. */
import { clamp, reduced } from '../lib/kit.js';

const FONT = '"Do Hyeon", "Noto Sans KR", sans-serif', NUM = [...'0123456789'];
export const SPIN = [...'가나다라마바사아자차카타파하고노도로모보소오조초코호구누두루무부수우주추크흐기니'];
const INK = { name: ['#2b3033', '#1d2123', '#f4ecd8'], val: ['#262a2c', '#181b1d', '#ffd98a'], unit: ['#c9c2ad', '#b5ad95', '#23262a'], stay: ['#262a2c', '#181b1d', '#fff3d6'], dest: ['#c2452d', '#a93823', '#fff6e2'] };

export function makeBoard(canvas) {
  const c = canvas.getContext('2d', { alpha: false }); let dpr = 1, atlas = new Map(), all = [], out = null, color = ['#c2452d', '#a93823'];
  const rr = (g, x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); };
  function face(ch, w, h, kind) {
    const k = `${kind}|${w}|${h}|${ch}`; let f = atlas.get(k); if (f) return f;
    f = document.createElement('canvas'); f.width = Math.round(w * dpr); f.height = Math.round(h * dpr); const g = f.getContext('2d'), W = f.width, H = f.height, [a, b, ink] = kind === 'dest' ? [...color, '#fff6e2'] : INK[kind];
    const up = g.createLinearGradient(0, 0, 0, H / 2), dn = g.createLinearGradient(0, H / 2, 0, H); up.addColorStop(0, b); up.addColorStop(1, a); dn.addColorStop(0, b); dn.addColorStop(0.35, a); dn.addColorStop(1, b); g.fillStyle = '#0c0e0f'; g.fillRect(0, 0, W, H);
    g.fillStyle = up; rr(g, 0, 0, W, H / 2, [2.5 * dpr, 2.5 * dpr, 0, 0]); g.fill(); g.fillStyle = dn; rr(g, 0, H / 2, W, H / 2, [0, 0, 2.5 * dpr, 2.5 * dpr]); g.fill(); g.fillStyle = 'rgba(255,255,255,.09)'; g.fillRect(0, 0, W, Math.max(1, dpr * 0.8));
    if (ch === ',' || ch === '.') { /* 쉼표와 점이 멀리서도 갈리게 직접 그린다 */
      const s = H * 0.115, x = W / 2, y = H * 0.72; g.fillStyle = ink; if (ch === '.') g.fillRect(x - s * 0.72, y - s * 0.6, s * 1.45, s * 1.45); else { g.beginPath(); g.arc(x, y - s * 0.1, s * 0.82, 0, 7); g.fill(); g.beginPath(); g.moveTo(x + s * 0.82, y - s * 0.1); g.quadraticCurveTo(x + s * 0.9, y + s * 1.5, x - s * 0.75, y + s * 2); g.lineTo(x - s * 0.85, y + s * 1.55); g.quadraticCurveTo(x + s * 0.1, y + s * 1.2, x, y + s * 0.4); g.fill(); }
    } else if (ch && ch !== ' ') { let s = H * (kind === 'val' || kind === 'stay' ? 0.86 : 0.74); g.font = `400 ${s}px ${FONT}`; const m = g.measureText(ch).width, max = W * (ch.length > 1 ? 0.86 : 1.02); if (m > max) { s *= max / m; g.font = `400 ${s}px ${FONT}`; } g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; const q = g.measureText('가0'); g.fillText(ch, W / 2, H / 2 + (q.actualBoundingBoxAscent - q.actualBoundingBoxDescent) / 2); }
    g.fillStyle = 'rgba(0,0,0,.72)'; g.fillRect(0, H / 2 - dpr * 0.6, W, dpr * 1.2); g.fillStyle = 'rgba(0,0,0,.5)'; g.fillRect(0, H * 0.42, 1.6 * dpr, H * 0.16); g.fillRect(W - 1.6 * dpr, H * 0.42, 1.6 * dpr, H * 0.16); atlas.set(k, f); return f;
  }
  const cell = (x, y, w, h, kind) => { const o = { x, y, w, h, kind, cur: ' ', q: [], t: 0, wait: 0, dirty: true }; all.push(o); return o; };
  const run = (n, x, y, w, h, gap, kind) => Array.from({ length: n }, (_, i) => cell(x + i * (w + gap), y, w, h, kind));

  function layout(W, H, d) {
    const keep = out; dpr = d; atlas = new Map(); all = []; const wide = W > 700, L = { W, H, rows: [] }, P = wide ? Math.max(12, W * 0.022) : 10, low = H < 330;
    const head = wide ? (low ? 46 : 84) : clamp(H * 0.115, 48, 74), say = wide ? (low ? 26 : 46) : 44, lab = wide && !low ? 22 : 0, iw = W - P * 2, rh = Math.min((H - head - say - lab - 6) / 6, wide ? 66 : 92), top = head + lab;
    const pad = wide ? 7 : 6, big = head - (wide ? (low ? 12 : 26) : 16), bw = Math.round(big * (wide ? 0.88 : 0.82));
    L.dest = run(2, P, pad + 4, bw, big, 3, 'dest'); L.hang = { x: P + 2 * (bw + 3) + 8, y: pad + 4 + big, s: big };
    const sw = Math.floor(Math.min((iw - 2 * (bw + 3) - (wide ? 170 : 40)) / 11 - 2, big * 0.68)), sh = Math.min(big, Math.round(sw * 1.42)); L.stay = run(11, W - P - 11 * (sw + 2) + 2, pad + 4 + big - sh, sw, sh, 2, 'stay'); L.stayL = wide ? { x: L.stay[0].x - 14, y: pad + 4 + big - sh * 0.32, s: low ? 13 : 17 } : { x: W - P, y: pad + 4 + big - sh - 5, s: big - sh > 14 ? 13 : 0 };
    if (wide) {
      const uw = Math.round(clamp(iw * 0.1, 62, 104)), h = Math.round(rh - (low ? 5 : 9)), nw = Math.floor(Math.min((iw * 0.43) / 16 - 2, h * 0.76)), vw = Math.floor(Math.min((iw - 16 * (nw + 2) - uw - 34) / 11 - 2, h * 0.9)); L.lab = lab ? { y: top - 6, a: P, b: W - P - uw - 6 - 11 * (vw + 2), c: W - P - uw } : null;
      for (let i = 0; i < 6; i++) { const y = Math.round(top + i * rh + (rh - h) / 2); L.rows.push({ y: top + i * rh, h: rh, name: run(16, P, y, nw, h, 2, 'name'), val: run(11, W - P - uw - 6 - 11 * (vw + 2), y, vw, h, 2, 'val'), unit: run(1, W - P - uw, y, uw, h, 0, 'unit'), bar: { x: P, y: y + h + 1.5, w: iw } }); }
    } else {
      const nw = Math.floor(iw / 16 - 1.5), nh = Math.round(Math.min(rh * 0.4 - 1, nw * 1.36)), uw = Math.round(iw * 0.17), vh = Math.round(Math.min(rh - nh - 9, 46)), vw = Math.floor((iw - uw - 4) / 11 - 1.5), slack = (rh - nh - vh - 3) / 2;
      for (let i = 0; i < 6; i++) { const y = Math.round(top + i * rh + slack); L.rows.push({ y: top + i * rh, h: rh, name: run(16, P, y, nw, nh, 1.5, 'name'), val: run(11, P, y + nh + 3, vw, vh, 1.5, 'val'), unit: run(1, W - P - uw, y + nh + 3, uw, vh, 0, 'unit'), bar: { x: P, y: y + nh + vh + 4, w: iw } }); }
    }
    L.sayY = H - say; L.sayH = say; out = L;
    if (keep) { const copy = (a, b) => a.forEach((o, i) => { o.cur = b[i]?.q.length ? b[i].q.at(-1) : b[i]?.cur ?? ' '; }); copy(L.dest, keep.dest); copy(L.stay, keep.stay); L.rows.forEach((r, i) => { for (const k of ['name', 'val', 'unit']) copy(r[k], keep.rows[i][k]); }); }
    return L;
  }
  function frame(labels) {
    const { W, H } = out; c.setTransform(dpr, 0, 0, dpr, 0, 0); const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#16191b'); g.addColorStop(1, '#0d0f10'); c.fillStyle = g; c.fillRect(0, 0, W, H);
    c.textBaseline = 'alphabetic'; c.fillStyle = '#f4ecd8'; c.font = `400 ${out.hang.s * 0.62}px ${FONT}`; c.textAlign = 'left'; c.fillText('행', out.hang.x, out.hang.y - out.hang.s * 0.16);
    if (out.stayL.s) { c.font = `700 ${out.stayL.s}px "Noto Sans KR", sans-serif`; c.fillStyle = '#c9c0aa'; c.textAlign = 'right'; c.fillText(labels.stay, out.stayL.x, out.stayL.y); }
    if (out.lab) { c.font = '700 13px "Noto Sans KR", sans-serif'; c.fillStyle = '#a49c89'; c.textAlign = 'left'; c.fillText('일어난 일', out.lab.a, out.lab.y); c.fillText('지금까지', out.lab.b, out.lab.y); c.fillText('단위', out.lab.c, out.lab.y); }
    c.fillStyle = '#050606'; c.fillRect(0, out.sayY + 2, W, out.sayH); all.forEach((o) => { o.dirty = true; });
  }
  function put(o, ch, steps, wait) {
    const now = o.q.length ? o.q.at(-1) : o.cur; if (now === ch && !steps) return; if (reduced()) { o.cur = ch; o.q = []; o.dirty = true; return; }
    if (steps) { const pool = o.kind === 'name' || o.kind === 'dest' ? SPIN : NUM; o.q = Array.from({ length: steps }, () => (o.kind === 'unit' ? ' ' : pool[Math.random() * pool.length | 0])); o.q.push(ch); if (!o.t) o.wait = wait; }
    else if (o.q.length > 1) o.q[o.q.length - 1] = ch; else if (o.q.length === 1 && o.t > 0) o.q.push(ch); else o.q = [ch];
  }
  /** 글자 놓기. right면 오른쪽 맞춤, spin이면 여러 장을 거쳐 넘어간다 */
  function text(cells, s, { right = false, spin = 0, delay = 0 } = {}) { const a = cells.length === 1 ? [s] : [...s], n = cells.length, off = right ? n - a.length : 0; cells.forEach((o, i) => { const ch = a[i - off] ?? ' '; const blank = ch === ' ' && o.cur === ' '; put(o, ch, spin && !blank ? spin + (Math.random() * 3 | 0) : spin && Math.random() < 0.5 ? 1 : 0, delay + i * 0.028); }); }
  function blit(o) {
    const { x, y, w, h } = o, A = face(o.cur, w, h, o.kind); if (!o.q.length || o.t <= 0) { c.drawImage(A, x, y, w, h); return; }
    const B = face(o.q[0], w, h, o.kind), p = o.t, hw = A.width, hh = A.height / 2, m = h / 2; c.drawImage(B, 0, 0, hw, hh, x, y, w, m); c.drawImage(A, 0, hh, hw, hh, x, y + m, w, m);
    if (p < 0.5) { const k = Math.cos(p * Math.PI); c.drawImage(A, 0, 0, hw, hh, x, y + m * (1 - k), w, m * k); c.fillStyle = `rgba(0,0,0,${p * 0.9})`; c.fillRect(x, y + m * (1 - k), w, m * k); }
    else { const k = -Math.cos(p * Math.PI); c.fillStyle = `rgba(0,0,0,${0.4 * (1 - k)})`; c.fillRect(x, y + m, w, m); c.drawImage(B, 0, hh, hw, hh, x, y + m, w, m * k); c.fillStyle = `rgba(255,255,255,${0.13 * (1 - k)})`; c.fillRect(x, y + m, w, m * k); }
  }
  /** 움직이는 칸만 그린다. 이번에 넘어간 장수를 돌려준다 */
  function tick(dt) {
    let done = 0; for (const o of all) {
      if (o.wait > 0) { o.wait -= dt; continue; }
      if (o.q.length) { o.t += dt / (o.q.length > 1 ? 0.075 : 0.15); o.dirty = true; if (o.t >= 1) { o.cur = o.q.shift(); o.t = 0; done++; } }
      if (o.dirty) { blit(o); o.dirty = false; }
    }
    return done;
  }
  const bar = (i, f) => { const b = out.rows[i].bar; c.fillStyle = '#0a0b0c'; c.fillRect(b.x, b.y, b.w, 2.5); if (f != null) { c.fillStyle = '#e9a83c'; c.fillRect(b.x, b.y, b.w * clamp(f), 2.5); } };
  return { layout, frame, text, tick, bar, setColor(a, b) { if (color[0] === a) return; color = [a, b]; for (const k of [...atlas.keys()]) if (k.startsWith('dest')) atlas.delete(k); }, forget() { atlas = new Map(); }, get L() { return out; }, get busy() { return all.some((o) => o.q.length); } };
}
