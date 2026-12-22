// 하늘을 그리는 WebGL 부분: 하늘빛·은하수, 별, 서울 능선과 건물, 장노출 누적
import { shader, rng } from '../lib/kit.js';
import { RAD, eqVec } from './astro.js';
import { CONS, LONE } from './data.js';

const TOP = 18, SPAN = 40; // 능선 그림이 덮는 고도 범위: +18° ~ -22°

/* ---------- 서울 능선 ----------
 * 서울시청 자리 옥상에서 본 산과 건물의 방위·높이(어림 계산). 나머지 건물은 꾸밈이다. */
const PEAKS = [ // 방위, 고도, 폭
  [0, 4.6, 7], [352, 5.6, 6], [319, 6.2, 9], [152, 6.4, 13], [186, 2.7, 12], [12, 2.9, 8], [28, 2.4, 10], [95, 1.5, 14], [118, 1.4, 12], [240, 1.3, 20], [285, 2.2, 12], [336, 3.2, 8]
];
export function skylineAlt(az) { // 도
  let h = .8;
  for (const [a, t, w] of PEAKS) { const d = ((az - a + 540) % 360) - 180; h = Math.max(h, t * Math.exp(-((d / w) ** 2)) + .3 * Math.sin(az * .9) * Math.exp(-((d / w / 2) ** 2)) * .4); }
  return h;
}
function paintCity(width) {
  const H = Math.round(width / 360 * SPAN * .72), cv = document.createElement('canvas');
  cv.width = width; cv.height = H;
  const c = cv.getContext('2d'), X = width / 360, Y = H / SPAN, r = rng(37), y = (alt) => (TOP - alt) * Y;
  c.fillStyle = '#000'; c.fillRect(0, 0, width, H);
  c.globalCompositeOperation = 'lighter';
  // 산 (빨강 채널)
  c.fillStyle = '#f00'; c.beginPath(); c.moveTo(0, H);
  for (let x = 0; x <= width; x += 2) {
    const a = x / X, n = Math.sin(a * 2.1) * .13 + Math.sin(a * 5.3 + 1) * .08 + Math.sin(a * 13 + 2) * .035;
    c.lineTo(x, y(skylineAlt(a) + n * Math.min(1, skylineAlt(a) / 3)));
  }
  c.lineTo(width, H); c.fill();
  const win = (x, yy, w, h, thr) => { c.fillStyle = `rgb(0,0,${Math.round(60 + thr * 195)})`; c.fillRect(x, yy, w, h); };
  // 건물 (초록 채널: 먼 것 120, 가까운 것 255)
  function row(g, lo, hi, wLo, wHi, wx, wy, density) {
    for (let a = 0; a < 360;) {
      const w = wLo + r() * (wHi - wLo), gap = r() < .3 ? r() * 1.2 : 0;
      let h = lo + (r() ** 2.2) * (hi - lo);
      const south = Math.abs(((a - 152 + 540) % 360) - 180); if (south < 14) h *= .45; // 남산 앞은 비워 둔다
      const x0 = a * X, x1 = Math.min(width, (a + w) * X);
      c.globalCompositeOperation = 'source-over';
      c.fillStyle = `rgb(0,${g},0)`; c.fillRect(x0, y(h), x1 - x0, H);
      if (r() < .3) c.fillRect(x0 + (x1 - x0) * .3, y(h + .45), (x1 - x0) * .3, 40);
      if (r() < .14) c.fillRect(x0 + (x1 - x0) * .5, y(h + 1.3), 2, 60);
      c.globalCompositeOperation = 'lighter';
      const lit = density * (.25 + r()), strip = r() < .25;
      for (let yy = y(h) + 5; yy < y(-9); yy += wy * 2.1) for (let xx = x0 + 4; xx < x1 - wx - 2; xx += wx * (strip ? 1.15 : 1.9)) if (r() < lit) win(xx, yy, wx, wy, r() ** .7);
      a += w + gap;
    }
  }
  row(120, .6, 3.4, 1, 3.4, Math.max(2, X * .11), Math.max(2, Y * .16), .42);
  // 랜드마크
  const S = (a, alt) => [a * X, y(alt)];
  c.globalCompositeOperation = 'source-over'; c.fillStyle = 'rgb(0,150,0)';
  const poly = (pts) => { c.beginPath(); pts.forEach(([a, h], i) => c[i ? 'lineTo' : 'moveTo'](...S(a, h))); c.fill(); };
  poly([[151.55, 5], [151.75, 9.2], [151.35, 9.5], [151.3, 10.3], [151.6, 10.7], [151.85, 11.1], [151.95, 13.2], [152.05, 13.2], [152.15, 11.1], [152.4, 10.7], [152.7, 10.3], [152.65, 9.5], [152.25, 9.2], [152.45, 5]]); // 남산 서울타워
  poly([[118.15, 0], [118.3, 1.8], [118.52, 2.45], [118.6, 2.45], [118.85, 1.8], [119, 0]]); // 롯데월드타워
  poly([[212.3, 0], [212.4, 2.2], [212.95, 2.2], [213.1, 0]]); // 63빌딩
  c.globalCompositeOperation = 'lighter';
  for (let h = 5.6; h < 9; h += .28) win(S(151.88, 0)[0], y(h), Math.max(2, X * .24), Math.max(2, Y * .13), .05);
  for (let a = 151.38; a < 152.6; a += .16) { win(a * X, y(9.95), Math.max(2, X * .1), Math.max(2, Y * .16), .1); win(a * X, y(10.3), Math.max(2, X * .08), 2, .1); }
  win(S(151.96, 0)[0], y(13.1), 3, 3, .01);
  for (let h = .3; h < 2.3; h += .2) win(S(118.5, 0)[0], y(h), Math.max(2, X * .12), 2, .1);
  row(255, -4.5, 3.2, 3, 9, Math.max(3, X * .2), Math.max(3, Y * .28), .3);
  // 우리 옥상: 난간과 물탱크, 안테나
  c.globalCompositeOperation = 'source-over'; c.fillStyle = 'rgb(0,255,0)';
  c.fillRect(0, y(-9.5), width, H);
  for (const a of [70, 262]) { c.fillRect(a * X, y(3.8), 9 * X, H); c.fillRect((a + .4) * X, y(4.5), 8.2 * X, Y); for (const d of [.6, 4.4, 8]) c.fillRect((a + d) * X, y(4), .4 * X, H); }
  for (const a of [40, 205, 305]) { c.fillRect(a * X, y(6.5), 2, H); for (let k = 0; k < 4; k++) c.fillRect((a - .9 + k * .12) * X, y(6.2 - k * .7), (1.8 - k * .24) * X, 2); }
  return cv;
}

