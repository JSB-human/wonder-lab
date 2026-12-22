// 자라는 규칙: 눈(A) 하나가 해마다 마디(F)와 새 눈으로 바뀌는 확률 L-시스템
import { rng, clamp, lerp } from '../lib/kit.js';

const h32 = (a, b) => { let h = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 0x51ed27, 0xc2b2ae35); h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); return (h ^ h >>> 13) >>> 0; };
const toward = (a, t, k) => a + (t - a) * k;
export const SPECIES = {
  plum: { n: '매화', rule: 'A → F [± A] ∓ A', len: [66, 56, 44, 33, 25], space: .74, crowd: 2, maxOrd: 4, tip: .95, thick: 2.1, years: 8,
    kids(n, abs, r) { const side = n.side, o = []; const j = n.ord ? .16 + r() * .34 : .26 + r() * .34; o.push({ rel: -side * j + (n.ord ? -abs * .06 : -abs * .42), ord: n.ord, side: -side }); if (n.depth > 0 && r() < .86) o.push({ rel: side * (.78 + r() * .5), ord: n.ord + 1, side: r() < .5 ? 1 : -1 }); if (n.ord < 2 && n.depth > 2 && r() < .3) o.push({ rel: -side * (.9 + r() * .3), ord: n.ord + 2, side }); return o; } },
  pine: { n: '소나무', rule: 'A → F F [± B] A,  B → F [+ B] [− B]', len: [58, 50, 34, 24, 18], space: .80, crowd: 2, maxOrd: 4, tip: 1.15, thick: 2.3, years: 9,
    kids(n, abs, r) { const s = n.side, o = []; if (!n.ord) { const lean = Math.sin(n.depth * 1.35 + n.ph) * .55; o.push({ rel: lean - abs, ord: 0, side: -s }); if (n.depth > 1) o.push({ rel: s * (1.32 + r() * .22) - abs, ord: 1, side: -s }); if (n.depth > 4 && r() < .5) o.push({ rel: -s * (1.2 + r() * .3) - abs, ord: 2, side: s }); } else { const dir = Math.sign(abs) || 1; o.push({ rel: toward(abs, dir * (1.42 + Math.sin(n.depth * 2.1) * .28), .6) - abs, ord: n.ord, side: -s }); o.push({ rel: -dir * (.6 + r() * .35), ord: n.ord + 1, side: s }); if (r() < .7) o.push({ rel: dir * (.35 + r() * .3), ord: n.ord + 1, side: -s }); } return o; } },
  maple: { n: '단풍', rule: 'A → F [+ A] [− A]', len: [74, 58, 47, 38, 30, 25, 21, 18], space: .62, crowd: 2, maxOrd: 9, tip: .85, thick: 1.9, years: 7,
    kids(n, abs, r) { const w = .30 + r() * .22, sk = (r() - .5) * .3, up = -abs * .12, o = [{ rel: w + sk + up, ord: n.ord + 1, side: 1 }, { rel: -w + sk + up, ord: n.ord + 1, side: -1 }]; if (n.depth === 0) return [{ rel: .22 * n.side, ord: 0, side: -n.side }]; if (r() < .22) o.push({ rel: sk * .4, ord: n.ord + 1, side: 1 }); return o; } },
  willow: { n: '버들', rule: 'A → F [± B] A,  B → F ↓ B', len: [70, 62, 40, 36], space: .42, crowd: 3, maxOrd: 3, tip: .72, thick: 2, years: 9,
    kids(n, abs, r) { const s = n.side, o = []; if (!n.ord) { if (n.depth < 5) o.push({ rel: -s * (.12 + r() * .24) - abs * .4, ord: 0, side: -s }); if (n.depth > 1) { o.push({ rel: s * (.55 + r() * .35), ord: 1, side: s }); if (r() < .7) o.push({ rel: -s * (.5 + r() * .4), ord: 1, side: -s }); } } else if (n.ord === 1) { const d = Math.sign(abs) || s; o.push({ rel: toward(abs, d * 2.1, .30) - abs, ord: Math.abs(abs) > 1.5 ? 2 : 1, side: s }); o.push({ rel: toward(abs, d * 2.9, .62) - abs, ord: 2, side: s }); if (r() < .4) o.push({ rel: -d * (.5 + r() * .3), ord: 1, side: -s }); } else { const d = Math.sign(abs) || s; o.push({ rel: toward(abs, d * (3.02 + r() * .1), .55) - abs, ord: n.ord, side: s }); if (r() < .18) o.push({ rel: toward(abs, d * 2.7, .4) - abs - d * .2, ord: 2, side: s }); } return o; } }
};
const CAP = 900;

