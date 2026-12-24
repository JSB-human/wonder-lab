import { $, clamp, lerp, damp, fitCanvas, pointIn, audio, loop, haptic, reduced, rng, shader } from '../lib/kit.js';
import { fx } from '../lib/fx.js';

/* ---------- 식 ----------
 * 기온: Zubrin & McKay (1993) "Technological Requirements for Terraforming Mars"
 *   T평균 = 213.5 + 40√P(bar),  T극 = T평균 − 75/(1+5P),  T적도 = 1.1·T평균,  T(위도) = T적도 − (T적도−T극)·sin^1.5(위도)
 * 물의 포화 증기압: Buck (1996). 삼중점 611.657Pa.
 * 이산화탄소: NASA 2018-07-30 (Jakosky & Edwards, Nature Astronomy). 지금 6.36mbar(NASA 화성 자료표),
 *   극관은 기압을 두 배로, 흙은 지구 기압의 4%까지, 얕은 광물 5% 미만, 클래스레이트 5% 미만 → 모두 윗값으로 계산. */
const NOW = 636, TRIPLE = 611.657, SRC = [['극관의 드라이아이스', '극관', 636], ['흙에 붙은 CO₂', '흙', 4053], ['얕은 탄산염 광물', '광물', 5066], ['물 얼음 속 CO₂', '얼음 속', 5066]];
const esW = (t) => 611.21 * Math.exp((18.678 - t / 234.5) * (t / (257.14 + t))), esI = (t) => 611.15 * Math.exp((23.036 - t / 333.7) * (t / (279.82 + t)));
const inv = (f, p, a, b) => { for (let i = 0; i < 50; i++) { const m = (a + b) / 2; if (f(m) < p) a = m; else b = m; } return (a + b) / 2; };
const boilAt = (p) => (p < TRIPLE ? null : inv(esW, p, 0, 180)), sublAt = (p) => inv(esI, p, -120, 0.01);
const climate = (p, heat) => { const P = p / 1e5, m = 213.5 + heat + 40 * Math.sqrt(P), pole = m - 75 / (1 + 5 * P), eq = 1.1 * m, at = (l) => eq - (eq - pole) * Math.sin(l * Math.PI / 180) ** 1.5 - 273.15; return { mean: m - 273.15, eq: eq - 273.15, mid: at(45), pole: pole - 273.15 }; };
/** 순수한 물이 기압 p(Pa), 온도 t(°C)에서 되려는 상태 */
const phase = (p, t) => { if (p < TRIPLE) return t < sublAt(p) ? 'ice' : 'vapor'; if (t < 0) return 'ice'; return t < boilAt(p) ? 'water' : 'boil'; };

const st = { real: [false, false, false, false], air: 0, heat: 0, found: new Set() }, now = { p: NOW, heat: 0 };
try { const f = window.WonderLab?.load?.()?.['mars-terraform']?.finds; if (Array.isArray(f)) f.forEach((x) => { if (Number.isInteger(x) && x >= 0 && x < 5) st.found.add(x); }); } catch { /* 깨진 기록은 버린다 */ }
const airPa = () => (st.air / 100) ** 2 * 125000, realPa = () => NOW + SRC.reduce((s, r, i) => s + (st.real[i] ? r[2] : 0), 0), goalP = () => realPa() + airPa();
const cups = [{ name: '적도', key: 'eq' }, { name: '중위도', key: 'mid' }, { name: '극', key: 'pole' }].map((c) => ({ ...c, s: 'ice', fill: 1, mix: { ice: 1, water: 0 }, bub: [], t: 0, w: 0, temp: -60 }));
const FIND = ['찬물이 끓는 모습 보기', '알려진 이산화탄소 다 모으기', '몸속 물이 끓지 않는 기압 넘기', '적도에 물이 고이게 하기', '극까지 물이 고이게 하기'];

