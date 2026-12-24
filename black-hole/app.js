import { $, clamp, lerp, damp, fitCanvas, pointIn, audio, loop, haptic, reduced, shader, rng } from '../lib/kit.js';
// 길이 단위는 슈바르츠실트 반지름(rs=1). 빛의 길: d²x/dλ² = -1.5·h²·x/r⁵ (h = x×v). 슈바르츠실트 빛 궤도식 u″+u=1.5u² 과 같은 식이다.
const RIN = 3, ROUT = 12.5, BC = Math.sqrt(27) / 2, C = 299792.458, RS_SUN = 2.95325;

/* ---------- 빛 추적 (화면 셰이더와 같은 식을 CPU로) ---------- */
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const norm = (a) => { const l = Math.hypot(...a); return a.map((v) => v / l); };
export function trace(p, v, { far = 40, eps = 0.03, max = 6000, keep = true } = {}) {
  p = [...p]; v = [...v]; const h = cross(p, v), h2 = dot(h, h), pts = [[...p]], hits = []; let turn = 0, end = 'lost';
  const acc = (q) => { const r2 = dot(q, q), k = -1.5 * h2 / (r2 * r2 * Math.sqrt(r2)); return [q[0] * k, q[1] * k, q[2] * k]; };
  for (let i = 0; i < max; i++) {
    const r = Math.hypot(...p), dt = eps * r, a = acc(p), q = p.map((x, k) => x + v[k] * dt / 2), v2 = v.map((x, k) => x + a[k] * dt / 2), am = acc(q);
    // 4차 룽게쿠타
    const p3 = p.map((x, k) => x + v2[k] * dt / 2), v3 = v.map((x, k) => x + am[k] * dt / 2), a3 = acc(p3), p4 = p.map((x, k) => x + v3[k] * dt), v4 = v.map((x, k) => x + a3[k] * dt), a4 = acc(p4);
    const n = p.map((x, k) => x + dt / 6 * (v[k] + 2 * v2[k] + 2 * v3[k] + v4[k])); v = v.map((x, k) => x + dt / 6 * (a[k] + 2 * am[k] + 2 * a3[k] + a4[k]));
    if (p[1] * n[1] < 0) { const t = p[1] / (p[1] - n[1]), c = p.map((x, k) => lerp(x, n[k], t)), cr = Math.hypot(...c); if (cr > RIN && cr < ROUT) hits.push({ i: pts.length, p: c, r: cr, top: p[1] > 0 }); }
    const cs = dot(p, n) / (r * Math.hypot(...n)); turn += Math.acos(clamp(cs, -1, 1)); p = n; if (keep) pts.push([...p]);
    const R = Math.hypot(...p); if (R < 1.001) { end = 'hole'; break; } if (R > far && dot(p, v) > 0) { end = 'sky'; break; }
  }
  return { pts, hits, turn, end, v: norm(v), h: norm(h) };
}