export class Tree {
  constructor(sp, seed, par = {}) { this.sp = sp; this.seed = seed; this.par = { ang: 1, len: 1, ...par }; this.def = SPECIES[sp]; this.nodes = []; this.year = 0; this.ops = []; this.byId = new Map(); this.clock = 0; const r = rng(h32(seed, 7)); this.add(null, { rel: (r() - .5) * .5, ord: 0, side: r() < .5 ? 1 : -1 }, 0); this.sizes(); this.rest(); }
  add(par, k, i) {
    const id = par ? h32(par.id, i + 1) : h32(this.seed, 1), r = rng(h32(id, this.seed)), L = this.def.len, n = { id, par, kids: [], rel: k.rel, ord: k.ord, side: k.side, depth: par ? par.depth + 1 : 0, ph: r() * 6.28, year: this.year, bud: true, tries: 0, bend: 0, dorm: 0, r: .3, rT: .5, t0: this.clock, x: 0, y: 0, x1: 0, y1: 0, a: 0, tip: 0 };
    n.len = L[Math.min(k.ord, L.length - 1)] * (.84 + r() * .32) * (k.ord ? Math.max(.62, 1 - n.depth * .022) : Math.max(.5, 1 - n.depth * .085)) * (k.sprout ? 1.1 : 1);
    n.leaves = Array.from({ length: 6 }, (_, j) => ({ t: (j + .3 + r() * .7) / 6, s: j % 2 ? 1 : -1, a: r(), z: r(), c: r(), d: r(), p: r() * 6.28 })); if (par) par.kids.push(n); this.nodes.push(n); this.byId.set(id, n); return n;
  }
  rest() { for (const n of this.nodes) { const p = n.par; n.ra = (p ? p.ra : 0) + n.rel * (n.depth ? this.par.ang : 1) + n.bend; const L = n.len * this.par.len; n.rx0 = p ? p.rx : 0; n.ry0 = p ? p.ry : 0; n.rx = n.rx0 + Math.sin(n.ra) * L; n.ry = n.ry0 + Math.cos(n.ra) * L; } }
  /** 한 해: 살아 있는 눈마다 규칙을 한 번 적용 */
  grow(clock = this.clock) {
    this.clock = clock; this.year++; this.rest(); const list = this.nodes.slice(), d = this.def; let born = 0;
    for (const n of list) {
      if (!n.bud && !n.dorm) continue; const r = rng(h32(n.id, this.year * 31)); let kids = n.dorm ? [{ rel: .5 + r() * .4, ord: Math.min(n.ord + 1, d.maxOrd), side: 1, sprout: 1 }, { rel: -.5 - r() * .4, ord: Math.min(n.ord + 1, d.maxOrd), side: -1, sprout: 1 }] : d.kids(n, n.ra, r), made = 0; const base = n.dorm ? 10 + this.year * 4 : 0;
      for (let i = 0; i < kids.length; i++) {
        const k = kids[i]; if (k.ord > d.maxOrd || this.nodes.length >= CAP) continue; const a = n.ra + k.rel * this.par.ang, L = d.len[Math.min(k.ord, d.len.length - 1)] * this.par.len, x = n.rx + Math.sin(a) * L, y = n.ry + Math.cos(a) * L; if (y < (this.sp === 'willow' ? 6 : 48) || Math.abs(x) > 330) continue;
        const R = (L * d.space) ** 2; let c = 0; for (const m of this.nodes) if (m !== n && m.par !== n && (m.rx - x) ** 2 + (m.ry - y) ** 2 < R && ++c >= d.crowd) break; if (c >= d.crowd) continue;
        const q = this.add(n, k, base + i); q.rx0 = n.rx; q.ry0 = n.ry; q.ra = a; q.rx = n.rx + Math.sin(a) * q.len * this.par.len; q.ry = n.ry + Math.cos(a) * q.len * this.par.len; q.t0 = clock + r() * .5; made++; born++;
      }
      n.dorm = 0; if (made || ++n.tries > 2) n.bud = false;
    }
    this.sizes(); return born;
  }
  sizes() { for (const n of this.nodes) { n.sum = 0; n.tip = 0; } for (let i = this.nodes.length - 1; i >= 0; i--) { const n = this.nodes[i], own = this.def.tip ** 2.15 * (1 + (this.year - n.year) * .10); n.s = Math.max(own, n.sum) + own * .12; n.rT = n.s ** (1 / 2.15) * (n.ord === 0 && n.depth < 6 ? lerp(this.def.thick, 1, n.depth / 6) : 1); if (n.par) { n.par.sum += n.s; n.par.tip = Math.max(n.par.tip, n.tip + 1); } } }
  subtree(n) { const s = new Set([n]); for (const m of this.nodes) if (m.par && s.has(m.par)) s.add(m); return s; }
  cut(n) { if (!n.par) return null; const s = this.subtree(n); this.nodes = this.nodes.filter((m) => !s.has(m)); for (const m of s) this.byId.delete(m.id); n.par.kids = n.par.kids.filter((k) => k !== n); n.par.dorm = 1; n.par.tries = 0; this.sizes(); return s; }
  apply(op) { const n = this.byId.get(op.id); if (!n) return; if (op.k === 'c') this.cut(n); else n.bend = clamp(n.bend + op.v, -1.3, 1.3); }
  static replay(sp, seed, par, years, ops) { const t = new Tree(sp, seed, par); for (const o of ops) if (o.y === 0) t.apply(o); for (let y = 1; y <= years; y++) { t.grow(-99); for (const o of ops) if (o.y === y) t.apply(o); } t.ops = ops.slice(); for (const n of t.nodes) { n.t0 = -99; n.r = n.rT; } return t; }
  /** 화면에 그릴 자세: 바람과 자라는 정도를 반영 */
  pose(clock, wind, t, dt) {
    const g = Math.min(1, dt * 1.6), A = this.par.ang, S = this.par.len; for (const n of this.nodes) {
      const p = n.par, gr = clamp((clock - n.t0) / 1.5), e = gr * gr * (3 - 2 * gr); n.g = e; n.r += (n.rT * (.25 + .75 * e) - n.r) * g; const flex = this.sp === 'willow' && n.ord >= 2 ? .055 : .05 / (1 + n.r * 1.5), w = wind * flex * (Math.sin(t * 1.3 + n.y * .006 - n.x * .010) * .7 + Math.sin(t * 2.9 + n.ph) * .3 + .35);
      n.a = (p ? p.a : 0) + n.rel * (n.depth ? A : 1) + n.bend + w; const L = n.len * S * e; n.x = p ? p.x1 : 0; n.y = p ? p.y1 : 0; n.x1 = n.x + Math.sin(n.a) * L; n.y1 = n.y + Math.cos(n.a) * L;
    }
  }
}