/* ---------- 풍경 ---------- */
const lc = $('#land'), lv = fitCanvas(lc, { maxDpr: 1 }); let gl = null, prog, tex, hgt = null; try { gl = shader(lc); } catch { gl = null; }
const TN = 512; if (gl) {
  const r = rng(77), P = Array.from({ length: 256 }, () => r()), h2 = (x, y, m) => P[(P[((x % m) + m) % m & 255] * 255 + ((y % m) + m) % m * 7 | 0) & 255], vn = (x, y, m) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return lerp(lerp(h2(i, j, m), h2(i + 1, j, m), u), lerp(h2(i, j + 1, m), h2(i + 1, j + 1, m), u), v); };
  const data = new Float32Array(TN * TN * 4), cr = Array.from({ length: 26 }, () => [r() * TN, r() * TN, 5 + r() * r() * 34]);
  for (let j = 0; j < TN; j++) for (let i = 0; i < TN; i++) { let h = 0, a = 0.5, f = 4; for (let o = 0; o < 7; o++) { const n = vn(i / TN * f, j / TN * f, f); h += a * (o < 3 ? 1 - Math.abs(n * 2 - 1) : n); a *= 0.48; f *= 2; } for (const [x, y, q] of cr) { let dx = Math.abs(i - x), dy = Math.abs(j - y); dx = Math.min(dx, TN - dx); dy = Math.min(dy, TN - dy); const d = Math.hypot(dx, dy) / q; if (d < 1.6) h += q / 34 * (d < 1 ? (d * d - 0.75) * 0.3 : 0.075 * (1 - (d - 1) / 0.6) ** 2); } data[(j * TN + i) * 4] = h; }
  hgt = data; tex = gl.texture(TN, TN, { data, f: true, wrap: gl.gl.REPEAT });
  prog = gl.program(`
uniform vec2 uRes; uniform float uT,uAir,uLvl,uIce,uFrost,uCloud,uMoss,uRain,uDust; uniform vec4 uHot[8],uRip[5]; uniform sampler2D uH;
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*vn(p);p=p*2.03+7.1;a*=.5;}return s;}
float H(vec2 p){float h=texture(uH,p*.021).r; float bowl=length((p-vec2(1.,13.))*vec2(.5,.82))+(h-.7)*5.; float rim=smoothstep(6.5,26.,bowl); return (h-.62)*mix(.7,9.5,rim*rim)-.25+rim*2.6+smoothstep(9.,15.,bowl)*.35;}
vec3 sun=normalize(vec3(.17,.165,.96)),lit=normalize(vec3(.55,.40,.50));
vec3 sky(vec3 d){float y=max(d.y,0.);vec3 dusty=mix(vec3(.82,.55,.35),vec3(.50,.31,.21),pow(y,.55)),blue=mix(vec3(.90,.84,.72),vec3(.05,.26,.62),pow(y,.46));vec3 c=mix(dusty,blue,uAir);float s=max(dot(d,sun),0.);
 c+=mix(vec3(.40,.52,.66),vec3(1.,.80,.50),uAir)*(pow(s,22.)*.30+pow(s,150.)*.35+pow(s,2600.)*5.);
 if(d.y>.01&&uCloud>.01){vec2 q=d.xz/(d.y+.12)*1.2+uT*.02;float n=fbm(q)+.12*fbm(q*4.),f=smoothstep(.72-.3*uCloud,.95,n);vec3 cl=mix(vec3(1.12,1.04,.95),vec3(.52,.55,.60),smoothstep(.75,1.15,n)*.6+uRain*.45);c=mix(c,cl,f*.85*smoothstep(.01,.16,d.y));} return c;}
void main(){
 vec2 p=(gl_FragCoord.xy-.5*uRes)/min(uRes.y,uRes.x*1.15); vec3 ro=vec3(0.,2.15,-3.2), rd=normalize(vec3(p.x,p.y-.10,1.15)); ro.y=max(ro.y,H(ro.xz)+.9);
 float t=.4,tl=t; bool hit=false; for(int i=0;i<120;i++){vec3 q=ro+rd*t;float d=q.y-H(q.xz);if(d<.0015*t){hit=true;break;}tl=t;t+=max(.02+.006*t,d*.42);if(t>90.)break;}
 if(hit){float a=tl,b=t;for(int i=0;i<6;i++){float m=.5*(a+b);vec3 q=ro+rd*m;if(q.y<H(q.xz))b=m;else a=m;}t=b;}
 vec3 c=sky(rd); float far=hit?t:1e3; vec3 fog=sky(normalize(vec3(rd.x,.03,rd.z)));
 float tw=rd.y<-.001?(uLvl-ro.y)/rd.y:1e4; bool wet=uLvl>-1.5&&tw>0.&&tw<far&&tw<80.;
 if(hit){vec3 q=ro+rd*t;float e=.012+.004*t;vec3 n=normalize(vec3(H(q.xz-vec2(e,0))-H(q.xz+vec2(e,0)),2.*e,H(q.xz-vec2(0,e))-H(q.xz+vec2(0,e))));
  float g=fbm(q.xz*6.),g2=vn(q.xz*34.),st=.5+.5*sin(q.y*15.+fbm(q.xz*1.3)*7.);
  vec3 a=mix(vec3(.47,.20,.10),vec3(.74,.42,.24),g); a=mix(a,vec3(.36,.17,.11),(1.-n.y)*1.1*st); float nr=1./(1.+t*.35),pb=vn(q.xz*58.),pc=vn(q.xz*130.); a*=.86+.28*g2+nr*((pb-.5)*.55+(pc-.5)*.5); n=normalize(n+vec3(pb-vn(q.xz*58.+vec2(.6,0)),0,pb-vn(q.xz*58.+vec2(0,.6)))*nr*1.4); n=normalize(n+vec3(g2-.5,0,vn(q.xz*31.+9.)-.5)*.28/(1.+t*.12));
  float hot=0.;for(int i=0;i<8;i++){vec2 v=(q.xz-uHot[i].xy)/uHot[i].z;float d2=dot(v,v);if(d2<9.)hot+=uHot[i].w*exp(-d2*1.6);}
  float sh=1.,k=.12;for(int i=0;i<22;i++){vec3 s=q+lit*k+vec3(0,.02,0);float d=s.y-H(s.xz);sh=min(sh,smoothstep(-.02,.09,d/k*1.2+.02));k*=1.32;if(sh<.01)break;}
  float wl=smoothstep(.16,.0,q.y-uLvl)*step(-1.2,uLvl); a*=1.-.45*wl*(1.-uIce); float ms=uMoss*1.25-fbm(q.xz*1.1+3.)-.22*max(q.y-uLvl,0.); a=mix(a,mix(vec3(.13,.27,.07),vec3(.34,.42,.12),g2*.7+pb*.4)*(.75+.5*g),smoothstep(.0,.22,ms)*smoothstep(.5,.8,n.y)*.92);
  a*=1.-.38*clamp(hot,0.,1.); float fr=uFrost*smoothstep(.55,.85,n.y+g*.35)*smoothstep(.35,.7,g+.12*(1.-sh))*(1.-clamp(hot*1.6,0.,1.)); a=mix(a,vec3(.86,.85,.84),fr*mix(.75,.35,smoothstep(3.,26.,t)));
  float li=max(dot(n,lit),0.); c=a*(li*sh*vec3(1.85,1.45,1.10)+mix(vec3(.36,.27,.21),vec3(.34,.38,.44),uAir)*(.55+.45*n.y)); c+=(a+.05)*vec3(2.6,1.45,.62)*hot;
  float dr=smoothstep(.46,.86,vn(vec2(q.x*.45+uT*1.5,q.z*1.5))*.65+vn(vec2(q.x*1.3+uT*2.6,q.z*4.2))*.35); c=mix(c,fog*1.02,dr*.30*uDust*smoothstep(.8,.95,n.y));
  c=mix(c,fog,1.-exp(-pow(t*mix(.021,.026,uAir),1.4)));}
 if(wet){vec3 q=ro+rd*tw;vec3 under=c;float dep=far-tw;vec2 w=q.xz;float f=1./(1.+tw*.09);vec2 rp=vec2(0.);for(int i=0;i<5;i++){vec2 v=w-uRip[i].xy;float s=.5+.09*tw,l=length(v)/s,k=l-uRip[i].z*1.5,m=uRip[i].w*exp(-k*k*5.);if(m>.002)rp+=normalize(v+1e-4)*sin(k*13.)*m;}
  rp+=uRain*.5*(vec2(vn(w*19.+uT*8.),vn(w*21.-uT*9.))-.5)*f;
  vec3 n=normalize(vec3((vn(w*3.1+uT*.7)-vn(w*3.1+vec2(3.,uT*.6)))+rp.x*3.,7./f,(vn(w*3.7-uT*.5)-vn(w*3.7+vec2(uT*.55,8.)))+rp.y*3.));vec3 r=reflect(rd,n);r.y=abs(r.y);
  vec3 rf=sky(r); float tt=.15;for(int i=0;i<28;i++){vec3 s=q+r*tt;if(s.y<H(s.xz)){rf=mix(vec3(.42,.22,.13),fog,.25+tt*.012);break;}tt*=1.24;}
  float fr=.04+.96*pow(1.-max(dot(-rd,n),0.),5.); vec3 wc=mix(under*vec3(.62,.8,.8),vec3(.035,.13,.14),1.-exp(-dep*.9)); wc=mix(wc,rf,fr); wc+=vec3(1.,.9,.7)*pow(max(dot(r,sun),0.),260.)*1.2;
  float cr=fbm(w*1.7),cl=smoothstep(.015,.0,abs(vn(w*1.1+cr*1.5)-.5)); vec3 ic=mix(vec3(.72,.77,.79),vec3(.9,.89,.86),cr)*(.72+.3*sun.y); ic=mix(ic,vec3(.4,.55,.6),cl*.6); ic=mix(ic,rf,fr*.35); wc=mix(wc,ic,uIce); c=mix(wc,fog,1.-exp(-pow(tw*.022,1.4)));}
 c=c*(1.+c*.12); c*=1.-.18*dot(p,p); c+= (hash(gl_FragCoord.xy+fract(uT))-.5)/160.; o=vec4(pow(clamp(c,0.,1.),vec3(.4545+.12)),1.);}`);
}
const sc = { air: 0, lvl: -1.7, ice: 1, frost: 0.4, cloud: 0, moss: 0, rain: 0 };
/** 셰이더의 땅 높이와 같은 식. 손가락이 닿은 땅을 찾는 데 쓴다 */
const sst = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
function ground(x, z) {
  if (!hgt) return 0; const u = x * 0.021 * TN - 0.5, v = z * 0.021 * TN - 0.5, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, q = (m, n) => hgt[(((n % TN + TN) % TN) * TN + (m % TN + TN) % TN) * 4];
  const h = lerp(lerp(q(i, j), q(i + 1, j), a), lerp(q(i, j + 1), q(i + 1, j + 1), a), b), bowl = Math.hypot((x - 1) * 0.5, (z - 13) * 0.82) + (h - 0.7) * 5, rim = sst(6.5, 26, bowl); return (h - 0.62) * lerp(0.7, 9.5, rim * rim) - 0.25 + rim * 2.6 + sst(9, 15, bowl) * 0.35;
}
/** 화면의 한 점이 하늘인지, 땅인지, 물인지 */
function cast(px, py) {
  const s = Math.min(H, W * 1.15), l = Math.hypot((px - W / 2) / s, (H / 2 - py) / s - 0.1, 1.15), rx = (px - W / 2) / s / l, ry = ((H / 2 - py) / s - 0.1) / l, rz = 1.15 / l, oy = Math.max(2.15, ground(0, -3.2) + 0.9);
  if (!hgt) return ry > 0 ? null : { x: rx * 8, z: 5, t: 8 };
  for (let t = 0.4, i = 0; i < 90 && t < 90; i++) { const y = oy + ry * t, x = rx * t, z = -3.2 + rz * t; if (sc.lvl > -1.5 && y < sc.lvl) return { x, z, t, water: true }; const d = y - ground(x, z); if (d < 0.003 * t) return { x, z, t }; t += Math.max(0.03 + 0.008 * t, d * 0.45); }
  return null;
}