const COMMON = `uniform vec2 uHalf;uniform float uK;uniform vec3 uR,uU,uF;uniform float uDark;uniform vec3 uSun;const float RAD=.01745329;
vec3 look(vec2 uv){vec2 q=(uv*2.-1.)*uHalf/(2.*uK);float r=dot(q,q);return (uR*q.x*2.+uU*q.y*2.+uF*(1.-r))/(1.+r);}
float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float vn(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*vn(p);p=p*2.03+7.1;a*=.5;}return s;}
`;
const SKY = COMMON + `uniform mat3 uGal;
void main(){vec3 d=look(uv);float alt=max(d.z,0.);float city=1.-uDark,sa=uSun.z/RAD;
 // 도시 불빛이 비친 하늘
 vec3 night=mix(vec3(.0045,.006,.013),vec3(.007,.010,.022),alt)+vec3(.012,.017,.02)*exp(-alt*7.)*.7;
 vec3 glow=mix(vec3(.42,.235,.12),vec3(.19,.135,.13),clamp(alt*2.2,0.,1.))*(.10+.9*exp(-alt*3.4));
 float hz=fbm(vec3(d.xy*2.4,d.z*3.))*.5+.75;
 vec3 c=night+glow*hz*pow(city,1.5)*.62;
 // 은하수
 vec3 g=uGal*d;float b=asin(clamp(g.z,-1.,1.))/RAD,l=atan(g.y,g.x)/RAD;
 float bulge=exp(-l*l/1500.);float w=8.+7.*bulge;
 float n=fbm(g*6.),n2=fbm(g*17.+3.);
 float band=exp(-b*b/(w*w))*(.25+1.05*bulge+.24*exp(-pow(abs(l-78.)/22.,2.)))*(.45+n*1.1);
 float rift=smoothstep(.0,1.,exp(-pow((b-1.5+(n-.5)*13.)/(2.6+2.2*bulge),2.))*smoothstep(130.,60.,abs(l-12.))*(.55+n2));
 float mw=band*(1.-.82*rift)*(.72+.6*n2);
 float seen=pow(uDark,3.)*smoothstep(-10.,-17.,sa)*smoothstep(0.,.35,alt);
 c+=mix(vec3(.62,.70,.95),vec3(1.,.83,.64),bulge*.85)*mw*seen*(.27+.10*vn(g*90.));
 // 낮과 노을
 float day=smoothstep(-9.,8.,sa),dusk=smoothstep(-16.,-2.,sa)*(1.-smoothstep(3.,16.,sa));
 vec2 sh=normalize(uSun.xy+1e-5);float tow=dot(normalize(d.xy+1e-5),sh)*.5+.5;
 vec3 blue=mix(vec3(.50,.66,.82),vec3(.10,.26,.56),pow(alt,.55));
 c=mix(c,blue*(.25+.75*smoothstep(-6.,12.,sa)),day);
 c+=dusk*(vec3(1.,.38,.12)*exp(-alt*7.5)*pow(tow,2.5)*.85+vec3(.42,.16,.32)*exp(-alt*3.)*(.25+.6*tow)*.45+vec3(.05,.09,.2)*.6);
 c+=vec3(1.,.9,.7)*(exp(-max(0.,1.-dot(d,uSun))*9000.)*3.+exp(-max(0.,1.-dot(d,uSun))*30.)*.35)*smoothstep(-2.,1.,sa);
 c=1.-exp(-c*1.9);c=pow(c,vec3(1./1.35));
 c+=(h31(vec3(gl_FragCoord.xy,1.))-.5)/160.;
 o=vec4(c,1);}`;