/* ---------- 그림 ---------- */
const cv = $('#gl'), gl = shader(cv); let W = 1, H = 1, G = null, q = 1;
const FRAG = `uniform vec2 uRes;uniform vec3 uPos;uniform mat3 uCam;uniform float uF,uT,uDisk,uDop,uGal;uniform vec3 uGd,uH0,uH1,uH2;
float h1(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h1(i),h1(i+vec3(1,0,0)),f.x),mix(h1(i+vec3(0,1,0)),h1(i+vec3(1,1,0)),f.x),f.y),mix(mix(h1(i+vec3(0,0,1)),h1(i+vec3(1,0,1)),f.x),mix(h1(i+vec3(0,1,1)),h1(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*n3(p);p=p*2.03+7.1;a*=.5;}return s;}
vec3 bb(float T){float t=T/100.;vec3 c;c.r=t<66.?1.:1.2929*pow(t-60.,-.1332);c.g=t<66.?.39008*log(t)-.63184:1.12989*pow(t-60.,-.0755);c.b=t>=66.?1.:t<19.?0.:.54320*log(t-10.)-1.19625;return pow(clamp(c,0.,1.),vec3(2.2));}
vec3 stars(vec3 d,float px){vec3 c=vec3(0);for(int l=0;l<2;l++){float s=l==0?38.:85.;vec3 a=abs(d),g;float m=max(a.x,max(a.y,a.z));g=d/m*s;vec3 id=floor(g);for(int k=0;k<1;k++){float h=h1(id+float(l)*91.);if(h>.80){vec3 o=vec3(h1(id+3.1),h1(id+5.7),h1(id+9.3))*.6+.2;vec3 q=normalize((id+o));float e=length(d-q);float mg=pow(h1(id+17.),9.)*3.5+.10;float w=max(.0009,px*.8);c+=bb(mix(3400.,11000.,h1(id+23.)))*mg*exp(-e*e/(w*w))*min(1.,.0016/w);}}}return c;}
vec3 sky(vec3 d,float px){vec3 c=stars(d,px);vec3 n=normalize(vec3(.35,.80,-.42));float b=dot(d,n);float m=exp(-b*b*26.);float f=fbm(d*5.+3.),k=fbm(d*11.+20.);float dust=smoothstep(.38,.66,fbm(d*vec3(8.)+40.))*exp(-b*b*160.);
c+=m*(f*f)*vec3(.20,.155,.12)*(1.-dust*.9)+m*k*k*k*vec3(.10,.085,.11);
if(uGal>0.){vec3 u=normalize(cross(uGd,vec3(0,1,0))),v=cross(u,uGd);vec2 e=vec2(dot(d,u),dot(d,v)+dot(d,u)*.35)/vec2(.085,.05);float r=length(e);if(dot(d,uGd)>0.&&r<3.){float a=atan(e.y,e.x)+log(r+.05)*2.6;c+=uGal*(vec3(1.,.78,.5)*1.5*exp(-r*r*9.)+vec3(.5,.62,1.)*.6*exp(-r*1.9)*(.35+.65*pow(.5+.5*cos(a*2.),2.)));}}
return c;}
// 뜨거운 점: 원반과 같은 빠르기로 돌며 뒤로 꼬리를 끈다
float hot(vec3 q,float r,float ph){if(q.z<=.001)return 0.;float d=mod(ph-q.y,6.28318),w=(r-q.x)/.62;return q.z*exp(-w*w)*(exp(-d*1.5)+exp(-(6.28318-d)*7.));}
vec4 disk(vec3 p,float r,vec3 h){float om=sqrt(.5/(r*r*r)),ph=atan(p.z,p.x),lr=log(r);float s=0.,T=26.;
for(int k=0;k<2;k++){float t=mod(uT+float(k)*T*.5,T),w=1.-abs(t/T*2.-1.);float a=ph+om*(t-T*.5)*1.;vec3 qv=vec3(cos(a)*3.2,sin(a)*3.2,lr*9.+float(k)*13.+floor((uT+float(k)*T*.5)/T)*3.7);float n=fbm(qv)*.62+fbm(vec3(cos(a)*2.,sin(a)*2.,lr*34.+5.))*.5;s+=w*n;}
float edge=smoothstep(${RIN.toFixed(1)},3.5,r)*(1.-smoothstep(8.5,${ROUT.toFixed(1)},r));float d=smoothstep(.30,.78,s)*edge;
float g=1.;if(uDop>.5){float L=-h.y;g=sqrt(1.-1.5/r)/(1.-om*L);}else g=.82;
float T0=pow(3.4/r,.75)*pow(max(0.,1.-sqrt(${(RIN * 0.93).toFixed(2)}/r)),.25)*1.62;float Te=T0*6100.*g;float I=pow(T0*g,4.)*5.5;float ht=(hot(uH0,r,ph)+hot(uH1,r,ph)+hot(uH2,r,ph))*g*g*g;return vec4(bb(clamp(Te,1000.,20000.))*I*(.18+1.5*d*d)+vec3(1.,.80,.52)*ht*5.,clamp(d*1.15+edge*.22+ht*.5,0.,.96));}
void main(){vec2 s=(gl_FragCoord.xy*2.-uRes)/uRes.y;vec3 v=uCam*normalize(vec3(s,uF)),p=uPos;float px=2./(uRes.y*uF);vec3 h=cross(p,v);float h2=dot(h,h);vec3 col=vec3(0);float tr=1.;float jit=h1(vec3(gl_FragCoord.xy,1.));
// 멀리 비켜 가는 빛은 약한 휨 근사로 바로 하늘로 보낸다
bool esc=false;p+=v*.02*jit;
for(int i=0;i<230;i++){float r2=dot(p,p),r=sqrt(r2);if(r<1.01)break;if(r>uF*0.+30.&&dot(p,v)>0.){esc=true;break;}
float dt=r*(r<4.?.055:.10);vec3 a=-1.5*h2*p/(r2*r2*r);vec3 vh=v+a*dt*.5,n=p+vh*dt;float n2=dot(n,n);vec3 a2=-1.5*h2*n/(n2*n2*sqrt(n2));
if(uDisk>0.&&p.y*n.y<0.){float t=p.y/(p.y-n.y);vec3 c=mix(p,n,t);float cr=length(c);if(cr>${RIN.toFixed(1)}&&cr<${ROUT.toFixed(1)}){vec4 k=disk(c,cr,h);col+=tr*k.rgb*k.a*uDisk;tr*=1.-k.a*uDisk;if(tr<.02)break;}}
v=vh+a2*dt*.5;p=n;}
if(esc)col+=tr*sky(normalize(v),px);o=vec4(min(col,vec3(40.)),1);}`;
const BLUR = 'uniform sampler2D uTex;uniform vec2 uD;uniform float uTh;void main(){vec3 c=vec3(0);float w=0.;for(int i=-6;i<=6;i++){float k=exp(-float(i*i)/14.);vec3 t=texture(uTex,uv+uD*float(i)).rgb;c+=k*max(t-uTh,0.);w+=k;}o=vec4(c/w,1);}';
const FIN = 'uniform sampler2D uTex,uB,uB2;uniform float uT,uDim;float h(vec2 p){return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5);}void main(){vec3 c=texture(uTex,uv).rgb+texture(uB,uv).rgb*.16+texture(uB2,uv).rgb*.17;c*=uDim*.82;c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);c=pow(clamp(c,0.,1.),vec3(1./2.2));c+=(h(gl_FragCoord.xy+fract(uT)*91.)-.5)*.018;o=vec4(c,1);}';
let P = null, T = null;
/* 셰이더는 뒤에서 엮는다. 끝날 때까지 화면이 멈추지 않고, 다 되면 블랙홀이 서서히 떠오른다 */
if (gl) {
  const g = gl.gl, X = g.getExtension('KHR_parallel_shader_compile'), sh = (p, t, s) => { const k = g.createShader(t); g.shaderSource(k, s); g.compileShader(k); g.attachShader(p, k); return k; };
  const L = [FRAG, BLUR, FIN].map((f) => { const p = g.createProgram(); sh(p, g.VERTEX_SHADER, '#version 300 es\nout vec2 uv;void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);uv=p;gl_Position=vec4(p*2.-1.,0,1);}'); const k = sh(p, g.FRAGMENT_SHADER, '#version 300 es\nprecision highp float;precision highp int;precision highp sampler2D;\nin vec2 uv;out vec4 o;\n' + f); g.linkProgram(p); return { p, k }; });
  const uni = ({ p, k }) => { if (!g.getProgramParameter(p, g.LINK_STATUS)) throw new Error('셰이더 오류: ' + (g.getShaderInfoLog(k) || g.getProgramInfoLog(p))); const u = {}; for (let i = 0, n = g.getProgramParameter(p, g.ACTIVE_UNIFORMS); i < n; i++) { const q = g.getActiveUniform(p, i); u[q.name.replace(/\[0\]$/, '')] = { loc: g.getUniformLocation(p, q.name), type: q.type, size: q.size }; } return { p, u }; };
  const t0 = performance.now(), wait = () => { if (X && performance.now() - t0 < 9000 && !L.every((q) => g.getProgramParameter(q.p, X.COMPLETION_STATUS_KHR))) { setTimeout(wait, 30); return; } P = { a: uni(L[0]), b: uni(L[1]), f: uni(L[2]) }; mk(); cv.classList.add('is-on'); }; setTimeout(wait, 0);
}
const view = fitCanvas(cv, { maxDpr: 2, onResize: (w, h) => { W = w; H = h; mk(); } });
function mk() { if (!gl || !P) return; const g = gl.gl, s = q * Math.min(1, Math.sqrt(1.5e6 / (cv.width * cv.height))), w = Math.max(2, Math.round(cv.width * s)), h = Math.max(2, Math.round(cv.height * s)); if (T) for (const t of Object.values(T)) { g.deleteTexture(t.tex); g.deleteFramebuffer(t.fb); } const o = { f: gl.float }; T = { s: gl.target(w, h, o), a: gl.target(w >> 2, h >> 2, o), b: gl.target(w >> 2, h >> 2, o), c: gl.target(w >> 4, h >> 4, o), d: gl.target(w >> 4, h >> 4, o) }; }
if (!gl) msg('이 브라우저에서는 블랙홀 화면을 그릴 수 없어요. 빛 던지기는 할 수 있어요.');

/* ---------- 카메라 ---------- */
const cam = { wide: 1, off: 0, yaw: 0.6, pitch: 0.16, dist: 25, ty: 0.6, tp: 0.16, td: 25, roll: 0 }; let spin = 0.012, disk = true, dop = true, dk = 1, gal = 1, tm = 40, idle = 0;
const GD = norm([Math.cos(2.35), 0.10, Math.sin(2.35)]);
function camera() {
  const { yaw, pitch, dist } = cam, tall = H > W * 1.05, pos = [Math.cos(yaw) * Math.cos(pitch) * dist, Math.sin(pitch) * dist, Math.sin(yaw) * Math.cos(pitch) * dist], f0 = norm([-pos[0], -pos[1], -pos[2]]), sd = norm(cross(f0, [0, 1, 0])), f = cam.off ? norm(f0.map((v, i) => v + sd[i] * Math.tan(cam.off))) : f0; let r = norm(cross(f, [0, 1, 0])), u = cross(r, f); const R = tall ? -0.98 : -0.16, c = Math.cos(R), s = Math.sin(R), r2 = r.map((v, i) => v * c + u[i] * s), u2 = u.map((v, i) => u[i] * c - r[i] * s);
  return { pos, r: r2, u: u2, f, F: (tall ? 1.5 : Math.min(1.95, 1.2 * W / H)) * cam.wide };
}
const rayAt = (x, y) => { const c = camera(), sx = (2 * x - W) / H, sy = (H - 2 * y) / H; return { p: c.pos, v: norm(c.r.map((_, i) => c.r[i] * sx + c.u[i] * sy + c.f[i] * c.F)) }; };