/* ---------- 소리 ---------- */
const bed = {}, R = (a, b) => a + Math.random() * (b - a);
function beds() { // 이어지는 소리: 바람(공기가 짙을수록 굵어진다), 지글거림, 끓음, 비, 물가
  const c = audio.ensure(); if (!c || bed.wind) return; const len = c.sampleRate * 3, n = c.createBuffer(1, len, c.sampleRate), d0 = n.getChannelData(0); for (let i = 0; i < len; i++) d0[i] = Math.random() * 2 - 1;
  for (const [k, type, f, q] of [['wind', 'bandpass', 240, 0.8], ['rub', 'bandpass', 3400, 0.6], ['boil', 'lowpass', 620, 1.4], ['rain', 'highpass', 2600, 0.3], ['lap', 'bandpass', 480, 0.6]]) { const s = c.createBufferSource(), fl = c.createBiquadFilter(), v = c.createGain(); s.buffer = n; s.loop = true; s.playbackRate.value = R(0.94, 1.06); fl.type = type; fl.frequency.value = f; fl.Q.value = q; v.gain.value = 0; s.connect(fl).connect(v).connect(audio.master); s.start(0, R(0, 2)); bed[k] = { v: v.gain, f: fl.frequency }; }
}
const vol = (k, v, t = 0.25, f) => { const b = bed[k]; if (!b) return; b.v.setTargetAtTime(v, audio.now, t); if (f) b.f.setTargetAtTime(f, audio.now, t); };
const PENTA = [0, 2, 4, 7, 9], note = (i, base = 196) => base * 2 ** (Math.floor(i / 5) + PENTA[(i % 5 + 5) % 5] / 12), panX = (x) => clamp((x / W - 0.5) * 1.5, -0.8, 0.8);
const glass = (f, gain, pan, dur = 1.8) => { for (const [m, v] of [[1, 1], [2.76, 0.28], [5.4, 0.1]]) audio.tone({ freq: f * m * R(0.997, 1.003), dur: dur / Math.sqrt(m), gain: gain * v, attack: 0.003, send: 0.5, pan }); };
/** 물이 고인 잔을 젖은 손끝으로 문지른 듯한 소리 */
const sing = (f, gain, pan, at) => { audio.tone({ freq: f, at, dur: 2.6, attack: 0.25, gain, send: 0.6, pan }); audio.tone({ freq: f * 2.003, at, dur: 2, attack: 0.35, gain: gain * 0.3, send: 0.6, pan }); };

/* ---------- 손으로 하는 일: 땅을 문지르면 데워지고, 하늘을 누르면 얼음 덩이가 떨어진다 ---------- */
const hots = Array.from({ length: 8 }, () => [0, 0, 1, 0]), rips = Array.from({ length: 5 }, () => [0, 0, 9, 0]), puffs = [], bits = [], comets = [], waves = [];
let hi = 0, ri = 0, hand = null, beam = { x: 0, y: 0, a: 0 }, rubbed = 0, dropped = 0, lastRub = 0, lastHot = 0, rainT = 0, partied = false;
const soft = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), q = x.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(0.45, 'rgba(255,255,255,.42)'); q.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = q; x.fillRect(0, 0, 64, 64); return c; })();
const tint = (rgb) => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); x.drawImage(soft, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = rgb; x.fillRect(0, 0, 64, 64); return c; };
const STEAM = tint('#fff1e2'), DUST = tint('#d99a6c'), FIRE = tint('#ffb867'), COLD = tint('#dff4ff');
const puff = (img, x, y, vx, vy, r, grow, life, a) => { if (puffs.length < 130) puffs.push({ img, x, y, vx, vy, r, grow, life, a, t: 0 }); };
const bit = (x, y, vx, vy, r, c, life, floor = 1e4) => { if (bits.length < 160) bits.push({ x, y, vx, vy, r, c, life, floor, t: 0 }); };
const addHot = (h, r, w) => { hots[hi] = [h.x, h.z, r, w]; hi = (hi + 1) % 8; };
function warm(px, py, amount, h = cast(px, py)) {
  if (!h) return; st.heat = clamp(st.heat + amount, 0, 60); sync(); rubbed += amount; beam.x = px; beam.y = py; beam.a = 1; const t = performance.now();
  if (h.water) { if (t - lastHot > 130) { lastHot = t; rips[ri] = [h.x, h.z, 0, 1]; ri = (ri + 1) % 5; audio.tone({ freq: R(300, 460), slideTo: R(700, 1000), dur: 0.09, gain: 0.05, send: 0.3, pan: panX(px) }); } }
  else if (t - lastHot > 90) { lastHot = t; addHot(h, 0.3 + 0.13 * h.t, 0.75); if (!reduced()) for (let i = 0; i < 2; i++) puff(STEAM, px + R(-12, 12), py + R(-4, 4), R(-8, 8), R(-46, -22), R(7, 13), 20, R(0.8, 1.5), 0.34); }
  if (t - lastRub > 120) { lastRub = t; const eq = climate(goalP(), st.heat).eq; audio.tone({ freq: note(Math.floor((eq + 40) / 7)) * R(0.995, 1.005), type: 'triangle', dur: 0.22, gain: 0.05, cutoff: 1500, send: 0.3, pan: panX(px) }); }
}
function drop(px, py) { // 하늘의 누른 자리를 지나 멀리 떨어진다
  beds(); dropped++; const dir = px > W / 2 ? -1 : 1, sl = dir * R(0.55, 0.85); let gy = py; while (gy < H && !cast(clamp(px + (gy - py) * sl, 4, W - 4), gy)) gy += 4; const gx = clamp(px + (gy - py) * sl, 4, W - 4), back = py + 90;
  comets.push({ x0: px - back * sl, y0: -90, px, py, x1: gx, y1: gy, t: 0, full: st.air >= 100, rot: R(0, 6) }); waves.push({ x: px, y: py, r: 34, t: 0, life: 0.45, c: '255,240,214', flat: 1 }); haptic(8);
  audio.noise({ dur: 0.75, gain: 0.13, freq: 2400, slideTo: 260, q: 0.9, send: 0.3, pan: panX(px) }); audio.tone({ freq: R(820, 960), slideTo: 95, dur: 0.6, gain: 0.05, type: 'sawtooth', cutoff: 900, send: 0.3, pan: panX(px) });
}
function crash(k) {
  const h = cast(k.x1, k.y1 + 3), { x1: x, y1: y } = k;
  if (k.full) { for (let i = 0; i < 16; i++) bit(k.px, k.py, R(-120, 120), R(-90, 90), R(1, 2.4), '#ffe6b8', R(0.4, 0.9)); glass(note(8 + Math.floor(R(0, 4))), 0.05, panX(x), 1); return; }
  const p0 = goalP(); st.air = clamp(st.air + 10, 0, 100); sync(); const plus = (goalP() - p0) / 1013.25; fx.pop(cc.getBoundingClientRect().left + x, Math.max(cc.getBoundingClientRect().top + y - 34, 156), `공기 +${plus < 2 ? plus.toFixed(1) : Math.round(plus)}%`, { color: '#fff3df', edge: 'rgba(74,28,12,.86)', size: W < 560 ? 22 : 28, font: '"Gothic A1", sans-serif' });
  if (h) { if (h.water) { rips[ri] = [h.x, h.z, 0, 1.6]; ri = (ri + 1) % 5; } addHot(h, 0.8 + 0.22 * h.t, 2.4); } waves.push({ x, y, r: W * 0.42, t: 0, life: 0.9, c: '255,226,190', flat: 0.2 }); waves.push({ x, y, r: W * 0.34, t: 0, life: 0.6, fill: true });
  if (!reduced()) { const wet = h && h.water; for (let i = 0; i < 34; i++) { const a = i / 34; puff(wet || i % 3 ? STEAM : DUST, x + R(-9, 9), y - a * 8, i % 2 ? R(-90, 90) * (1 - a) : R(-14, 14), i % 2 ? -R(6, 40) : -R(60, 230) * (0.3 + a), R(9, 18), R(16, 34), R(1.4, 3), 0.62); } for (let i = 0; i < 18; i++) bit(x, y, R(-150, 150), R(-230, -60), R(1.2, 3), wet ? '#dff6f6' : i % 2 ? '#7a3a22' : '#ffd9a0', R(0.5, 1.1), y + R(4, 26)); fx.shake($('.view'), 5, 320); }
  haptic([14, 30, 24]); audio.noise({ dur: 1.5, gain: 0.42, band: 'lowpass', freq: 420, slideTo: 60, send: 0.35, pan: panX(x) }); audio.tone({ freq: 78 * R(0.92, 1.08), slideTo: 30, dur: 0.9, gain: 0.34 }); audio.noise({ at: audio.now + 0.12, dur: 1.6, gain: 0.07, freq: 3000, slideTo: 900, q: 0.4, send: 0.3, pan: panX(x) }); cups.forEach((c, i) => { c.w += R(0.5, 1); glass(1900 + i * 260, 0.012, (i - 1) * 0.5, 0.5); });
}
function party() { // 극에서 적도까지 물이 고인 순간: 비가 내리고 물이 차오르고 초록이 번진다
  partied = true; rainT = 7.5; [146.8, 220, 293.7, 370, 440, 587.3].forEach((f, i) => sing(f, 0.075, (i % 3 - 1) * 0.5, audio.now + i * 0.22)); audio.tone({ freq: 73.4, dur: 4.5, attack: 0.8, gain: 0.12, send: 0.4, at: audio.now }); haptic([12, 60, 12, 60, 30]);
  cups.forEach((c) => { c.w = 1.4; waves.push({ x: c.x, y: c.y0, r: 110, t: 0, life: 1.1, c: '220,250,250', flat: 1 }); for (let i = 0; i < 12; i++) bit(c.x, c.y0, R(-90, 90), R(-260, -120), R(2, 4), '#d6f3f3', R(0.6, 1), c.y1); });
}