const CITY = COMMON + `uniform sampler2D uTex;uniform float uLod,uTime;
void main(){vec3 d=look(uv);float alt=asin(clamp(d.z,-1.,1.))/RAD;if(alt>18.){discard;}
 float az=atan(d.x,d.y)/6.2831853;vec2 t=vec2(az,clamp((18.-alt)/40.,0.,1.));
 vec4 s=textureLod(uTex,t,uLod);float city=1.-uDark,sa=uSun.z/RAD,day=smoothstep(-9.,6.,sa);
 float mt=smoothstep(.35,.65,s.r),far=smoothstep(.2,.42,s.g),near=smoothstep(.72,.95,s.g);
 float a=max(mt,max(far,near));if(alt<-21.)a=1.;if(a<.004)discard;
 vec3 haze=vec3(.30,.18,.11)*pow(city,1.4);
 vec3 c=mix(vec3(.007,.011,.02),haze,.34*mt)+vec3(.05,.07,.09)*day;
 vec3 fc=mix(vec3(.006,.008,.015),haze,.20*(1.-smoothstep(-8.,4.,alt))+.06);
 c=mix(c,fc+vec3(.10,.12,.14)*day,far);c=mix(c,vec3(.004,.0055,.011)+haze*.05+vec3(.035,.04,.05)*day,near);
 if(alt<-9.5)c*=.55;
 float thr=(s.b-.235)/.765;float on=smoothstep(0.,.05,city)*smoothstep(.10,.24,s.b)*smoothstep(thr-.02,thr+.05,city*1.06-.03);
 float h=h31(floor(vec3(t.x*2900.,t.y*140.,2.)));vec3 wc=h<.62?vec3(1.,.72,.38):h<.86?vec3(1.,.90,.72):vec3(.70,.86,1.);
 if(abs(az*360.-152.)<.75&&alt>5.3)wc=vec3(.35,.85,.78);
 c+=wc*on*(.55+.6*fract(h*7.))*mix(1.,.55,near)*(1.-.75*day);
 float blm=textureLod(uTex,t,uLod+4.2).b;c+=vec3(1.,.62,.3)*blm*city*city*.30*(1.-day);
 // 항공 장애등
 vec2 r=vec2((az*360.-152.)*.8,alt-13.15);c+=vec3(1.,.12,.06)*exp(-dot(r,r)*30.)*(.5+.5*sin(uTime*2.2))*2.*(.4+city);
 c=1.-exp(-c*1.9);c=pow(c,vec3(1./1.35));
 o=vec4(c*a,a);}`;