/* ---------- 누른 빛 읽기 ---------- */
const FOUND = { shadow: '그림자', front: '원반 앞쪽', over: '원반 뒤쪽 윗면', under: '원반 뒤쪽 아랫면', ring: '광자 고리', star: '휘어 온 별빛', einstein: '아인슈타인 고리' };
let found = new Set(); try { const a = JSON.parse(localStorage.getItem('wl_blackhole_found')); if (Array.isArray(a)) found = new Set(a.filter((k) => FOUND[k])); } catch { /* 새로 시작 */ }
let picked = null;
function read(x, y) {
  const ry = rayAt(x, y), t = trace(ry.p, ry.v), hit = disk ? t.hits : [], deg = Math.round(bend(t, ry.v)); let k, s;
  if (hit.length) { const c = hit[0], camSide = c.p[0] * ry.p[0] + c.p[2] * ry.p[2] > 0, sameFace = c.top === (ry.p[1] > 0); // 처음 만난 면만 보면 된다. 원반은 거의 불투명하다.
    if (hit.length > 2 || t.turn > Math.PI * 2.05 && hit.length > 1) { k = 'ring'; s = '원반을 여러 번 가로지른 빛이에요. 블랙홀 바로 바깥을 돌아 나와 가는 고리로 보여요.'; }
    else if (!sameFace) { k = 'under'; s = '원반 뒤쪽 아랫면에서 나온 빛이에요. 블랙홀 아래를 돌아 올라왔어요.'; } else if (camSide) { k = 'front'; s = `원반 앞쪽, 지평선 반지름의 ${c.r.toFixed(1)}배 거리에서 거의 곧게 왔어요.`; } else { k = 'over'; s = '원반 뒤쪽 윗면이에요. 가려져야 할 곳인데 빛이 위로 넘어와서 보여요.'; }
  } else if (t.end === 'hole') { k = 'shadow'; s = '여기서 되짚어 간 길은 지평선에서 끝나요. 올 수 있는 빛이 없어 까매요.'; } else { k = deg > 4 ? 'star' : null; s = t.turn > Math.PI * 2 ? `블랙홀을 한 바퀴 돌아 나온 별빛이에요. 방향이 ${deg}도 꺾였어요.` : `뒤쪽 하늘의 별빛이에요. 오는 길에 ${deg}도 꺾였어요.`; if (t.turn > Math.PI * 2 && deg > 200) k = 'ring'; }
  picked = { t, end: hit.length ? hit[0].i : t.pts.length, x, y }; launchPulse(picked, k); if (hit.length) flare(hit[0].r, Math.atan2(hit[0].p[2], hit[0].p[0]), 1); if (k === 'shadow') startDive(); else dive = null; $('#path').hidden = false; $('#pathmsg').textContent = s; drawMini(); find(k); audio.tone({ freq: k === 'shadow' ? 70 : 240 + Math.min(deg, 400) * 1.6, slideTo: k === 'shadow' ? 34 : undefined, dur: 0.5, gain: 0.09, type: 'triangle', send: 0.5 }); return k;
}
/** 처음 방향 v에서 나갈 때 방향까지 꺾인 총 각(라디안). 돈 바퀴 수까지 센다. */
function total(t, v) { const d = Math.atan2(dot(t.h, cross(v, t.v)), dot(v, t.v)); return d + 2 * Math.PI * Math.round((t.turn - Math.PI - d) / (2 * Math.PI)); }
function bend(t, v) { return t.end === 'hole' ? 0 : Math.abs(total(t, v)) * 57.2958; }
function find(k) { if (!k || found.has(k)) return; found.add(k); try { localStorage.setItem('wl_blackhole_found', JSON.stringify([...found])); } catch { /* 저장 불가 */ } haptic(14); msg(`${FOUND[k]}를 찾았어요. ${found.size}/7`.replace(/([가-힣])를/, (_, c) => c + ((c.charCodeAt(0) - 44032) % 28 ? '을' : '를'))); [0, 7, 12].forEach((n, i) => audio.tone({ freq: 392 * 2 ** (n / 12), at: audio.now + 0.12 + i * 0.09, dur: 0.6, gain: 0.05, send: 0.5 })); save(); }
const mc = $('#mini'), mg = mc.getContext('2d'), mv = fitCanvas(mc, { ctx: mg, onResize: () => requestAnimationFrame(() => drawMini()) });
function drawMini() {
  if (!picked) return; const { t, end } = picked, w = mv.w, h = mv.h, a = norm(t.pts[0]), n = t.h, b = cross(n, a), S = Math.min(w / 34, h / 13), X = (p) => [w * 0.36 + dot(p, a) * S * -1 + 0, h / 2 - dot(p, b) * S]; mg.clearRect(0, 0, w, h);
  if (disk) { // 이 평면이 원반과 만나는 줄
    const l = norm(cross(n, [0, 1, 0])); mg.strokeStyle = '#a8642a'; mg.lineWidth = 3; for (const s of [-1, 1]) { mg.beginPath(); mg.moveTo(...X(l.map((v) => v * s * RIN))); mg.lineTo(...X(l.map((v) => v * s * ROUT))); mg.stroke(); } }
  mg.setLineDash([2, 4]); mg.strokeStyle = 'rgba(246,222,184,.5)'; mg.lineWidth = 1; mg.beginPath(); mg.arc(...X([0, 0, 0]), 1.5 * S, 0, 7); mg.stroke(); mg.setLineDash([]); mg.fillStyle = '#000'; mg.strokeStyle = '#f6e9d6'; mg.beginPath(); mg.arc(...X([0, 0, 0]), S, 0, 7); mg.fill(); mg.stroke();
  mg.strokeStyle = '#ffe2ac'; mg.lineWidth = 1.6; mg.beginPath(); for (let i = 0; i <= Math.min(end, t.pts.length - 1); i++) mg.lineTo(...X(t.pts[i])); mg.stroke(); mg.fillStyle = '#ffe2ac'; if (end < t.pts.length) { const e = X(t.pts[Math.min(end, t.pts.length - 1)]); mg.beginPath(); mg.arc(...e, 3, 0, 7); mg.fill(); }
  mg.font = '13px "Gothic A1",sans-serif'; mg.fillStyle = '#cbb79b'; mg.textAlign = 'left'; mg.fillText('← 내 눈', 8, h / 2 + 20);
}