/* ---------- 컵 셋 ---------- */
const cc = $('#cups'), g = cc.getContext('2d'); let W = 1, H = 1; fitCanvas(cc, { ctx: g, onResize: (w, h) => { W = w; H = h; } });
const NAME = { ice: '얼음', water: '물', boil: '끓어 사라짐', vapor: '바로 수증기' }, wide = () => innerWidth >= 600 && innerWidth <= 1000 && innerHeight <= 500;
const box = () => { const sm = W < 560, cw = sm ? Math.min(82, W * 0.205) : 112; return { sm, cw, ch: Math.min(cw * 1.14, H * 0.34), gap: sm ? W / 3.1 : 184, y: H - (wide() ? 102 : sm ? 50 : 122), cx: W / 2 - (sm ? cw * 0.09 : 10) }; };
/** 온도계 눈금: 영하 아주 낮은 쪽은 눌러 담고, 0°C는 늘 가운데보다 조금 아래 */
const deg = (t) => (t < -30 ? 0.02 + 0.2 * clamp((t + 135) / 105) : 0.22 + 0.76 * clamp((t + 30) / 105));
const CUBE = [[-0.22, 0, 0.12], [0.2, 0.02, -0.16], [-0.02, 0.4, 0.3], [0.24, 0.44, 0.05], [-0.25, 0.46, -0.2]];
function poke(i, k = 1) {
  const c = cups[i], pan = (i - 1) * 0.55; c.w = Math.min(2.2, c.w + k); if (k > 0.8) { waves.push({ x: c.x, y: (c.y0 + c.y1) / 2, r: 62, t: 0, life: 0.4, c: '255,255,255', flat: 1 }); haptic(7); }
  glass([1480, 1660, 1860][i] * (c.s === 'water' ? 0.72 : 1), 0.06 * k, pan, 1.1); if (c.s === 'ice') for (let n = 0; n < 3; n++) audio.tone({ freq: R(2300, 3600), at: audio.now + 0.03 + n * R(0.03, 0.06), dur: 0.05, gain: 0.03 * k, send: 0.2, pan }); else { audio.tone({ freq: R(380, 520), slideTo: R(820, 1080), at: audio.now + 0.05, dur: 0.1, gain: 0.05 * k, send: 0.3, pan }); if (!reduced()) for (let n = 0; n < 6 * k; n++) bit(c.x + R(-14, 14), c.top, R(-60, 60), R(-190, -90), R(1.6, 3.2), '#c9eeee', 0.8, c.y1); }
}
function drawCups(dt, time) {
  const { sm, cw, ch, gap, y, cx } = box(), calm = reduced(), ty = y - cw * 0.13, sh = g.createLinearGradient(0, ty, 0, H); // 컵을 올려 둔 현무암 판
  sh.addColorStop(0, '#8a5a43'); sh.addColorStop(0.05, '#6b4230'); sh.addColorStop(0.3, '#4c2c20'); sh.addColorStop(1, '#371d14'); g.fillStyle = sh; g.beginPath(); g.moveTo(0, H); for (let k = 0; k <= 40; k++) g.lineTo(W * k / 40, ty + Math.sin(k * 1.7) * 2.2 + Math.sin(k * 4.1) * 1.4); g.lineTo(W, H); g.fill(); g.fillStyle = 'rgba(255,220,190,.10)'; for (let k = 0; k < 150; k++) g.fillRect(k * 73.7 % W, ty + 8 + k * 31.3 % (H - ty), 2, 1.4);
  const pb = boilAt(now.p);
  cups.forEach((c, i) => {
    const x = cx + (i - 1) * gap, s = c.s; c.t += dt; c.w *= Math.exp(-2.4 * dt); const lean = calm ? 0 : Math.sin(time * 21) * c.w * 0.03; c.mix.ice = damp(c.mix.ice, s === 'ice' || s === 'vapor' ? 1 : 0, 2.2, dt); if (s === 'boil' || s === 'vapor') { c.fill -= dt * (s === 'boil' ? 0.16 : 0.1); if (c.fill < 0.02) c.fill = c.t > 0.5 ? 1 : c.fill; } else c.fill = damp(c.fill, 1, 3, dt);
    const lv = clamp(c.fill) * ch * 0.7, x0 = x - cw / 2, base = y, q = c.mix.ice, bx = cw * 0.06, top = base - 5 - lv; Object.assign(c, { x, y0: base - ch, y1: base, top });
    g.fillStyle = 'rgba(40,14,6,.4)'; g.beginPath(); g.ellipse(x + cw * 0.12, base + 5, cw * 0.72, 9, 0, 0, 7); g.fill();
    if (s === 'water') { g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.16 + 0.05 * Math.sin(time * 1.7 + i); g.drawImage(COLD, x - cw * 1.1, base - ch * 1.35, cw * 2.2, ch * 2); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; }
    g.save(); g.translate(x, base); g.rotate(lean); g.translate(-x, -base); g.save(); g.beginPath(); g.roundRect(x0 + bx, base - ch, cw - bx * 2, ch - 5, [0, 0, cw * 0.1, cw * 0.1]); g.clip();
    if (q < 0.98) { const ltop = base - 5 - lv * (1 - q * 0.45), am = s === 'boil' && !calm ? 4 : 0.8 + c.w * 3; g.globalAlpha = Math.min(1, (1 - q) * 2.2); const w = g.createLinearGradient(0, ltop, 0, base); w.addColorStop(0, 'rgba(140,208,212,.9)'); w.addColorStop(1, 'rgba(30,108,126,.94)'); g.fillStyle = w; g.beginPath(); g.moveTo(x0, base); for (let k = 0; k <= 12; k++) g.lineTo(x0 + cw * k / 12, ltop + Math.sin(k * (s === 'boil' ? 1.9 : 0.8) + time * (s === 'boil' ? 17 : 2 + c.w * 6)) * am); g.lineTo(x0 + cw, base); g.fill(); g.fillStyle = 'rgba(255,255,255,.55)'; g.fillRect(x0, ltop - 1, cw, 1.6); g.globalAlpha = 1; }
    if (q > 0.04) { const m = q ** 0.55; CUBE.forEach(([ox, oy, a], n) => { const sz = cw * 0.38 * Math.sqrt(clamp(c.fill)) * m, wob = c.w * Math.sin(time * 26 + n * 2) * 1.8, fl = lerp(lv - sz * 0.8 - (n % 2) * 3, oy * ch * 0.78 * clamp(c.fill), clamp(q * 1.4 - 0.1)); g.save(); g.translate(x + ox * cw + wob, base - 8 - sz / 2 - Math.max(0, fl)); g.rotate(a + wob * 0.05); const w = g.createLinearGradient(-sz / 2, -sz / 2, sz / 2, sz / 2); w.addColorStop(0, 'rgba(255,255,255,.96)'); w.addColorStop(0.5, 'rgba(196,220,226,.85)'); w.addColorStop(1, 'rgba(140,182,194,.9)'); g.fillStyle = w; g.beginPath(); g.roundRect(-sz / 2, -sz / 2, sz, sz, sz * lerp(0.36, 0.16, q)); g.fill(); g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 1; g.stroke(); g.strokeStyle = 'rgba(110,150,162,.5)'; g.beginPath(); g.moveTo(-sz * 0.3, sz * 0.2); g.lineTo(sz * 0.05, -sz * 0.05); g.lineTo(sz * 0.28, -sz * 0.3); g.stroke(); g.restore(); }); }
    if (s === 'boil' && c.bub.length < 34 && Math.random() < dt * 70) c.bub.push([x0 + bx + Math.random() * (cw - bx * 2), base - 8, 1.5 + Math.random() * cw * 0.06]); g.strokeStyle = 'rgba(240,252,252,.9)'; g.lineWidth = 1.3; for (const b of c.bub) { b[1] -= dt * (ch * 1.2); b[2] += dt * 4; g.beginPath(); g.arc(b[0], b[1], b[2], 0, 7); g.stroke(); } c.bub = c.bub.filter((b) => b[1] > top); g.restore();
    if ((s === 'boil' || s === 'vapor') && !calm) { if (Math.random() < dt * 14) puff(STEAM, x + R(-cw, cw) * 0.24, base - ch * 0.8, R(-10, 10), R(-85, -45), cw * 0.13, cw * 0.36, R(0.9, 1.6), 0.5); if (s === 'boil' && Math.random() < dt * 9) bit(x + R(-cw, cw) * 0.3, top, R(-46, 46), R(-240, -130), R(1.4, 3), '#d6f1f1', 0.9, base); }
    const cold = clamp(-c.temp / 45), gg = g.createLinearGradient(x0, 0, x0 + cw, 0); gg.addColorStop(0, `rgba(255,255,255,${0.42 + cold * 0.28})`); gg.addColorStop(0.12, `rgba(255,255,255,${0.1 + cold * 0.16})`); gg.addColorStop(0.8, `rgba(255,255,255,${0.04 + cold * 0.12})`); gg.addColorStop(1, 'rgba(255,255,255,.42)'); g.fillStyle = gg; g.beginPath(); g.roundRect(x0, base - ch, cw, ch, [2, 2, cw * 0.13, cw * 0.13]); g.fill(); g.strokeStyle = 'rgba(255,250,244,.85)'; g.lineWidth = 1.6; g.stroke(); g.restore();
    // 온도계: 푸른 칸이 물로 있을 수 있는 온도. 공기가 짙어지면 끓는 온도가 올라가 칸이 넓어진다
    const tx = x + cw / 2 + (sm ? 5 : 8), tw0 = sm ? 10 : 13, th = ch, Y = (t) => base - 2 - deg(t) * (th - 4); g.save(); g.beginPath(); g.roundRect(tx, base - th, tw0, th, tw0 / 2); g.fillStyle = 'rgba(255,244,232,.9)'; g.fill(); g.clip(); if (pb != null) { g.fillStyle = '#58b7c4'; g.fillRect(tx, Y(Math.min(pb, 75)), tw0, Y(0) - Y(Math.min(pb, 75))); } const ty0 = Y(c.temp); g.fillStyle = s === 'water' ? '#0e5f74' : s === 'ice' ? '#7b98a4' : '#d2431e'; g.fillRect(tx + tw0 * 0.28, ty0, tw0 * 0.44, base - ty0); g.fillStyle = '#3a1c10'; g.fillRect(tx, Y(0) - 0.75, tw0, 1.5); g.restore(); g.strokeStyle = 'rgba(58,22,10,.65)'; g.lineWidth = 1.2; g.beginPath(); g.roundRect(tx, base - th, tw0, th, tw0 / 2); g.stroke();
    g.textAlign = 'center'; const t1 = `${c.name} ${fmt(c.temp)}`, t2 = NAME[s], lx = x + (sm ? 6 : 8); g.font = `700 ${sm ? 14 : 16}px "Gothic A1", sans-serif`; g.fillStyle = '#ffeedd'; g.fillText(t1, lx, base + (sm ? 24 : 29)); g.fillStyle = s === 'water' ? '#9fe3e6' : s === 'ice' ? '#d7e7ec' : '#ffc79a'; g.fillText(t2, lx, base + (sm ? 42 : 50));
  });
}
const fmt = (t) => `${t < -0.5 ? '−' : ''}${Math.abs(Math.round(t))}°C`;