const VS = `#version 300 es
precision highp float;layout(location=0) in vec4 aP;layout(location=1) in vec4 aC;
uniform mat3 uM;uniform vec2 uHalf;uniform float uK,uLim,uExt,uDpr,uTime,uTw,uTrail;uniform vec3 uR,uU,uF;out vec3 vC;out float vA;
void main(){vec3 d=uM*aP.xyz;float z=max(d.z,.012);float X=1./(z+.025*exp(-11.*z));float m=aP.w+uExt*(X-1.);
 float vis=uLim-m;vA=smoothstep(0.,1.3,vis)*clamp(.52+(6.4-aP.w)*.20,.45,1.6);
 vA*=1.-uTw*min(.5,.05*X)*(.5+.5*sin(uTime*(7.+aC.w*6.)+aC.w*90.))*step(uTrail,.5);
 float f=1.+dot(d,uF);vec2 q=vec2(dot(d,uR),dot(d,uU))/max(f,.02)*2.*uK/uHalf;
 if(d.z<-.02||f<.25||vA<.004){gl_Position=vec4(9,9,9,1);gl_PointSize=1.;return;}
 gl_Position=vec4(q,0,1);
 float big=max(0.,4.2-aP.w);gl_PointSize=uDpr*mix(3.9+pow(big,1.18)*2.7,1.9+big*.42,uTrail);vC=aC.rgb;}`;
const FS = `#version 300 es
precision highp float;in vec3 vC;in float vA;uniform float uTrail;out vec4 o;
void main(){vec2 p=gl_PointCoord*2.-1.;float r=dot(p,p);if(r>1.)discard;float core=exp(-r*26.),halo=exp(-r*4.5)*(1.-r);
 float k=mix(core*1.25+halo*.42,exp(-r*2.2)*.85,uTrail);vec3 c=mix(vC,vec3(1),core*.55*(1.-uTrail))*k*vA;o=vec4(c,1);}`;
const COPY = `uniform sampler2D uTex;void main(){o=vec4(texture(uTex,uv).rgb,1);}`;