/* ---------- 빛이 휘감기는 순간 ---------- */
// 누른 빛이 실제로 온 길을 화면 위에 겹쳐 그린다. 원반을 누르면 그 자리에 뜨거운 점이 켜져 원반과 함께 돈다. 그림자를 누르면 가까이 끌려갔다 나온다.
const fxc = $('#fx'), fg = fxc.getContext('2d'), fv = fitCanvas(fxc, { ctx: fg, maxDpr: 1.5 }); let pulse = null, dive = null, rip = [], whip = null, fxDirty = false; const HOT = [{ r: 4.1, p: 1.2, t: 40, s: .5, keep: true }, { s: 0 }, { s: 0 }]; let hotN = 0;
const om = (r) => Math.sqrt(.5 / (r * r * r));
function flare(r, ph, s) { const h = HOT[1 + hotN++ % 2]; Object.assign(h, { r, p: ph, t: tm, s: s * 1.5 }); if (audio.ctx) { const f = 196 * 2 ** ([24, 19, 16, 12, 7, 4, 0][clamp(Math.floor((r - 3) / 1.35), 0, 6)] / 12); audio.tone({ freq: f, type: 'triangle', dur: 1.1, gain: .1, send: .7 }); audio.tone({ freq: f * 1.5, dur: 1.6, gain: .05, send: .9, at: audio.now + .06 }); audio.tone({ freq: 82, slideTo: 55, dur: .5, gain: .2, send: .4 }); } haptic(10); }
const hotU = (h) => { if (!h.s) return [4, 0, 0]; const a = (h.p - om(h.r) * (tm - h.t)) % 6.28318; return [h.r, (a + 12.56636) % 6.28318, h.s]; };
/* 빛이 날아가는 소리: 블랙홀에 가까울수록 높고 세다 */
function whipOn() { const c = audio.ctx; if (!c) return; whipOff(); const g = c.createGain(), f = c.createBiquadFilter(), o = c.createOscillator(), o2 = c.createOscillator(); g.gain.value = 0; f.type = 'lowpass'; f.frequency.value = 1400; o.type = 'triangle'; o2.type = 'sawtooth'; o.connect(f); const k = c.createGain(); k.gain.value = .22; o2.connect(k).connect(f); f.connect(g).connect(audio.master); g.connect(audio.wet); o.start(); o2.start(); whip = { g, o, o2, f }; }
function whipSet(R) { if (!whip) return; const q = audio.ctx.currentTime, u = clamp((9 - R) / 7.6), f = 150 * 2 ** (u * 2.35); whip.o.frequency.setTargetAtTime(f, q, .03); whip.o2.frequency.setTargetAtTime(f * .5, q, .03); whip.f.frequency.setTargetAtTime(600 + 2600 * u, q, .04); whip.g.gain.setTargetAtTime(.02 + .13 * u * u, q, .03); }
function whipOff() { if (!whip) return; const w = whip, q = audio.ctx.currentTime; whip = null; w.g.gain.setTargetAtTime(0, q, .06); w.o.stop(q + .5); w.o2.stop(q + .5); }
function launchPulse(pk, k) { const a = pk.t.pts, n = Math.min(pk.end, a.length - 1); let e = n; while (e > 2 && Math.hypot(...a[e]) > 15) e--; pulse = { a, i: k === 'shadow' ? 0 : e, e: k === 'shadow' ? n : e, k, x: pk.x, y: pk.y, t: 0, fade: 1, done: false }; if (k === 'shadow') pulse.i = Math.max(0, n - 60); whipOn(); }
function startDive() { if (reduced() || mode !== 'look') return; dive = { t: -.95, y: cam.ty, p: cam.tp, d: cam.td, hit: false }; }
function stepDive(dt) {
  const D = dive, L = 7.6, was = D.t; D.t += dt; if (D.t < 0) return 0; if (was < 0) { $('#path').hidden = true; picked = null; msg('그림자 쪽으로 끌려가요.'); audio.noise({ dur: 3.4, gain: .2, band: 'lowpass', freq: 120, slideTo: 1500, attack: 3, send: .5 }); audio.tone({ freq: 55, slideTo: 110, dur: 3.4, attack: 2.6, gain: .22, send: .5 }); }
  const u = clamp(D.t / L), s = Math.sin(Math.PI * u) ** 1.5, sg = D.p < 0 ? -1 : 1; cam.td = Math.exp(lerp(Math.log(D.d), Math.log(6.4), s)); cam.ty = D.y + Math.PI * 2 * (u - Math.sin(Math.PI * 2 * u) / (Math.PI * 2)); cam.tp = lerp(D.p, sg * .2, s); cam.wide = 1 - .3 * s; cam.off = .5 * s;
  if (!D.hit && u > .46) { D.hit = true; haptic([40, 30, 80]); msg('빛이 사방에서 휘감겨요.'); audio.tone({ freq: 98, slideTo: 31, dur: 3, gain: .5, send: .7 }); audio.noise({ dur: 2.8, gain: .22, band: 'lowpass', freq: 1600, slideTo: 90, send: .7 }); [0, 7, 12, 15, 19, 24].forEach((n, i) => audio.tone({ freq: 146.8 * 2 ** (n / 12), type: 'triangle', at: audio.now + .1 + i * .13, attack: .25, dur: 3.2, gain: .06, send: .9, pan: Math.sin(i * 1.9) * .8 })); flare(3.7, cam.yaw + 1.4, 1.5); }
  if (u >= 1) { dive = null; cam.wide = 1; cam.off = 0; msg(hello()); return 0; } return s;
}
function drawFx(dt) {
  const w = fv.w, h = fv.h; if (!pulse && !rip.length) { if (fxDirty) { fg.clearRect(0, 0, w, h); fxDirty = false; } return; } fxDirty = true; fg.clearRect(0, 0, w, h); fg.lineCap = 'round'; fg.globalCompositeOperation = 'lighter';
  if (pulse) { const p = pulse, c = camera(), dn = p.k === 'shadow', scr = (q) => { const v = [q[0] - c.pos[0], q[1] - c.pos[1], q[2] - c.pos[2]], z = dot(v, c.f); if (z < 1.2) return null; const b = Math.hypot(...cross(q, c.f)); return [(dot(v, c.r) / z * c.F * H + W) / 2, (H - dot(v, c.u) / z * c.F * H) / 2, dot(q, c.f) > 0 && b < 2.5 ? .25 : 1]; };
    if (!p.done) { let left = dt * 26; while (left > 0 && (dn ? p.i < p.e : p.i > 0)) { const a = p.a[p.i], b = p.a[p.i + (dn ? 1 : -1)], R = Math.hypot(...a); left -= Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) / Math.max(.3, 1 - 1 / Math.max(R, 1.02)); p.i += dn ? 1 : -1; } whipSet(Math.hypot(...p.a[p.i])); if (dn ? p.i >= p.e : p.i <= 0 || !scr(p.a[p.i])) { p.done = true; whipOff(); rip.push({ x: p.x, y: p.y, t: 0, dn }); if (!dn) { audio.tone({ freq: 1318, dur: .9, gain: .05, send: .8 }); haptic(12); } } } else p.fade -= dt / 1.8;
    const lo = dn ? Math.max(0, p.i - 60) : p.i, hi = dn ? p.i : p.e; let prev = null; for (let i = lo; i <= hi; i++) { const s = scr(p.a[i]); if (s && prev) { const back = Math.abs(i - p.i), al = (p.done ? .5 * p.fade : .28 + .72 * Math.exp(-back / 11)) * Math.min(s[2], prev[2]); if (al > .01) for (const [lw, k] of [[11, .13], [4.2, .4], [1.6, 1]]) { fg.strokeStyle = `rgba(255,${218 - lw * 4 | 0},${170 - lw * 6 | 0},${al * k})`; fg.lineWidth = lw; fg.beginPath(); fg.moveTo(prev[0], prev[1]); fg.lineTo(s[0], s[1]); fg.stroke(); } } prev = s; }
    const hd = !p.done && scr(p.a[p.i]); if (hd) { const g = fg.createRadialGradient(hd[0], hd[1], 0, hd[0], hd[1], 26); g.addColorStop(0, `rgba(255,250,232,${hd[2]})`); g.addColorStop(.2, `rgba(255,220,160,${.6 * hd[2]})`); g.addColorStop(1, 'rgba(255,170,80,0)'); fg.fillStyle = g; fg.beginPath(); fg.arc(hd[0], hd[1], 26, 0, 7); fg.fill(); } if (p.fade <= 0) pulse = null; }
  rip = rip.filter((r) => (r.t += dt / .9) < 1); for (const r of rip) { const q = r.dn ? 1 - r.t : r.t, a = 1 - r.t; fg.strokeStyle = `rgba(255,226,178,${a * .9})`; fg.lineWidth = 2.4 * a + .4; fg.beginPath(); fg.arc(r.x, r.y, 6 + 62 * (1 - (1 - q) ** 3), 0, 7); fg.stroke(); const g = fg.createRadialGradient(r.x, r.y, 0, r.x, r.y, 48); g.addColorStop(0, `rgba(255,238,205,${r.dn ? 0 : a * .8})`); g.addColorStop(1, 'rgba(255,190,110,0)'); fg.fillStyle = g; fg.beginPath(); fg.arc(r.x, r.y, 48, 0, 7); fg.fill(); }
  fg.globalCompositeOperation = 'source-over';
}

