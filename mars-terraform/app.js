import { $, clamp, lerp, damp, fitCanvas, pointIn, audio, loop, haptic, reduced, rng, shader } from '../lib/kit.js';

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
const cups = [{ name: '적도', key: 'eq' }, { name: '중위도', key: 'mid' }, { name: '극', key: 'pole' }].map((c) => ({ ...c, s: 'ice', fill: 1, mix: { ice: 1, water: 0 }, bub: [], t: 0 }));
const FIND = ['찬물이 끓는 모습 보기', '알려진 이산화탄소 다 모으기', '몸속 물이 끓지 않는 기압 넘기', '적도에 물이 고이게 하기', '극까지 물이 고이게 하기'];

/* ---------- 풍경 ---------- */
const lc = $('#land'), lv = fitCanvas(lc, { maxDpr: 1 }); let gl = null, prog, tex; try { gl = shader(lc); } catch { gl = null; }
const TN = 512; if (gl) {
  const r = rng(77), P = Array.from({ length: 256 }, () => r()), h2 = (x, y, m) => P[(P[((x % m) + m) % m & 255] * 255 + ((y % m) + m) % m * 7 | 0) & 255], vn = (x, y, m) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return lerp(lerp(h2(i, j, m), h2(i + 1, j, m), u), lerp(h2(i, j + 1, m), h2(i + 1, j + 1, m), u), v); };
  const data = new Float32Array(TN * TN * 4), cr = Array.from({ length: 26 }, () => [r() * TN, r() * TN, 5 + r() * r() * 34]);
  for (let j = 0; j < TN; j++) for (let i = 0; i < TN; i++) { let h = 0, a = 0.5, f = 4; for (let o = 0; o < 7; o++) { const n = vn(i / TN * f, j / TN * f, f); h += a * (o < 3 ? 1 - Math.abs(n * 2 - 1) : n); a *= 0.48; f *= 2; } for (const [x, y, q] of cr) { let dx = Math.abs(i - x), dy = Math.abs(j - y); dx = Math.min(dx, TN - dx); dy = Math.min(dy, TN - dy); const d = Math.hypot(dx, dy) / q; if (d < 1.6) h += q / 34 * (d < 1 ? (d * d - 0.75) * 0.3 : 0.075 * (1 - (d - 1) / 0.6) ** 2); } data[(j * TN + i) * 4] = h; }
  tex = gl.texture(TN, TN, { data, f: true, wrap: gl.gl.REPEAT });
  prog = gl.program(`
uniform vec2 uRes; uniform float uT,uAir,uLvl,uIce,uFrost,uCloud; uniform sampler2D uH;
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*vn(p);p=p*2.03+7.1;a*=.5;}return s;}
float H(vec2 p){float h=texture(uH,p*.021).r; float bowl=length((p-vec2(1.,13.))*vec2(.5,.82))+(h-.7)*5.; float rim=smoothstep(6.5,26.,bowl); return (h-.62)*mix(.7,9.5,rim*rim)-.25+rim*2.6+smoothstep(9.,15.,bowl)*.35;}
vec3 sun=normalize(vec3(-.55,.34,.62));
vec3 sky(vec3 d){float y=max(d.y,0.);vec3 dusty=mix(vec3(.80,.55,.36),vec3(.55,.36,.25),pow(y,.55)),blue=mix(vec3(.80,.77,.70),vec3(.20,.36,.58),pow(y,.6));vec3 c=mix(dusty,blue,uAir);float s=max(dot(d,sun),0.);
 c+=mix(vec3(.42,.52,.62),vec3(1.,.85,.6),uAir)*(pow(s,18.)*.34+pow(s,900.)*4.);
 if(d.y>.01&&uCloud>.01){vec2 q=d.xz/(d.y+.12)*1.2+uT*.012;float f=smoothstep(.72-.3*uCloud,.95,fbm(q)+.12*fbm(q*4.));c=mix(c,vec3(.97,.93,.88),f*.8*smoothstep(.01,.16,d.y));} return c;}
void main(){
 vec2 p=(gl_FragCoord.xy-.5*uRes)/min(uRes.y,uRes.x*1.15); vec3 ro=vec3(0.,2.15,-3.2), rd=normalize(vec3(p.x,p.y-.10,1.15)); ro.y=max(ro.y,H(ro.xz)+.9);
 float t=.4,tl=t; bool hit=false; for(int i=0;i<120;i++){vec3 q=ro+rd*t;float d=q.y-H(q.xz);if(d<.0015*t){hit=true;break;}tl=t;t+=max(.02+.006*t,d*.42);if(t>90.)break;}
 if(hit){float a=tl,b=t;for(int i=0;i<6;i++){float m=.5*(a+b);vec3 q=ro+rd*m;if(q.y<H(q.xz))b=m;else a=m;}t=b;}
 vec3 c=sky(rd); float far=hit?t:1e3; vec3 fog=sky(normalize(vec3(rd.x,.03,rd.z)));
 float tw=rd.y<-.001?(uLvl-ro.y)/rd.y:1e4; bool wet=uLvl>-1.5&&tw>0.&&tw<far&&tw<80.;
 if(hit){vec3 q=ro+rd*t;float e=.012+.004*t;vec3 n=normalize(vec3(H(q.xz-vec2(e,0))-H(q.xz+vec2(e,0)),2.*e,H(q.xz-vec2(0,e))-H(q.xz+vec2(0,e))));
  float g=fbm(q.xz*6.),g2=vn(q.xz*34.),st=.5+.5*sin(q.y*15.+fbm(q.xz*1.3)*7.);
  vec3 a=mix(vec3(.47,.20,.10),vec3(.74,.42,.24),g); a=mix(a,vec3(.36,.17,.11),(1.-n.y)*1.1*st); float nr=1./(1.+t*.35),pb=vn(q.xz*58.),pc=vn(q.xz*130.); a*=.86+.28*g2+nr*((pb-.5)*.55+(pc-.5)*.5); n=normalize(n+vec3(pb-vn(q.xz*58.+vec2(.6,0)),0,pb-vn(q.xz*58.+vec2(0,.6)))*nr*1.4); n=normalize(n+vec3(g2-.5,0,vn(q.xz*31.+9.)-.5)*.28/(1.+t*.12));
  float sh=1.,k=.12;for(int i=0;i<22;i++){vec3 s=q+sun*k+vec3(0,.02,0);float d=s.y-H(s.xz);sh=min(sh,smoothstep(-.02,.09,d/k*1.2+.02));k*=1.32;if(sh<.01)break;}
  float wl=smoothstep(.16,.0,q.y-uLvl)*step(-1.2,uLvl); a*=1.-.45*wl*(1.-uIce); float fr=uFrost*smoothstep(.55,.85,n.y+g*.35)*smoothstep(.35,.7,g+.12*(1.-sh)); a=mix(a,vec3(.86,.85,.84),fr*mix(.75,.35,smoothstep(3.,26.,t)));
  float li=max(dot(n,sun),0.); c=a*(li*sh*vec3(1.75,1.42,1.12)+mix(vec3(.36,.27,.21),vec3(.34,.38,.44),uAir)*(.55+.45*n.y)); c=mix(c,fog,1.-exp(-pow(t*mix(.021,.026,uAir),1.4)));}
 if(wet){vec3 q=ro+rd*tw;vec3 under=c;float dep=far-tw;vec2 w=q.xz;float f=1./(1.+tw*.09);vec3 n=normalize(vec3((vn(w*3.1+uT*.7)-vn(w*3.1+vec2(3.,uT*.6))),7./f,(vn(w*3.7-uT*.5)-vn(w*3.7+vec2(uT*.55,8.)))));vec3 r=reflect(rd,n);r.y=abs(r.y);
  vec3 rf=sky(r); float tt=.15;for(int i=0;i<28;i++){vec3 s=q+r*tt;if(s.y<H(s.xz)){rf=mix(vec3(.42,.22,.13),fog,.25+tt*.012);break;}tt*=1.24;}
  float fr=.04+.96*pow(1.-max(dot(-rd,n),0.),5.); vec3 wc=mix(under*vec3(.62,.8,.8),vec3(.035,.13,.14),1.-exp(-dep*.9)); wc=mix(wc,rf,fr); wc+=vec3(1.,.9,.7)*pow(max(dot(r,sun),0.),260.)*1.2;
  float cr=fbm(w*1.7),cl=smoothstep(.015,.0,abs(vn(w*1.1+cr*1.5)-.5)); vec3 ic=mix(vec3(.72,.77,.79),vec3(.9,.89,.86),cr)*(.72+.3*sun.y); ic=mix(ic,vec3(.4,.55,.6),cl*.6); ic=mix(ic,rf,fr*.35); wc=mix(wc,ic,uIce); c=mix(wc,fog,1.-exp(-pow(tw*.022,1.4)));}
 c=c*(1.+c*.12); c*=1.-.18*dot(p,p); c+= (hash(gl_FragCoord.xy+fract(uT))-.5)/160.; o=vec4(pow(clamp(c,0.,1.),vec3(.4545+.12)),1.);}`);
}
const sc = { air: 0, lvl: -1.7, ice: 1, frost: 0.4, cloud: 0 };