const tint = (t = 0) => t >= 0 ? [1, 1 - .36 * t, 1 - .66 * t] : [1 + .36 * t, 1 + .18 * t, 1];
export function makeSky(canvas) {
  const s = shader(canvas); if (!s) return null;
  const g = s.gl, sky = s.program(SKY), city = s.program(CITY), copy = s.program(COPY);
  // 별 버퍼: 행성 5칸 + 좌표를 아는 별 + 분포만 맞춘 잔별
  const list = Array.from({ length: 5 }, () => ({ v: [0, 0, 1], m: 99, t: 0, s: 0 })), seen = new Set(), r = rng(1987);
  for (const st of [...CONS.flatMap((c) => c.stars), ...LONE]) { const k = st[0].toFixed(3) + st[1]; if (!seen.has(k)) { seen.add(k); list.push({ v: eqVec(st[0], st[1]), m: st[2], t: st[4] || 0, s: r() }); } }
  const pole = eqVec(192.85948 / 15, 27.12825), gc = eqVec(266.405 / 15, -28.936);
  while (list.length < 9200) {
    const dec = Math.asin(r() * 2 - 1) / RAD, v = eqVec(r() * 24, dec), b = Math.abs(Math.asin(v[0] * pole[0] + v[1] * pole[1] + v[2] * pole[2]) / RAD);
    if (r() > .3 + .7 * Math.exp(-b / 16)) continue;
    // 등급이 하나 늘 때마다 별 수가 약 3배
    const m = 6.7 + Math.log10(Math.max(1e-6, r())) / .49; if (m < 3.7) continue;
    list.push({ v, m, t: (r() - .45) * .9, s: r() });
  }
  const data = new Float32Array(list.length * 8);
  list.forEach((q, i) => data.set([...q.v, q.m, ...tint(q.t), q.s], i * 8));
  const vao = g.createVertexArray(), buf = g.createBuffer();
  g.bindVertexArray(vao); g.bindBuffer(g.ARRAY_BUFFER, buf); g.bufferData(g.ARRAY_BUFFER, data, g.DYNAMIC_DRAW);
  g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 4, g.FLOAT, false, 32, 0);
  g.enableVertexAttribArray(1); g.vertexAttribPointer(1, 4, g.FLOAT, false, 32, 16); g.bindVertexArray(null);
  const mk = (t, src) => { const q = g.createShader(t); g.shaderSource(q, src); g.compileShader(q); if (!g.getShaderParameter(q, g.COMPILE_STATUS)) throw new Error(g.getShaderInfoLog(q)); return q; };
  const sp = g.createProgram(); g.attachShader(sp, mk(g.VERTEX_SHADER, VS)); g.attachShader(sp, mk(g.FRAGMENT_SHADER, FS)); g.linkProgram(sp);
  const U = Object.fromEntries(['uM', 'uHalf', 'uK', 'uLim', 'uExt', 'uDpr', 'uTime', 'uTw', 'uTrail', 'uR', 'uU', 'uF'].map((n) => [n, g.getUniformLocation(sp, n)]));

  const width = Math.min(8192, g.getParameter(g.MAX_TEXTURE_SIZE)), tex = g.createTexture();
  g.bindTexture(g.TEXTURE_2D, tex); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, paintCity(width)); g.generateMipmap(g.TEXTURE_2D);
  g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, g.REPEAT); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE);

  // 은하 좌표 행렬(적도 → 은하)
  const gy = [pole[1] * gc[2] - pole[2] * gc[1], pole[2] * gc[0] - pole[0] * gc[2], pole[0] * gc[1] - pole[1] * gc[0]];
  let acc = null, W = 0, H = 0;
  function stars(v, M, trail) {
    g.useProgram(sp); g.bindVertexArray(vao); g.enable(g.BLEND);
    if (trail) { g.blendEquation(g.MAX); g.blendFunc(g.ONE, g.ONE); } else g.blendFunc(g.ONE, g.ONE);
    g.uniformMatrix3fv(U.uM, false, M); g.uniform2fv(U.uHalf, v.half); g.uniform1f(U.uK, v.K); g.uniform1f(U.uLim, v.lim); g.uniform1f(U.uExt, v.ext); g.uniform1f(U.uDpr, v.dpr);
    g.uniform1f(U.uTime, v.time); g.uniform1f(U.uTw, v.twinkle); g.uniform1f(U.uTrail, trail ? 1 : 0); g.uniform3fv(U.uR, v.R); g.uniform3fv(U.uU, v.U); g.uniform3fv(U.uF, v.F);
    g.drawArrays(g.POINTS, 0, list.length); g.blendEquation(g.FUNC_ADD); g.disable(g.BLEND);
  }
  return {
    list,
    resize(w, h) { W = w; H = h; if (acc) { g.deleteTexture(acc.tex); g.deleteFramebuffer(acc.fb); acc = null; } },
    setPlanets(ps) { ps.forEach((p, i) => { data.set([...p.v, p.mag, ...tint({ 화성: .8, 토성: .35, 목성: .15 }[p.name] || 0), 0], i * 8); list[i].v = p.v; list[i].m = p.mag; }); g.bindBuffer(g.ARRAY_BUFFER, buf); g.bufferSubData(g.ARRAY_BUFFER, 0, data, 0, 40); },
    clearTrail() { if (acc) { g.bindFramebuffer(g.FRAMEBUFFER, acc.fb); g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT); g.bindFramebuffer(g.FRAMEBUFFER, null); } },
    /** matrices: 이번 프레임에 별을 찍을 시각들의 행렬. 장노출이면 여럿. */
    draw(v, matrices, trail) {
      const u = { uHalf: v.half, uK: v.K, uR: v.R, uU: v.U, uF: v.F, uDark: v.dark, uSun: v.sun, uTime: v.time };
      const M = matrices[matrices.length - 1];
      // 지평 → 은하 = (적도→은하) · Mᵀ
      const inv = (a) => [0, 1, 2].map((c) => a[0] * M[c] + a[1] * M[3 + c] + a[2] * M[6 + c]);
      const a = inv(gc), b = inv(gy), c = inv(pole);
      g.disable(g.BLEND);
      s.draw(sky, { ...u, uGal: [a[0], b[0], c[0], a[1], b[1], c[1], a[2], b[2], c[2]] });
      if (trail) {
        acc ||= s.target(W, H);
        g.bindFramebuffer(g.FRAMEBUFFER, acc.fb); g.viewport(0, 0, W, H);
        for (const m of matrices) stars(v, m, true);
        g.bindFramebuffer(g.FRAMEBUFFER, null);
        g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE); s.draw(copy, { uTex: acc }); g.disable(g.BLEND);
      } else { g.bindFramebuffer(g.FRAMEBUFFER, null); g.viewport(0, 0, W, H); stars(v, M, false); }
      g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE_MINUS_SRC_ALPHA);
      s.draw(city, { ...u, uTex: tex, uLod: Math.max(0, Math.log2(width / 360 / (v.K * v.dpr * RAD))) });
      g.disable(g.BLEND);
    }
  };
}