/* ---------- 질량 ---------- */
const MASS = [['태양 10배 무게', 10, '서울에서 수원까지의 거리와 비슷해요.'], ['궁수자리 A*', 4.3e6, '지름이 태양의 약 18배예요.'], ['M87 중심', 6.5e9, '해왕성 궤도보다 훨씬 커요.']]; let mi = 1;
const dur = (s) => (s < 1 ? `${(s * 1000).toFixed(1)}밀리초` : s < 5400 ? `${Math.round(s / 60)}분` : `${Math.round(s / 86400)}일`), big = (k) => (k < 1e4 ? `${Math.round(k)}km` : k < 1e8 ? `${Math.round(k / 1e4).toLocaleString('ko-KR')}만 km` : `${Math.round(k / 1e8).toLocaleString('ko-KR')}억 km`);
const info = (i) => { const rs = RS_SUN * MASS[i][1]; return { rs, isco: 2 * Math.PI * Math.sqrt(54) * rs / C }; };
function paintMass() { const { rs, isco } = info(mi); $('#fact').innerHTML = `지평선 반지름 <b>${big(rs)}</b>\n원반 안쪽 끝이 한 바퀴 도는 데 <b>${dur(isco)}</b>\n회전하지 않는 블랙홀로 계산했고, 색과 밝기는 눈에 맞게 낮췄어요.`; }
MASS.forEach(([n], i) => $('#mass').add(new Option(n, i))); $('#mass').value = mi; $('#mass').onchange = (e) => { mi = +e.target.value; paintMass(); const { rs } = info(mi); msg(mi === 0 ? '지름이 60km쯤이에요. 같은 모양이고 크기와 시간만 달라져요.' : mi === 1 ? '우리은하 한가운데 있어요. 지평선 반지름이 태양 반지름의 약 18배예요.' : `지평선까지 약 ${Math.round(rs / 1.495979e8)}천문단위. 해왕성 궤도 반지름의 네 배쯤이에요.`); };