/* ---------- 빛줄기, 얼음 덩이, 김과 비 ---------- */
function pill(t, x, y) { g.font = `700 ${W < 560 ? 15 : 18}px "Gothic A1", sans-serif`; g.textAlign = 'center'; const w = g.measureText(t).width + 26, h = W < 560 ? 34 : 40; g.fillStyle = 'rgba(58,22,10,.8)'; g.beginPath(); g.roundRect(x - w / 2, y - h / 2, w, h, h / 2); g.fill(); g.fillStyle = '#ffeedd'; g.fillText(t, x, y + 5.5); }
function drawAir(dt, time) {
  const calm = reduced(), eq = cups[0];
  if (!calm && sc.lvl < -1) { const u = (time * 0.045) % 1, x = lerp(-0.15, 1.15, u) * W, hz = H / 2 + 0.115 * Math.min(H, W * 1.15); g.globalAlpha = 0.3 * Math.sin(u * Math.PI); for (let k = 0; k < 13; k++) { const e = k / 12, w = 9 + e * e * 26; g.drawImage(DUST, x - w / 2 + Math.sin(time * 5 + k * 0.9) * (2 + e * 6) + e * e * 18, hz - 6 - e * H * 0.17, w, 14); } g.globalAlpha = 1; } // 멀리 지나가는 회오리
  beam.a = damp(beam.a, hand && !hand.sky ? 1 : 0, hand ? 14 : 4, dt); if (beam.a > 0.02) { g.save(); g.globalCompositeOperation = 'lighter'; const sx = W * 0.5 + (beam.x - W * 0.5) * 0.35 + W * 0.16, w = g.createLinearGradient(sx, 0, beam.x, beam.y); w.addColorStop(0, `rgba(255,232,190,${0.05 * beam.a})`); w.addColorStop(1, `rgba(255,190,110,${0.3 * beam.a})`); g.fillStyle = w; const r = 16 + 30 * clamp((beam.y / H - 0.4) * 2); g.beginPath(); g.moveTo(sx - 5, -4); g.lineTo(sx + 5, -4); g.lineTo(beam.x + r, beam.y); g.ellipse(beam.x, beam.y, r, r * 0.3, 0, 0, Math.PI); g.lineTo(beam.x - r, beam.y); g.fill(); g.globalAlpha = 0.6 * beam.a; g.drawImage(FIRE, beam.x - r * 1.7, beam.y - r * 0.75, r * 3.4, r * 1.5); g.restore(); }
  for (let i = comets.length - 1; i >= 0; i--) {
    const k = comets[i]; k.t += dt / (k.full ? 0.5 : 0.72); const u = Math.min(1, k.t) ** 1.35, ex = k.full ? k.px : k.x1, ey = k.full ? k.py : k.y1, x = lerp(k.x0, ex, u), y = lerp(k.y0, ey, u), r = lerp(W < 560 ? 17 : 24, 7, u), a = Math.atan2(ey - k.y0, ex - k.x0), len = lerp(90, 230, u);
    g.save(); g.translate(x, y); g.rotate(a); g.globalCompositeOperation = 'lighter'; const w = g.createLinearGradient(-len, 0, 0, 0); w.addColorStop(0, 'rgba(255,150,60,0)'); w.addColorStop(0.6, 'rgba(255,170,90,.35)'); w.addColorStop(1, 'rgba(255,236,200,.95)'); g.fillStyle = w; g.beginPath(); g.moveTo(-len, 0); g.quadraticCurveTo(-r, -r * 1.5, 0, -r); g.arc(0, 0, r, -Math.PI / 2, Math.PI / 2); g.quadraticCurveTo(-r, r * 1.5, -len, 0); g.fill(); g.drawImage(FIRE, -r * 3, -r * 3, r * 6, r * 6); g.globalCompositeOperation = 'source-over'; g.rotate(k.rot + time * 5); g.fillStyle = '#e8f6fb'; g.beginPath(); for (let n = 0; n < 7; n++) g.lineTo(Math.cos(n * 0.9) * r * (0.78 + 0.22 * Math.sin(n * 5)), Math.sin(n * 0.9) * r * (0.8 + 0.2 * Math.cos(n * 3))); g.fill(); g.fillStyle = 'rgba(120,170,190,.6)'; g.beginPath(); g.arc(r * 0.2, r * 0.25, r * 0.34, 0, 7); g.fill(); g.restore();
    if (!calm && Math.random() < dt * 50) puff(STEAM, x, y, R(-6, 6), R(-6, 6), r * 0.5, 14, 0.9, 0.35); if (k.t >= 1) { comets.splice(i, 1); crash(k); }
  }
  for (let i = waves.length - 1; i >= 0; i--) { const w = waves[i]; w.t += dt / w.life; if (w.t >= 1) { waves.splice(i, 1); continue; } const e = 1 - (1 - w.t) ** 3; g.beginPath(); g.ellipse(w.x, w.y, w.r * e, w.r * e * w.flat, 0, 0, 7); if (w.fill) { const r = w.r * (0.55 + 0.45 * e); g.globalCompositeOperation = 'lighter'; g.globalAlpha = (1 - w.t) ** 1.6; g.drawImage(FIRE, w.x - r, w.y - r * 0.8, r * 2, r * 1.6); g.drawImage(soft, w.x - r * 0.4, w.y - r * 0.4, r * 0.8, r * 0.8); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; } else { g.strokeStyle = `rgba(${w.c},${(1 - w.t) * 0.85})`; g.lineWidth = 1 + 4 * (1 - w.t); g.stroke(); } }
  for (let i = puffs.length - 1; i >= 0; i--) { const p = puffs[i]; p.t += dt; const u = p.t / p.life; if (u >= 1) { puffs.splice(i, 1); continue; } p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 1 - dt; p.vy *= 1 - 0.8 * dt; p.r += p.grow * dt; g.globalAlpha = p.a * Math.min(1, u * 8) * (1 - u); g.drawImage(p.img, p.x - p.r, p.y - p.r, p.r * 2, p.r * 2); }
  g.globalAlpha = 1; for (let i = bits.length - 1; i >= 0; i--) { const p = bits[i]; p.t += dt; if (p.t > p.life || p.y > p.floor) { bits.splice(i, 1); continue; } p.vy += 620 * dt; p.x += p.vx * dt; p.y += p.vy * dt; g.fillStyle = p.c; g.beginPath(); g.arc(p.x, p.y, p.r * (1 - 0.5 * p.t / p.life), 0, 7); g.fill(); }
  if (sc.rain > 0.02 && !calm) { g.strokeStyle = `rgba(226,242,246,${0.5 * sc.rain})`; g.lineWidth = 1.3; g.beginPath(); const n = Math.round(W * 0.28 * sc.rain); for (let k = 0; k < n; k++) { const v = 1 + k % 5 * 0.16, y = (k * 97.3 + time * 900 * v) % (H + 40) - 20, x = (k * 61.7 + 400 - y * 0.12) % (W + 30) - 10; g.moveTo(x, y); g.lineTo(x - 2.2, y + 15 * v); } g.stroke(); if (Math.random() < dt * 40) { const x = R(0, W), y = R(box().y, H - 4); waves.push({ x, y, r: R(5, 10), t: 0, life: 0.35, c: '226,242,246', flat: 0.35 }); } }
  if (!hand && time > 1.2) { const v = 0.5 + 0.5 * Math.sin(time * 3), low = H * (W < 560 ? 0.55 : 0.62); if (!rubbed && !st.heat && !st.air) { const x = W / 2 + (calm ? 0 : Math.sin(time * 1.6) * W * 0.16); g.globalAlpha = 0.55; g.drawImage(FIRE, x - 60, low - 34, 120, 40); g.globalAlpha = 1; pill('땅을 문질러 보세요', W / 2, low + 24); } else if (!dropped && eq.s === 'boil' && st.air < 6) { const x = W / 2, y = H * 0.24; g.strokeStyle = `rgba(255,244,226,${0.9 - v * 0.6})`; g.lineWidth = 2.5; g.beginPath(); g.arc(x, y - 6, 16 + v * 20, 0, 7); g.stroke(); pill('하늘을 눌러 보세요', x, y + 46); } }
}

