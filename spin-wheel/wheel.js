/* 돌림판의 물리와 추첨. 그림과 따로 두어 '만 번 돌려 보기'와 실제 판이 같은 코드를 쓴다 */
export const TAU = Math.PI * 2, MU = .6, K = .4; // 느려지는 정도: dω/dt = -(MU + K·ω). 굴대 마찰(일정) + 공기 저항(속도에 비례)
export const rand = () => { const a = crypto.getRandomValues(new Uint32Array(2)); return (a[0] * 2 ** 21 + (a[1] >>> 11)) / 2 ** 53; }; // [0,1) 53비트
export const stopTime = (w0) => Math.log(1 + K * w0 / MU) / K;
export const angleAt = (w0, t) => { const T = Math.min(t, stopTime(w0)); return (w0 + MU / K) * (1 - Math.exp(-K * T)) / K - MU * T / K; };
export const speedAt = (w0, t) => (t >= stopTime(w0) ? 0 : (w0 + MU / K) * Math.exp(-K * t) - MU / K);
export const travel = (w0) => angleAt(w0, 1e9);
/** 손이 준 속도(hand)와 가장 가까우면서, 멈춘 자리가 고르게 뽑은 각도(u·2π)가 되는 처음 속도를 찾는다. 달라지는 거리는 반 바퀴 이내다 */
export function launch(from, hand, u = rand()) {
  const dir = Math.sign(hand) || 1, want = travel(Math.abs(hand)); let need = (((u * TAU - from) * dir) % TAU + TAU) % TAU; need += Math.round((want - need) / TAU) * TAU; if (need < 1) need += TAU; // 가장 약한 손(5.5rad/s)도 0.7바퀴 넘게 돌아서 실제로는 걸리지 않는 안전장치
  let lo = 0, hi = 200; for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; if (travel(m) < need) lo = m; else hi = m; } return { w0: (lo + hi) / 2, dir, need };
}
/** 판이 angle만큼 돌았을 때 맨 위 바늘이 가리키는 칸. 칸은 0도에서 시계 방향으로 넓이만큼 차지한다 */
export function pick(items, angle) { const sum = items.reduce((a, q) => a + q.w, 0); let p = ((-angle % TAU) + TAU) % TAU / TAU * sum; for (let i = 0; i < items.length; i++) { p -= items[i].w; if (p < 0) return i; } return items.length - 1; }
export function trial(items, n) { const c = Array(items.length).fill(0); let a = 0; for (let i = 0; i < n; i++) { const h = (8 + Math.random() * 10) * (Math.random() < .5 ? -1 : 1), L = launch(a, h); a = (a + L.dir * travel(L.w0)) % TAU; c[pick(items, a)]++; } return c; }
export const clean = (list) => (Array.isArray(list) ? list : []).slice(0, 20).map((q) => ({ t: String(q?.t ?? '').replace(/\s+/g, ' ').trim().slice(0, 16), w: Math.min(9, Math.max(1, Math.round(+q?.w) || 1)) })).filter((q) => q.t);
export const pack = (items) => btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(items.map((q) => [q.t, q.w]))))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export function unpack(s) { try { const b = Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)), l = clean(JSON.parse(new TextDecoder().decode(b)).map(([t, w]) => ({ t, w }))); return l.length >= 2 ? l : null; } catch { return null; } }