/* ---------- 빛 던지기 ---------- */
// 빛은 왼쪽에서 오른쪽으로 나란히 들어온다. b는 중심에서 비켜난 높이. 되돌아가는 각도 δ마다 별을 하나씩 둔다.
const oc = $('#ov'), og = oc.getContext('2d'); let OW = 1, OH = 1, OS = 20, ocx = 0, ocy = 0, bg = null;
const ov = fitCanvas(oc, { ctx: og, onResize: (w, h) => { OW = w; OH = h; const tall = h > w; OS = tall ? w / 21.6 : Math.min(w / 34, h / 21); ocx = w * 0.5; ocy = tall ? h * (h < 700 ? 0.36 : 0.42) : h * 0.47; bg = null; } });
const LV = [['비껴 지나는 별', 32, 9, 0.75], ['직각으로 꺾기', 90, 8, 0.75], ['온 길로 되돌리기', 172, 8, 0.8], ['한 바퀴 돌려 보내기', 360, 9, 0.95], ['한 바퀴 하고 직각', 450, 7.5, 1.1]];
let mode = 'look', lv = 0, b0 = 7, fine = 0, shots = [], ray = null, stars = Array(LV.length).fill(0), tries = 0, run = 0;
const B = () => clamp(b0 + fine, -8.5, 8.5), X0 = 13.5;
const throwRay = (b) => trace([-60, b, 0], [1, 0, 0], { far: 16, eps: 0.012, max: 9000 });
export const deflect = (b) => { const t = trace([-4000, b, 0], [1, 0, 0], { far: 4000, eps: 0.02, max: 9000, keep: false }); return t.end === 'hole' ? null : total(t, [1, 0, 0]); };
const target = (i) => { const [, d, r] = LV[i], th = -d * Math.PI / 180; const a = solve(d * Math.PI / 180), t = throwRay(a); let best = null, tot = 0; for (let k = 1; k < t.pts.length; k++) { const [x, y] = t.pts[k], R = Math.hypot(x, y), [px, py] = t.pts[k - 1]; if (Math.hypot(px, py) < r && R >= r) best = [x, y]; } return best || [Math.cos(th) * r, Math.sin(th) * r]; };
function solve(d) { let lo = BC + 1e-7, hi = 60; for (let i = 0; i < 46; i++) { const m = Math.sqrt((lo - BC) * (hi - BC)) + BC; (deflect(m) > d ? lo = m : hi = m); } return hi; }
const TG = []; let sol = [];
function fire() {
  if (mode !== 'aim' || ray && !ray.done) return; const b = B(), t = throwRay(b); let s = t.pts.findIndex((p) => p[0] > -X0); if (s < 0) s = 0; const pts = t.pts.slice(s), g = TG[lv], near = LV[lv][3]; let hit = -1;
  for (let i = 1; i < pts.length; i++) { const [ax, ay] = pts[i - 1], [bx, by] = pts[i], l = clamp(((g[0] - ax) * (bx - ax) + (g[1] - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2 + 1e-9)); if (Math.hypot(lerp(ax, bx, l) - g[0], lerp(ay, by, l) - g[1]) < near) { hit = i; break; } }
  let turn = 0; const ang = pts.map((p, i) => { if (i) { const q0 = pts[i - 1]; turn += Math.acos(clamp((p[0] * q0[0] + p[1] * q0[1]) / (Math.hypot(...p) * Math.hypot(...q0)), -1, 1)); } return turn; });
  tries++; run++; ray = { b, pts: hit > 0 ? pts.slice(0, hit + 1) : pts, i: 0, end: t.end, hit: hit > 0, turn: t.turn, ang, d: t.end === 'hole' ? null : Math.round(total(t, [1, 0, 0]) * 57.2958), done: false }; audio.tone({ freq: 520, slideTo: 760, dur: 0.18, gain: 0.07 }); audio.noise({ dur: .16, gain: .12, freq: 2400, slideTo: 900, q: 1 }); whipOn(); haptic(6);
}
function land() {
  const r = ray, tip = r.pts[r.pts.length - 1]; r.done = true; whipOff(); shots.push(r); if (r.hit) spark(TG[lv][0], TG[lv][1], 46); else if (r.end === 'hole') { orbs.push({ r: 1, t: 0, in: true }); spark(tip[0] * 1.3, tip[1] * 1.3, 22, true); audio.tone({ freq: 62, slideTo: 30, dur: 1.6, gain: .4, send: .7 }); audio.noise({ dur: .9, gain: .18, band: 'lowpass', freq: 900, slideTo: 70, send: .5 }); haptic([20, 30, 60]); } if (shots.length > 7) shots.shift();
  if (r.hit) { const nw = !stars[lv]; stars[lv] = 1; haptic(24); [0, 4, 7, 12, 16].forEach((n, i) => audio.tone({ freq: 440 * 2 ** (n / 12), at: audio.now + i * 0.07, dur: 0.7, gain: 0.06, send: 0.5 })); const all = stars.every(Boolean); msg(all ? `별 다섯 개를 ${run}번 만에 모두 맞혔어요.` : `${tries}번 만에 맞혔어요. 다음 별로 넘어가 보세요.`); if (nw) save(all ? run : 0); $('#b-skip').classList.toggle('k-btn--go', !all); }
  else if (r.end === 'hole') { audio.tone({ freq: 90, slideTo: 28, dur: 0.9, gain: 0.16 }); msg('지평선 안으로 들어갔어요. 조금 더 멀리 비켜서 던져 보세요.'); } else msg(`${r.d}도 꺾여 지나갔어요. ${r.d < LV[lv][1] ? '더 가까이' : '조금 멀리'} 던지면 별 쪽으로 가요.`);
  paintAim();
}
let zoom = 1, orbs = [], sp = []; const spark = (x, y, n, sink) => { if (reduced()) n = 6; for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, v = .8 + Math.random() ** 2 * 6.5; sp.push({ x: x + Math.cos(a) * .2, y: y + Math.sin(a) * .2, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, l: .5 + Math.random() * .9, sink }); } };
function setLv(i) { lv = (i + LV.length) % LV.length; tries = 0; shots = []; ray = null; fine = 0; $('#fine').value = 0; if (!TG[lv]) TG[lv] = target(lv); $('#b-skip').classList.remove('k-btn--go'); msg(['빛이 휘어서 별에 닿게 높이를 맞춰 던져 보세요.', '블랙홀 가까이 갈수록 더 크게 꺾여요.', '반지름의 1.5배 부근에서는 빛도 거의 원을 그리며 돌아요.', '곱게 조절로 높이를 아주 조금씩 바꿔 보세요.', '마지막 별이에요. 머리카락 하나 차이로 갈려요.'][lv]); paintAim(); }
const paintAim = () => { const b = Math.abs(B()); $('#aimfact').innerHTML = `${lv + 1}/${LV.length} <b>${LV[lv][0]}</b>\n비켜난 높이 ${b.toFixed(4)} · 붙잡히는 경계 ${BC.toFixed(4)}\n길이는 지평선 반지름을 1로 잰 값이에요. ${stars.filter(Boolean).length}개 맞힘`; };
function setMode(m) { mode = m; dive = null; cam.wide = 1; cam.off = 0; pulse = null; rip = []; whipOff(); $('#fx').hidden = m === 'aim'; zoom = 1; orbs = []; sp = []; const a = m === 'aim'; $('#look').hidden = $('#gl').hidden = a; $('#ov').hidden = $('#aim').hidden = $('#b-fire').hidden = !a; $('#path').hidden = true; picked = null; $('#b-mode').textContent = a ? '블랙홀 바라보기' : '빛 던지기'; if (a) { stars.fill(0); run = 0; setLv(0); oc.focus({ preventScroll: true }); } else msg(hello()); }
const hello = () => (found.size ? `아무 데나 눌러 그 빛이 온 길을 보세요. 찾은 것 ${found.size}/7` : '아무 데나 눌러 그 빛이 온 길을 보세요. 까만 가운데를 누르면 곁까지 다가가요.');
function drawAim(dt) {
  if (!bg) { bg = document.createElement('canvas'); bg.width = oc.width; bg.height = oc.height; const g = bg.getContext('2d'), d = ov.dpr, r = rng(9); g.scale(d, d); g.fillStyle = '#100c09'; g.fillRect(0, 0, OW, OH); const w = g.createRadialGradient(ocx, ocy, OS, ocx, ocy, OS * 13); w.addColorStop(0, 'rgba(196,112,42,.36)'); w.addColorStop(0.35, 'rgba(120,64,26,.2)'); w.addColorStop(1, 'rgba(60,32,16,0)'); g.fillStyle = w; g.fillRect(0, 0, OW, OH);
    for (let i = 0; i < 5200; i++) { const R = 3 + 9.5 * r() ** 1.4, a = r() * 6.283, l = 0.05 + r() * 0.22; g.strokeStyle = `rgba(${230 - R * 6 | 0},${165 - R * 9 | 0},${95 - R * 5 | 0},${(0.05 + r() * 0.12) * (1 - (R - 3) / 10)})`; g.lineWidth = 0.6 + r(); g.beginPath(); g.arc(ocx, ocy, R * OS, a, a + l); g.stroke(); }
    g.font = '13px "Gothic A1",sans-serif'; g.textAlign = 'center'; g.setLineDash([3, 5]); for (const [R, n] of [[1.5, '빛이 도는 자리 1.5'], [3, '원반 안쪽 끝 3']]) { g.strokeStyle = 'rgba(246,222,184,.55)'; g.beginPath(); g.arc(ocx, ocy, R * OS, 0, 7); g.stroke(); g.lineWidth = 4; g.strokeStyle = '#1c130c'; g.setLineDash([]); g.strokeText(n, ocx, ocy + R * OS + 15); g.fillStyle = '#e8d3b2'; g.fillText(n, ocx, ocy + R * OS + 15); g.lineWidth = 1; g.setLineDash([3, 5]); } g.setLineDash([]); }
  const g = og, X = (x) => ocx + x * OS, Y = (y) => ocy - y * OS; { const R = ray && !ray.done ? Math.hypot(...ray.pts[ray.i]) : 99, near = R < 4.6 && ray.ang[ray.i] > 1.1; zoom = damp(zoom, near && !reduced() ? 1.85 : 1, near ? 4.5 : 7, dt); if (R < 90) whipSet(R); } g.save(); if (zoom > 1.002) { g.translate(ocx, ocy); g.scale(zoom, zoom); g.translate(-ocx, -ocy); } g.drawImage(bg, 0, 0, OW, OH); g.fillStyle = '#000'; g.beginPath(); g.arc(ocx, ocy, OS, 0, 7); g.fill(); g.strokeStyle = '#f6e9d6'; g.lineWidth = 1.2; g.stroke();
  const line = (pts, n) => { g.beginPath(); for (let i = 0; i < n; i++) g.lineTo(X(pts[i][0]), Y(pts[i][1])); g.stroke(); };
  shots.forEach((s, i) => { g.strokeStyle = `rgba(243,181,98,${0.12 + 0.3 * (i + 1) / shots.length})`; g.lineWidth = 1; line(s.pts, s.pts.length); });
  const [tx, ty] = TG[lv], rr = LV[lv][3] * OS, on = stars[lv]; g.fillStyle = on ? 'rgba(255,240,205,.5)' : 'rgba(255,232,186,.13)'; g.beginPath(); g.arc(X(tx), Y(ty), rr, 0, 7); g.fill(); g.strokeStyle = 'rgba(255,232,186,.75)'; g.stroke(); g.fillStyle = '#fff6df'; g.beginPath(); for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8, k = i % 4 === 0 ? rr * 0.95 : i % 2 ? rr * 0.17 : rr * 0.34; g.lineTo(X(tx) + Math.cos(a) * k, Y(ty) + Math.sin(a) * k); } g.fill();
  const b = B(), lx = Math.max(16, X(-X0)); g.strokeStyle = 'rgba(255,226,172,.5)'; g.setLineDash([2, 6]); g.beginPath(); g.moveTo(lx, Y(b)); g.lineTo(X(-6), Y(b)); g.stroke(); g.setLineDash([]); g.fillStyle = '#f3b562'; g.beginPath(); g.moveTo(lx + 24, Y(b)); g.lineTo(lx - 6, Y(b) - 13); g.lineTo(lx, Y(b)); g.lineTo(lx - 6, Y(b) + 13); g.fill(); g.strokeStyle = 'rgba(243,181,98,.45)'; g.beginPath(); g.moveTo(lx - 6, Y(8.5)); g.lineTo(lx - 6, Y(-8.5)); g.stroke();
  if (ray && !ray.done) { let left = dt * 13; while (left > 0 && ray.i < ray.pts.length - 1) { const [ax, ay] = ray.pts[ray.i], [bx, by] = ray.pts[ray.i + 1], R = Math.hypot(ax, ay), d = Math.hypot(ax - bx, ay - by) / Math.max(0.12, 1 - 1 / Math.max(R, 1.01)); left -= d; ray.i++; const s = Math.floor(ray.ang[ray.i] / (Math.PI / 2)); if (s !== ray.s) { ray.s = s; if (s > 1) { audio.tone({ freq: 330 * 2 ** ([0, 2, 4, 7, 9, 12, 14, 16, 19][Math.min(s - 2, 8)] / 12), type: 'triangle', dur: 0.7, gain: 0.12, send: 0.6 }); orbs.push({ r: Math.max(1.5, Math.hypot(bx, by)), t: 0 }); haptic(8); } } } }
  if (ray) { g.lineCap = 'round'; g.globalCompositeOperation = 'lighter'; for (const [w, a] of [[17, 0.07], [9, 0.14], [3.6, 0.45], [1.7, 1]]) { g.strokeStyle = `rgba(255,222,164,${a})`; g.lineWidth = w; line(ray.pts, ray.i + 1); } g.globalCompositeOperation = 'source-over'; const h = ray.pts[ray.i]; if (!ray.done) { const hg = g.createRadialGradient(X(h[0]), Y(h[1]), 0, X(h[0]), Y(h[1]), 22); hg.addColorStop(0, 'rgba(255,252,240,1)'); hg.addColorStop(.22, 'rgba(255,226,170,.7)'); hg.addColorStop(1, 'rgba(255,170,80,0)'); g.fillStyle = hg; g.beginPath(); g.arc(X(h[0]), Y(h[1]), 22, 0, 7); g.fill(); if (ray.i >= ray.pts.length - 1) land(); } }
  g.globalCompositeOperation = 'lighter'; orbs = orbs.filter((q) => (q.t += dt / (q.in ? 1.1 : .8)) < 1); for (const q of orbs) { const a = (1 - q.t) ** 1.5, r = q.in ? 1 + 3.2 * (1 - (1 - q.t) ** 3) : q.r + q.t * .5; g.strokeStyle = `rgba(255,214,150,${a * .85})`; g.lineWidth = 1 + 5 * a; g.beginPath(); g.arc(ocx, ocy, r * OS, 0, 7); g.stroke(); }
  sp = sp.filter((q) => (q.t += dt) < q.l); for (const q of sp) { const R = Math.hypot(q.x, q.y) || 1, k = (q.sink ? 46 : 13) / (R * R + .4); q.vx -= q.x / R * k * dt; q.vy -= q.y / R * k * dt; const ox = q.x, oy = q.y; q.x += q.vx * dt; q.y += q.vy * dt; const a = 1 - q.t / q.l; g.strokeStyle = `rgba(255,${190 + 50 * a | 0},${120 + 90 * a | 0},${a})`; g.lineWidth = .8 + 2.2 * a; g.beginPath(); g.moveTo(X(ox - q.vx * .03), Y(oy - q.vy * .03)); g.lineTo(X(q.x), Y(q.y)); g.stroke(); } g.globalCompositeOperation = 'source-over'; g.restore();
}