/* ---------- 물의 상태 그림 ---------- */
const dc = $('#dia'), d = dc.getContext('2d'), T0 = -135, T1 = 65, L0 = Math.log10(150), L1 = Math.log10(260000); let DW = 1, DH = 1; fitCanvas(dc, { ctx: d, onResize: (w, h) => { DW = w; DH = h; } });
const dx = (t) => 46 + (t - T0) / (T1 - T0) * (DW - 52), dy = (p) => 6 + (1 - (Math.log10(p) - L0) / (L1 - L0)) * (DH - 26);
function drawDia() {
  const x1 = DW - 6, y0 = 6, y1 = DH - 20; d.clearRect(0, 0, DW, DH); d.save(); d.beginPath(); d.rect(46, y0, x1 - 46, y1 - y0); d.clip(); d.fillStyle = '#e9b48c'; d.fillRect(46, y0, DW, DH); // 수증기
  d.fillStyle = '#e4edee'; d.beginPath(); d.moveTo(46, y0); d.lineTo(dx(0), y0); d.lineTo(dx(0), dy(TRIPLE)); for (let t = 0; t > -60; t -= 2) d.lineTo(dx(t), dy(esI(t))); d.lineTo(46, y1 + 40); d.fill();
  d.fillStyle = '#4c9aa3'; d.beginPath(); d.moveTo(dx(0), y0); d.lineTo(dx(0), dy(TRIPLE)); for (let t = 0; t < 135; t += 3) d.lineTo(dx(t), dy(esW(t))); d.fill(); d.strokeStyle = 'rgba(58,28,16,.7)'; d.lineWidth = 1.4; d.beginPath(); for (let t = -60; t < 0; t += 2) d.lineTo(dx(t), dy(esI(t))); for (let t = 0; t < 135; t += 3) d.lineTo(dx(t), dy(esW(t))); d.moveTo(dx(0), dy(TRIPLE)); d.lineTo(dx(0), y0); d.stroke();
  d.font = '700 15px "Gothic A1", sans-serif'; d.textAlign = 'center'; d.fillStyle = '#3a5a63'; d.fillText('얼음', dx(-100), y0 + 24); d.fillStyle = '#8a4a26'; d.fillText('수증기', dx(40), y1 - 12); d.fillStyle = '#f3fbfb'; d.fillText('물', dx(26), y0 + 24);
  d.restore(); d.strokeStyle = '#3a1c10'; d.lineWidth = 1; d.strokeRect(46, y0, x1 - 46, y1 - y0); d.font = '13px "Gothic A1", sans-serif'; d.fillStyle = '#5e3a28'; for (const t of [-100, -50, 0, 50]) d.fillText(`${t < 0 ? '−' : ''}${Math.abs(t)}°`, dx(t), DH - 4); d.textAlign = 'right'; for (const [p, s] of [[1013, '1%'], [10133, '10%'], [101325, '지구']]) { d.fillText(s, 41, dy(p) + 4); d.strokeStyle = 'rgba(58,28,16,.18)'; d.beginPath(); d.moveTo(46, dy(p)); d.lineTo(x1, dy(p)); d.stroke(); }
  const cl = climate(now.p, now.heat), y = dy(now.p); d.strokeStyle = '#7d2f16'; d.lineWidth = 4; d.lineCap = 'round'; d.beginPath(); d.moveTo(dx(cl.pole), y); d.lineTo(dx(cl.eq), y); d.stroke(); [['pole', 4.5], ['mid', 5.5], ['eq', 9]].forEach(([k, r]) => { d.fillStyle = '#a5482a'; d.strokeStyle = '#fff5ea'; d.lineWidth = 2; d.beginPath(); d.arc(dx(clamp(cl[k], T0, T1)), y, r, 0, 7); d.fill(); d.stroke(); }); d.textAlign = 'left'; const lab = '화성'; d.font = '700 14px "Gothic A1", sans-serif'; d.lineWidth = 3.5; d.strokeStyle = 'rgba(255,245,234,.9)'; const lx = Math.min(dx(cl.eq) + 13, x1 - 34), ly = y < 30 ? y + 24 : y - 10; d.strokeText(lab, lx, ly); d.fillStyle = '#7d2f16'; d.fillText(lab, lx, ly);
}
let grab = false; const hold = (e) => { const p = pointIn(dc, e), pa = 10 ** (L0 + (1 - (p.y - 6) / (DH - 26)) * (L1 - L0)), t = T0 + (p.x - 46) / (DW - 52) * (T1 - T0); st.air = clamp(Math.sqrt(Math.max(0, pa - realPa()) / 125000)) * 100; st.heat = clamp((t + 273.15) / 1.1 - 213.5 - 40 * Math.sqrt(goalP() / 1e5), 0, 60); sync(); };
dc.addEventListener('pointerdown', (e) => { audio.ensure(); dc.setPointerCapture(e.pointerId); grab = true; hold(e); }); dc.addEventListener('pointermove', (e) => { if (grab) hold(e); }); for (const t of ['pointerup', 'pointercancel']) dc.addEventListener(t, () => { grab = false; });
dc.addEventListener('keydown', (e) => { const k = { ArrowUp: [3, 0], ArrowDown: [-3, 0], ArrowRight: [0, 2], ArrowLeft: [0, -2] }[e.key]; if (!k) return; e.preventDefault(); st.air = clamp(st.air + k[0], 0, 100); st.heat = clamp(st.heat + k[1], 0, 60); sync(); });