/* ---------- 컵 셋 ---------- */
const cc = $('#cups'), g = cc.getContext('2d'); let W = 1, H = 1; fitCanvas(cc, { ctx: g, onResize: (w, h) => { W = w; H = h; } });
const NAME = { ice: '얼음', water: '물', boil: '끓어 사라짐', vapor: '바로 수증기' };
function drawCups(dt, time) {
  g.clearRect(0, 0, W, H); const sm = W < 560, cw = sm ? Math.min(66, W * 0.17) : 104, ch = Math.min(cw * 1.12, H * 0.34), gap = sm ? W / 3.15 : 172, y = H - (innerWidth >= 600 && innerWidth <= 1000 && innerHeight <= 500 ? 102 : sm ? 46 : 122), cx = W / 2; const calm = reduced(), ty = y - cw * 0.13, sh = g.createLinearGradient(0, ty, 0, H); // 컵을 올려 둔 현무암 판
  sh.addColorStop(0, '#8a5a43'); sh.addColorStop(0.05, '#6b4230'); sh.addColorStop(0.3, '#4c2c20'); sh.addColorStop(1, '#371d14'); g.fillStyle = sh; g.beginPath(); g.moveTo(0, H); for (let k = 0; k <= 40; k++) g.lineTo(W * k / 40, ty + Math.sin(k * 1.7) * 2.2 + Math.sin(k * 4.1) * 1.4); g.lineTo(W, H); g.fill(); g.fillStyle = 'rgba(255,220,190,.10)'; for (let k = 0; k < 150; k++) g.fillRect(k * 73.7 % W, ty + 8 + k * 31.3 % (H - ty), 2, 1.4);
  cups.forEach((c, i) => {
    const x = cx + (i - 1) * gap, s = c.s; c.t += dt; c.mix.ice = damp(c.mix.ice, s === 'ice' || s === 'vapor' ? 1 : 0, 4, dt); if (s === 'boil' || s === 'vapor') { c.fill -= dt * (s === 'boil' ? 0.16 : 0.1); if (c.fill < 0.02) c.fill = c.t > 0.5 ? 1 : c.fill; } else c.fill = damp(c.fill, 1, 3, dt);
    const lv = clamp(c.fill) * ch * 0.7, x0 = x - cw / 2, base = y; g.fillStyle = 'rgba(40,14,6,.4)'; g.beginPath(); g.ellipse(x + cw * 0.12, base + 5, cw * 0.72, 9, 0, 0, 7); g.fill();
    const q = c.mix.ice, bx = cw * 0.06, top = base - 5 - lv; g.save(); g.beginPath(); g.roundRect(x0 + bx, base - ch, cw - bx * 2, ch - 5, [0, 0, cw * 0.1, cw * 0.1]); g.clip();
    if (q < 0.98) { g.globalAlpha = 1 - q; const w = g.createLinearGradient(0, top, 0, base); w.addColorStop(0, 'rgba(132,196,200,.88)'); w.addColorStop(1, 'rgba(38,112,124,.92)'); g.fillStyle = w; g.beginPath(); g.moveTo(x0, base); for (let k = 0; k <= 12; k++) g.lineTo(x0 + cw * k / 12, top + (s === 'boil' && !calm ? Math.sin(k * 1.9 + time * 17) * 3.2 : Math.sin(k * 0.7 + time * 1.6) * 0.8)); g.lineTo(x0 + cw, base); g.fill(); g.fillStyle = 'rgba(255,255,255,.5)'; g.fillRect(x0, top - 1, cw, 1.6); g.globalAlpha = 1; }
    if (q > 0.02) { g.globalAlpha = q; const n = [[-0.22, 0, 0.12], [0.2, 0.02, -0.16], [-0.02, 0.4, 0.3], [0.24, 0.44, 0.05], [-0.25, 0.46, -0.2]], sz = cw * 0.38 * Math.sqrt(clamp(c.fill)); n.forEach(([dx, dy, a]) => { g.save(); g.translate(x + dx * cw, base - 8 - sz / 2 - dy * ch * 0.78 * clamp(c.fill)); g.rotate(a); const w = g.createLinearGradient(-sz / 2, -sz / 2, sz / 2, sz / 2); w.addColorStop(0, 'rgba(255,255,255,.95)'); w.addColorStop(0.5, 'rgba(196,220,226,.85)'); w.addColorStop(1, 'rgba(140,182,194,.9)'); g.fillStyle = w; g.beginPath(); g.roundRect(-sz / 2, -sz / 2, sz, sz, sz * 0.16); g.fill(); g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 1; g.stroke(); g.strokeStyle = 'rgba(110,150,162,.5)'; g.beginPath(); g.moveTo(-sz * 0.3, sz * 0.2); g.lineTo(sz * 0.05, -sz * 0.05); g.lineTo(sz * 0.28, -sz * 0.3); g.stroke(); g.restore(); }); g.globalAlpha = 1; }
    if (s === 'boil' && c.bub.length < 26 && Math.random() < dt * 60) c.bub.push([x0 + bx + Math.random() * (cw - bx * 2), base - 8, 1.5 + Math.random() * cw * 0.05]); g.strokeStyle = 'rgba(240,252,252,.85)'; g.lineWidth = 1.2; for (const b of c.bub) { b[1] -= dt * (ch * 1.1); b[2] += dt * 3; g.beginPath(); g.arc(b[0], b[1], b[2], 0, 7); g.stroke(); } c.bub = c.bub.filter((b) => b[1] > top); g.restore();
    if ((s === 'boil' || s === 'vapor') && !calm) for (let k = 0; k < 5; k++) { const u = (time * 0.55 + k / 5) % 1; g.fillStyle = `rgba(255,248,240,${0.3 * (1 - u) * Math.min(1, u * 5)})`; g.beginPath(); g.arc(x + Math.sin(k * 2.4 + time) * cw * 0.2, base - ch * 0.75 - u * ch * 0.9, cw * (0.12 + u * 0.24), 0, 7); g.fill(); }
    const gg = g.createLinearGradient(x0, 0, x0 + cw, 0); gg.addColorStop(0, 'rgba(255,255,255,.55)'); gg.addColorStop(0.12, 'rgba(255,255,255,.12)'); gg.addColorStop(0.8, 'rgba(255,255,255,.04)'); gg.addColorStop(1, 'rgba(255,255,255,.42)'); g.fillStyle = gg; g.beginPath(); g.roundRect(x0, base - ch, cw, ch, [2, 2, cw * 0.13, cw * 0.13]); g.fill(); g.strokeStyle = 'rgba(255,250,244,.85)'; g.lineWidth = 1.6; g.stroke();
    g.textAlign = 'center'; const t1 = `${c.name} ${fmt(c.temp)}`, t2 = NAME[s]; g.font = `700 ${sm ? 13 : 16}px "Gothic A1", sans-serif`; const tw = Math.max(g.measureText(t1).width, g.measureText(t2).width) + (sm ? 10 : 20), hh = sm ? 36 : 48; g.fillStyle = 'rgba(58,22,10,.82)'; g.beginPath(); g.roundRect(x - tw / 2, base + 7, tw, hh, 3); g.fill(); g.fillStyle = '#ffeedd'; g.fillText(t1, x, base + (sm ? 21 : 27)); g.fillStyle = s === 'water' ? '#9fe3e6' : s === 'ice' ? '#d7e7ec' : '#ffc79a'; g.fillText(t2, x, base + (sm ? 37 : 47));
  });
}
const fmt = (t) => `${t < -0.5 ? '−' : ''}${Math.abs(Math.round(t))}°C`;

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
SRC.forEach(([full, name, pa], i) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'k-btn'; b.innerHTML = `<span>${name}</span><small>+${(pa / 1013.25).toFixed(pa < 1000 ? 1 : 0)}%</small>`; b.setAttribute('aria-label', `${full}, 지구 기압의 ${(pa / 1013.25).toFixed(1)}퍼센트`); b.onclick = () => { audio.ensure(); st.real[i] = !st.real[i]; audio.noise({ dur: 1.1, gain: 0.14, freq: st.real[i] ? 500 : 1400, slideTo: st.real[i] ? 2200 : 300, q: 0.7, send: 0.2 }); haptic(10); sync(); }; $('#real').append(b); });
$('#r-air').oninput = (e) => { audio.ensure(); st.air = +e.target.value; sync(); }; $('#r-heat').oninput = (e) => { audio.ensure(); st.heat = +e.target.value; sync(); };
$('#b-reset').onclick = () => { audio.ensure(); st.real.fill(false); st.air = st.heat = 0; sync(); }; audio.bindMute($('#b-mute'));
const kpa = (p) => (p < 10000 ? `${(p / 100).toFixed(p < 2000 ? 1 : 0)}hPa` : `${Math.round(p / 100).toLocaleString('ko-KR')}hPa`);
function sync() { [...$('#real').children].forEach((b, i) => b.setAttribute('aria-pressed', String(st.real[i]))); $('#r-air').value = st.air; $('#r-heat').value = st.heat; $('#o-air').textContent = st.air ? `+${Math.round(airPa() / 1013.25)}%` : '없음'; $('#o-heat').textContent = st.heat ? `+${Math.round(st.heat)}°C` : '없음'; }
function finds() { $('#finds').innerHTML = FIND.map((f, i) => `<li class="${st.found.has(i) ? 'is-on' : ''}">${f}</li>`).join(''); }
function find(i) { if (st.found.has(i)) return; st.found.add(i); finds(); haptic([10, 40, 20]); [0, 5, 9].forEach((n, k) => audio.tone({ freq: 294 * 2 ** (n / 12), at: audio.now + k * 0.1, dur: 0.9, gain: 0.07, send: 0.45, type: 'triangle' })); window.WonderLab?.record({ finds: [...st.found] }); window.WonderLab?.record({ found: st.found.size }, (a, b) => !(a.found >= b.found)); }
let last = '';
function say(cl) {
  const b = boilAt(now.p), all = st.real.every(Boolean), w = cups.filter((c) => c.s === 'water').length; let t;
  if (w === 3) t = '극에서 적도까지 물이 고여요. 그래도 숨 쉴 산소는 아직 없어요.';
  else if (w) t = `${cups.filter((c) => c.s === 'water').map((c) => c.name).join('와 ')}의 컵에 물이 그대로 고여 있어요.`;
  else if (cups.some((c) => c.s === 'boil')) t = `얼음은 녹았는데 바로 끓어 버려요. 이 기압에서는 물이 ${b < 10 ? b.toFixed(1) : Math.round(b)}°C에 끓거든요. 공기를 더해 보세요.`;
  else if (all && !st.air && !st.heat) t = `알려진 이산화탄소를 다 모아도 지구 기압의 ${Math.round(now.p / 1013.25)}%, 적도는 ${fmt(cl.eq)}예요. 물은 아직 얼음이에요.`;
  else if (now.p > 1200) t = `기압이 지구의 ${(now.p / 1013.25).toFixed(now.p < 10000 ? 1 : 0)}%가 됐어요. 아직 추워서 컵은 모두 얼음이에요.`;
  else if (st.heat > 1) t = `데우고 있어요. 적도가 0°C를 넘으면 컵이 어떻게 될까요?`;
  else t = '지금의 화성이에요. 공기가 지구의 0.6%뿐이라 물은 1°C도 되기 전에 끓어요. 컵 속 물이 고이게 해 보세요.';
  if (t !== last) { last = t; $('#say').textContent = t; }
}
function lifeOf(dt, time) {
  now.p = Math.exp(damp(Math.log(now.p), Math.log(goalP()), reduced() ? 40 : 5, dt)); now.heat = damp(now.heat, st.heat, reduced() ? 40 : 5, dt); const cl = climate(now.p, now.heat);
  for (const c of cups) { c.temp = cl[c.key]; const s = phase(now.p, c.temp); if (s !== c.s) { if (s === 'water') audio.tone({ freq: 620, slideTo: 1100, dur: 0.12, gain: 0.08, send: 0.3 }); if (s === 'ice') audio.noise({ dur: 0.08, gain: 0.12, freq: 4200, q: 4 }); c.s = s; c.t = 0; } if (s === 'boil' && Math.random() < dt * 9) audio.tone({ freq: 260 + Math.random() * 380, slideTo: 700 + Math.random() * 300, dur: 0.05, gain: 0.025 }); }
  const b = boilAt(now.p); if (cups.some((c) => c.s === 'boil' && c.temp < 25 && c.fill < 0.8)) find(0); if (st.real.every(Boolean) && now.p > 14500) find(1); if (now.p > 6282) find(2); if (cups[0].s === 'water') find(3); if (cups.every((c) => c.s === 'water')) find(4);
  $('#n-p').textContent = kpa(now.p); $('#n-t').textContent = fmt(cl.eq); $('#n-b').textContent = b < 10 ? `${b.toFixed(1)}°C` : fmt(b); say(cl);
  const e = cups[0].s, k = reduced() ? 9 : 0.9; sc.air = damp(sc.air, 1 - Math.exp(-now.p / 45000), 3, dt); sc.lvl = damp(sc.lvl, e === 'water' ? 0.16 : e === 'ice' && cl.eq > -12 && now.p > 3000 ? 0.02 : -1.7, k, dt); sc.ice = damp(sc.ice, e === 'water' ? 0 : 1, 2.4, dt); sc.frost = damp(sc.frost, clamp((2 - cl.eq) / 90), 2, dt); sc.cloud = damp(sc.cloud, e === 'water' ? clamp((cl.eq + 4) / 14) : 0, 0.8, dt);
  dc.setAttribute('aria-valuetext', `기압 ${kpa(now.p)}, 적도 ${fmt(cl.eq)}`);
}
sync(); finds();
loop({ render(_, dt, time) { lifeOf(dt, time); if (gl) gl.draw(prog, { uRes: [lc.width, lc.height], uT: reduced() ? 0 : time, uAir: sc.air, uLvl: sc.lvl, uIce: sc.ice, uFrost: sc.frost, uCloud: sc.cloud, uH: tex }); drawCups(dt, time); drawDia(); } });
window.__lab = { st, now, climate, phase, boilAt, esW, cups, sync, goalP, dx, dy, sc };