/* ---------- 입력 ---------- */
const ptr = new Map(); let moved = 0, pin = 0, stir = 0;
cv.addEventListener('pointerdown', (e) => { audio.ensure(); hum(); try { cv.setPointerCapture(e.pointerId); } catch { /* 끝난 포인터 */ } if (dive) { cam.ty = cam.yaw; cam.tp = clamp(cam.pitch, -1.45, 1.45); cam.td = clamp(Math.max(cam.dist, dive.t > 0 ? 16 : dive.d), 9, 42); dive = null; } if (!ptr.size) moved = 0; ptr.set(e.pointerId, pointIn(cv, e)); pin = 0; });
cv.addEventListener('pointermove', (e) => { const o = ptr.get(e.pointerId); if (!o) return; const p = pointIn(cv, e); ptr.set(e.pointerId, p); if (ptr.size === 2) { const [a, b] = [...ptr.values()], d = Math.hypot(a.x - b.x, a.y - b.y); if (pin) cam.td = clamp(cam.td * pin / d, 9, 42); pin = d; moved = 99; return; } const dx = p.x - o.x, dy = p.y - o.y; moved += Math.abs(dx) + Math.abs(dy); if (moved > 7) { cam.ty += dx * 0.0055; cam.tp = clamp(cam.tp + dy * 0.0045, -1.45, 1.45); idle = 0; stir = Math.min(1, stir + Math.hypot(dx, dy) * .01); $('#path').hidden = true; picked = null; } });
for (const n of ['pointerup', 'pointercancel']) cv.addEventListener(n, (e) => { const p = ptr.get(e.pointerId); ptr.delete(e.pointerId); if (n === 'pointerup' && p && moved <= 7 && !ptr.size) read(p.x, p.y); });
cv.addEventListener('wheel', (e) => { e.preventDefault(); cam.td = clamp(cam.td * Math.exp(e.deltaY * 0.0012), 9, 42); }, { passive: false });
cv.addEventListener('keydown', (e) => { const m = { ArrowLeft: [-0.08, 0], ArrowRight: [0.08, 0], ArrowUp: [0, 0.05], ArrowDown: [0, -0.05] }[e.key]; if (m) { e.preventDefault(); idle = 0; cam.ty += m[0]; cam.tp = clamp(cam.tp + m[1], -1.45, 1.45); } else if (e.key === '+' || e.key === '=') cam.td = clamp(cam.td * 0.9, 9, 42); else if (e.key === '-') cam.td = clamp(cam.td * 1.1, 9, 42); else if (e.key === 'Enter') { audio.ensure(); read(W / 2, H / 2); } });
let od = null; const setB = (y) => { b0 = clamp((ocy - y) / OS, -8.5, 8.5); fine = 0; $('#fine').value = 0; paintAim(); };
oc.addEventListener('pointerdown', (e) => { audio.ensure(); try { oc.setPointerCapture(e.pointerId); } catch { /* 끝난 포인터 */ } const p = pointIn(oc, e); od = { y: p.y, b: b0 }; }); oc.addEventListener('pointermove', (e) => { if (!od) return; const p = pointIn(oc, e); b0 = clamp(od.b - (p.y - od.y) / OS, -8.5, 8.5); paintAim(); }); for (const n of ['pointerup', 'pointercancel']) oc.addEventListener(n, () => { od = null; });
addEventListener('keydown', (e) => { if (mode !== 'aim' || e.target.id === 'fine') return; const s = e.shiftKey ? 0.001 : 0.05; if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); b0 = clamp(b0 + (e.key === 'ArrowUp' ? s : -s), -8.5, 8.5); paintAim(); } else if (e.key === ' ' && e.target.tagName !== 'BUTTON') { e.preventDefault(); audio.ensure(); fire(); } });
$('#fine').oninput = (e) => { const v = +e.target.value; fine = Math.sign(v) * (Math.abs(v) / 300) ** 2 * 0.09; paintAim(); };
$('#b-fire').onclick = () => { audio.ensure(); fire(); }; $('#b-skip').onclick = () => setLv(lv + 1); $('#b-prev').onclick = () => setLv(lv - 1); $('#b-mode').onclick = () => { audio.ensure(); setMode(mode === 'look' ? 'aim' : 'look'); };
$('#b-disk').onclick = (e) => { audio.ensure(); disk = !disk; e.currentTarget.setAttribute('aria-pressed', disk); $('#path').hidden = true; picked = null; msg(disk ? hello() : '원반을 껐어요. 돌리다 보면 뒤쪽 은하가 고리로 퍼지는 자리가 있어요.'); };
$('#b-dop').onclick = (e) => { dop = !dop; e.currentTarget.setAttribute('aria-pressed', dop); msg(dop ? '우리 쪽으로 도는 원반이 더 밝고 푸르게 보여요.' : '다가오는 쪽과 멀어지는 쪽의 차이를 뺀 모습이에요.'); };
audio.bindMute($('#b-mute')); let hm = null;
function hum() { const c = audio.ctx; if (!c || hm) return; hm = c.createGain(); hm.gain.value = 0; hm.gain.setTargetAtTime(0.05, c.currentTime, 1.5); const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 260; hm.f = f; hm.o = [[41.2, 'sawtooth', 1], [41.5, 'sawtooth', 1], [61.9, 'triangle', 1], [82.7, 'triangle', .8], [123.9, 'triangle', .5], [165.2, 'sine', .4], [247.6, 'sine', .16]].map(([k, t, a]) => { const o = c.createOscillator(), g = c.createGain(); o.type = t; o.frequency.value = k; g.gain.value = a; o.connect(g).connect(f); o.start(); return [o, k]; }); f.connect(hm).connect(audio.master); }
function msg(t) { $('#msg').textContent = t; }
function save(shotsAll = 0) { const f = found.size, s = stars.filter(Boolean).length; let p = {}; try { p = JSON.parse(localStorage.getItem('wonderlab:v1'))?.['black-hole']?.best || {}; } catch { /* 없음 */ } const n = { found: Math.max(f, p.found || 0), stars: Math.max(s, p.stars || 0) }; const sh = shotsAll ? Math.min(shotsAll, p.shots || 1e9) : p.shots; if (sh) n.shots = sh; window.WonderLab?.record(n, () => true); }