/* ---------- 조작 ---------- */
cc.addEventListener('pointerdown', (e) => {
  if (e.button) return; beds(); cc.setPointerCapture(e.pointerId); const p = pointIn(cc, e), { cw, y } = box(), c = cups.findIndex((c) => Math.abs(p.x - c.x) < cw * 0.62 && p.y > c.y0 - 10); if (c >= 0) return poke(c);
  if (p.y > y - cw * 0.13) { waves.push({ x: p.x, y: p.y, r: 46, t: 0, life: 0.4, c: '255,220,190', flat: 0.4 }); audio.tone({ freq: R(120, 150), slideTo: 70, dur: 0.12, gain: 0.2 }); audio.noise({ dur: 0.05, gain: 0.1, freq: 900 }); return cups.forEach((c, i) => poke(i, clamp(0.7 - Math.abs(c.x - p.x) / W))); }
  const h = cast(p.x, p.y); if (!h) { hand = { ...p, sky: true }; return drop(p.x, p.y); } hand = p; warm(p.x, p.y, 3, h);
});
cc.addEventListener('pointermove', (e) => { if (!hand || hand.sky) return; const p = pointIn(cc, e), d = Math.hypot(p.x - hand.x, p.y - hand.y); hand.x = p.x; hand.y = p.y; if (d > 1) warm(p.x, p.y, Math.min(1, d / 80)); });
for (const t of ['pointerup', 'pointercancel']) cc.addEventListener(t, () => { hand = null; });
SRC.forEach(([full, name, pa], i) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'k-btn'; b.innerHTML = `<span>${name}</span><small>+${(pa / 1013.25).toFixed(pa < 1000 ? 1 : 0)}%</small>`; b.setAttribute('aria-label', `${full}, 지구 기압의 ${(pa / 1013.25).toFixed(1)}퍼센트`); b.onclick = () => { audio.ensure(); st.real[i] = !st.real[i]; audio.noise({ dur: 1.1, gain: 0.14, freq: st.real[i] ? 500 : 1400, slideTo: st.real[i] ? 2200 : 300, q: 0.7, send: 0.2 }); haptic(10); sync(); }; $('#real').append(b); });
$('#r-air').oninput = (e) => { audio.ensure(); st.air = +e.target.value; sync(); }; $('#r-heat').oninput = (e) => { audio.ensure(); st.heat = +e.target.value; sync(); };
$('#b-reset').onclick = () => { audio.ensure(); st.real.fill(false); st.air = st.heat = 0; sync(); }; audio.bindMute($('#b-mute'));
const kpa = (p) => (p < 10000 ? `${(p / 100).toFixed(p < 2000 ? 1 : 0)}hPa` : `${Math.round(p / 100).toLocaleString('ko-KR')}hPa`);
function sync() { [...$('#real').children].forEach((b, i) => b.setAttribute('aria-pressed', String(st.real[i]))); $('#r-air').value = st.air; $('#r-heat').value = st.heat; $('#o-air').textContent = st.air ? `+${Math.round(airPa() / 1013.25)}%` : '없음'; $('#o-heat').textContent = st.heat ? `+${Math.round(st.heat)}°C` : '없음'; }
function finds() { $('#finds').innerHTML = FIND.map((f, i) => `<li class="${st.found.has(i) ? 'is-on' : ''}">${f}</li>`).join(''); }
function find(i) { if (st.found.has(i)) return; st.found.add(i); finds(); haptic([10, 40, 20]); [0, 5, 9].forEach((n, k) => audio.tone({ freq: 294 * 2 ** (n / 12), at: audio.now + k * 0.1, dur: 0.9, gain: 0.07, send: 0.45, type: 'triangle' })); window.WonderLab?.record({ finds: [...st.found] }); window.WonderLab?.record({ found: st.found.size }, (a, b) => !(a.found >= b.found)); }
let last = '';
function say(cl) {
  const b = boilAt(now.p), all = st.real.every(Boolean), w = cups.filter((c) => c.s === 'water'), hotCup = cups.some((c) => c.s === 'boil'), deg1 = b == null ? '' : b < 10 ? b.toFixed(1) : Math.round(b); let t;
  if (w.length === 3) t = '극에서 적도까지 물이 고였어요. 초록은 상상이고, 숨 쉴 산소는 아직 없어요.';
  else if (w.length && hotCup) t = `적도는 너무 뜨거워 다시 끓어요. 공기를 더 보태면 ${deg1}°C보다 높은 온도에서도 물이 버텨요.`;
  else if (w.length) t = `${w.map((c) => c.name).join('와 ')}의 컵에 물이 고였어요. 땅을 더 데우고 공기를 더하면 극까지 녹을까요?`;
  else if (hotCup) t = `얼음은 녹았는데 바로 끓어 버려요. 이 기압에서는 물이 ${deg1}°C에 끓거든요. 하늘을 눌러 공기를 보태 보세요.`;
  else if (all && !st.air && !st.heat) t = `알려진 이산화탄소를 다 모아도 지구 기압의 ${Math.round(now.p / 1013.25)}%, 적도는 ${fmt(cl.eq)}예요. 물은 아직 얼음이에요.`;
  else if (now.p > 1200) t = `기압이 지구의 ${(now.p / 1013.25).toFixed(now.p < 10000 ? 1 : 0)}%가 됐어요. 아직 추워서 컵은 모두 얼음이에요. 땅을 문질러 데워 보세요.`;
  else if (st.heat > 1) t = '거울로 모은 햇빛이 땅을 데워요. 적도가 0°C를 넘으면 컵이 어떻게 될까요?';
  else t = '지금의 화성이에요. 공기가 지구의 0.6%뿐이고 적도도 영하예요. 컵 속 얼음을 녹여 볼까요?';
  if (t !== last) { last = t; $('#say').textContent = t; }
}
let tick = 0;
function lifeOf(dt, time) {
  now.p = Math.exp(damp(Math.log(now.p), Math.log(goalP()), reduced() ? 40 : 5, dt)); now.heat = damp(now.heat, st.heat, reduced() ? 40 : 5, dt); const cl = climate(now.p, now.heat); if (hand && !hand.sky) warm(hand.x, hand.y, dt * 7);
  cups.forEach((c, i) => { c.temp = cl[c.key]; const s = phase(now.p, c.temp); if (s !== c.s) { const pan = (i - 1) * 0.55; if (c.x) { if (s === 'ice') { for (let n = 0; n < 5; n++) audio.noise({ at: audio.now + n * R(0.02, 0.05), dur: 0.05, gain: 0.1, freq: R(3000, 6000), q: 5, pan }); glass(2200, 0.03, pan, 0.6); } else if (s !== 'water') { audio.noise({ dur: 0.7, gain: 0.12, freq: 1200, slideTo: 5200, q: 0.7, send: 0.2, pan }); c.w = 1.6; haptic(18); } } c.s = s; c.t = 0; c.sung = false; } if (s === 'water' && !c.sung && c.t > 0.25) { c.sung = true; const pan = (i - 1) * 0.55; sing([293.7, 440, 587.3][i], 0.09, pan); audio.tone({ freq: 620, slideTo: 1100, dur: 0.12, gain: 0.08, send: 0.3, pan }); waves.push({ x: c.x, y: c.y0 + 20, r: 80, t: 0, life: 0.8, c: '214,248,250', flat: 1 }); if (!reduced()) for (let n = 0; n < 9; n++) bit(c.x, c.top, R(-70, 70), R(-230, -110), R(1.6, 3.4), '#d6f3f3', 0.9, c.y1); haptic(14); } if (s === 'boil' && Math.random() < dt * 11) audio.tone({ freq: R(240, 640), slideTo: R(700, 1000), dur: 0.05, gain: R(0.02, 0.045), pan: (i - 1) * 0.55 }); });
  const wet = cups.filter((c) => c.s === 'water').length, b = boilAt(now.p); if (cups.some((c) => c.s === 'boil' && c.temp < 25 && c.fill < 0.8)) find(0); if (st.real.every(Boolean) && now.p > 14500) find(1); if (now.p > 6282) find(2); if (cups[0].s === 'water' && cups[0].t > 0.6) find(3); if (wet === 3 && cups.every((c) => c.t > 0.3)) { find(4); if (!partied) party(); } if (cups[2].s === 'ice' && cups[1].s === 'ice') partied = false;
  $('#n-p').textContent = kpa(now.p); $('#n-t').textContent = fmt(cl.eq); $('#n-b').textContent = b < 10 ? `${b.toFixed(1)}°C` : fmt(b); say(cl);
  const e = cups[0].s, k = reduced() ? 9 : 0.9; sc.air = damp(sc.air, 1 - Math.exp(-now.p / 45000), 3, dt); sc.lvl = damp(sc.lvl, e === 'water' ? (wet === 3 ? 0.3 : 0.16) : e === 'ice' && cl.eq > -12 && now.p > 3000 ? 0.02 : -1.7, k, dt); sc.ice = damp(sc.ice, e === 'water' ? 0 : 1, 2.4, dt); sc.frost = damp(sc.frost, clamp((2 - cl.eq) / 90), 2, dt); sc.cloud = damp(sc.cloud, e === 'water' ? clamp((cl.eq + 4) / 14) * (wet === 3 && !rainT ? 0.45 : 1) : 0, 0.5, dt);
  rainT = Math.max(0, rainT - dt); sc.rain = damp(sc.rain, rainT > 0 && wet === 3 ? 1 : 0, 1.6, dt); sc.moss = damp(sc.moss, wet === 3 ? 1 : 0, k * 0.4, dt); for (const h of hots) h[3] *= Math.exp(-dt * (h[3] > 1 ? 2.6 : 0.75)); for (const r of rips) { r[2] += dt; r[3] *= Math.exp(-1.3 * dt); }
  if ((tick += dt) > 0.12) { tick = 0; const gust = 0.7 + 0.5 * Math.sin(time * 0.7) * Math.sin(time * 0.31 + 1); vol('wind', (0.05 + 0.1 * sc.air) * gust * (1 - sc.rain * 0.5), 0.6, 170 + 330 * sc.air + 90 * gust); vol('rub', hand && !hand.sky ? 0.05 : 0, 0.08, 2600 + st.heat * 45); vol('boil', cups.filter((c) => c.s === 'boil').length * 0.07); vol('rain', sc.rain * 0.05); vol('lap', sc.lvl > 0.05 && sc.ice < 0.5 ? 0.025 * (1 + Math.sin(time * 1.9)) : 0, 0.3); }
  dc.setAttribute('aria-valuetext', `기압 ${kpa(now.p)}, 적도 ${fmt(cl.eq)}`);
}
sync(); finds();
loop({ render(_, dt, time) { lifeOf(dt, time); if (gl) gl.draw(prog, { uRes: [lc.width, lc.height], uT: reduced() ? 0 : time, uAir: sc.air, uLvl: sc.lvl, uIce: sc.ice, uFrost: sc.frost, uCloud: sc.cloud, uMoss: sc.moss, uRain: reduced() ? 0 : sc.rain, uDust: 1 - clamp((sc.lvl + 1.7) / 1.2), uHot: hots.flat(), uRip: rips.flat(), uH: tex }); g.clearRect(0, 0, W, H); drawCups(dt, time); drawAir(dt, time); drawDia(); } });
window.__lab = { st, now, climate, phase, boilAt, esW, cups, sync, goalP, dx, dy, sc, cast, get dropped() { return dropped; }, get rain() { return rainT; } };