/* ---------- 그리기 ---------- */
let ms = 0, slow = 0, align = 9;
function render(_, dt) {
  if (mode === 'aim') { drawAim(dt); return; } if (!gl || !P) return; const calm = reduced(); idle += dt; if (!calm) { tm += dt * 4; if (idle > 3 && !picked && disk && !dive) cam.ty += dt * spin; }
  const ds = dive ? stepDive(dt) : 0; if (!dive) { cam.wide = damp(cam.wide, 1, 4, dt); cam.off = Math.abs(cam.off) < .001 ? 0 : damp(cam.off, 0, 4, dt); } stir = damp(stir, 0, 2.2, dt); for (const h of HOT) if (h.s && !h.keep) { h.s = damp(h.s, 0, .16, dt); if (h.s < .02) h.s = 0; }
  if (hm) { const q = audio.ctx.currentTime, n = clamp((26 - cam.dist) / 22), k = Math.max(stir * .7, n); hm.gain.setTargetAtTime(.055 + .13 * k, q, .15); hm.f.frequency.setTargetAtTime(260 + 700 * k, q, .15); for (const [o, f] of hm.o) o.frequency.setTargetAtTime(f * (1 - .2 * n + .08 * stir), q, .2); }
  cam.yaw = damp(cam.yaw, cam.ty, dive ? 14 : 9, dt); cam.pitch = damp(cam.pitch, cam.tp, 9, dt); cam.dist = damp(cam.dist, cam.td, 7, dt); dk = damp(dk, disk ? 1 : 0, 6, dt); if (dk < 0.01) dk = disk ? 0.011 : 0;
  const c = camera(), sz = [T.s.w, T.s.h]; align = Math.acos(clamp(dot(c.f, GD), -1, 1)) * 57.2958; if (!disk && align < 1.6) find('einstein');
  gl.draw(P.a, { uRes: sz, uPos: c.pos, uCam: [...c.r, ...c.u, ...c.f], uF: c.F, uT: tm, uDisk: dk, uDop: +dop, uGal: 1 - dk * 0.75, uGd: GD, uH0: hotU(HOT[0]), uH1: hotU(HOT[1]), uH2: hotU(HOT[2]) }, T.s);
  gl.draw(P.b, { uTex: T.s, uD: [1.3 / T.a.w, 0], uTh: 0.7 }, T.b); gl.draw(P.b, { uTex: T.b, uD: [0, 1.3 / T.a.h], uTh: 0 }, T.a); gl.draw(P.b, { uTex: T.a, uD: [1.2 / T.c.w, 0], uTh: 0 }, T.d); gl.draw(P.b, { uTex: T.d, uD: [0, 1.2 / T.c.h], uTh: 0 }, T.c); gl.draw(P.f, { uTex: T.s, uB: T.a, uB2: T.c, uT: calm ? 0 : tm, uDim: 1 - .42 * ds }); drawFx(dt);
  ms = lerp(ms, dt * 1000, 0.05); if (ms > 24) { slow += dt; if (slow > 1.2 && q > 0.5) { q *= 0.82; mk(); slow = 0; } } else slow = 0;
}
paintMass(); msg(hello()); loop({ render }).start();
window.__lab = { get dive() { return dive?.t ?? null; }, get pulse() { return pulse && { i: pulse.i, done: pulse.done }; }, trace, deflect, BC, info, cam, GD, read, rayAt, solve, setLv, get state() { return { mode, lv, b: B(), tries, run, stars: [...stars], found: [...found], ms, q, ray: ray && { done: ray.done, hit: ray.hit, d: ray.d, end: ray.end }, align, disk }; }, aim(b) { b0 = b; fine = 0; paintAim(); }, get OS() { return OS; }, get oc() { return [ocx, ocy]; } };
