// 판화풍 지구 단면. 지구 반지름 = 1, 단면은 z = 0 평면, 출발지는 늘 (0, 1).
import * as THREE from '../lib/three.js';
import { LAND } from './land.js';
const N = `
float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
float ln(float u,float sp,float w,float px){float d=abs(fract(u/sp-.5)-.5)*sp;return 1.-smoothstep(w-px*.55,w+px*.55,d);}
float hatch(float u,float px,float gap,float w){float k=log2(px*gap),s=exp2(floor(k)),f=fract(k);return mix(ln(u,s,w,px),ln(u,s*2.,w,px),f);}`;
const VS = 'varying vec3 vP;varying vec3 vN;void main(){vP=position;vN=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
const INK = 'const vec3 INK=vec3(.115,.09,.12);';
const FACE = `precision highp float;varying vec3 vP;uniform float uT,uD,uW,uG;uniform vec2 uA,uB;uniform vec4 uK;${INK}${N}
void main(){vec2 p=vP.xy;float r=length(p);float px=max(1e-6,.5*(length(dFdx(p))+length(dFdy(p))));
 if(r>1.)discard; if(uD>0.&&fract((p.x-p.y)*34.)<uD)discard;
 float an=atan(p.y,p.x),R1=.99617,R2=.89484,R3=.54622,R4=.19173,ro,wob;vec3 a,b;
 if(r<R4){ro=R4;a=vec3(1.,.93,.66);b=vec3(.96,.74,.33);wob=0.;}
 else if(r<R3){ro=R3;a=vec3(.98,.72,.26);b=vec3(.90,.48,.13);wob=.020*sin(an*7.+r*22.-uT*.25)+.010*sin(an*17.-r*31.+uT*.4);}
 else if(r<R2){ro=R2;a=vec3(.86,.36,.20);b=vec3(.67,.21,.15);wob=.012*sin(an*11.+sin(r*13.)*2.)+.012*ns(p*9.);}
 else if(r<R1){ro=R1;a=vec3(.78,.47,.30);b=vec3(.62,.30,.20);wob=.004*ns(p*26.);}
 else{ro=1.;a=vec3(.66,.55,.40);b=vec3(.50,.40,.28);wob=0.;}
 vec3 n=vec3(p/ro,0.);n.z=sqrt(max(0.,1.-dot(n.xy,n.xy)));float lam=clamp(dot(n,normalize(vec3(-.5,.62,.75))),0.,1.);
 float sh=1.-lam;sh+=.35*(1.-smoothstep(0.,.05,r-(r<R4?-1.:r<R3?R4:r<R2?R3:R2)))*step(R4,r);sh=clamp(sh,0.,1.);
 vec3 c=mix(a,b,smoothstep(.1,.85,sh));c*=.96+.07*ns(p*60.);
 float kd=length(p-uK.xy),kw=0.;if(uK.w>0.){float z=(kd-uK.z*.85)*7.;kw=exp(-z*z)*exp(-uK.z*1.5)*uK.w;wob+=kw*.035*sin((kd-uK.z*.85)*46.);c=mix(c,vec3(1.,.93,.70),clamp(kw*.75,0.,.8));}
 float I=hatch(r+wob,px,7.,px*(.25+1.5*sh));I=max(I,hatch(dot(p,vec2(.71,.71)),px,7.,px*1.1*smoothstep(.45,1.,sh))*.8);
 c=mix(c,INK,I*.74);
 float e=1e3;e=min(e,abs(r-R4));e=min(e,abs(r-R3));e=min(e,abs(r-R2));c=mix(c,INK,1.-smoothstep(px*1.1,px*2.1,e));
 float m=min(abs(r-.90583),min(abs(r-.93722),min(abs(r-R1),min(abs(r-.99765),abs(r-.99953)))));c=mix(c,INK,(1.-smoothstep(px*.6,px*1.4,m))*smoothstep(.004,.0012,px));
 c=mix(c,INK,1.-smoothstep(px*1.6,px*2.6,1.-r));
 vec2 ab=uB-uA;float L=length(ab);vec2 u=ab/L,q=p-uA;float s=dot(q,u),o=dot(q,vec2(-u.y,u.x)),D=abs(o);
 float cut=uG*step(-uW*3.,s)*step(s,L+uW*3.);
 float halo=(1.-smoothstep(uW,uW*1.9,D))*cut;c=mix(c,INK,halo*.45);
 if(D<uW&&cut>0.){vec3 t=mix(vec3(.075,.085,.14),vec3(.16,.17,.24),smoothstep(uW,0.,abs(D-uW*.5)));
  t=mix(t,vec3(.42,.35,.26),(1.-smoothstep(px*.7,px*1.7,abs(D-uW*.5)))*.9);
  t=mix(t,vec3(.36,.28,.20),ln(s,uW*.62,uW*.07,px)*.75);t=mix(t,vec3(.62,.50,.32),1.-smoothstep(px*.6,px*1.5,D));
  c=mix(c,t,uG);}
 c=mix(c,vec3(.97,.90,.72),(1.-smoothstep(px*.8,px*1.8,abs(D-uW)))*cut);
 gl_FragColor=vec4(c,1.);}`;
const GLOBE = `precision highp float;varying vec3 vP;varying vec3 vN;uniform mat3 uQ;uniform sampler2D uM;uniform float uD,uS;${INK}${N}
void main(){if(vP.z*uS>.0002)discard;if(uD>0.&&fract((vP.x-vP.y)*34.)<uD)discard;
 vec3 g=normalize(uQ*vP);float la=asin(clamp(g.y,-1.,1.)),lo=atan(-g.z,g.x);vec4 t=texture2D(uM,vec2(lo/6.2831853+.5,la/3.14159265+.5));
 float px=max(1e-6,length(vec2(dFdx(la),dFdy(la))));float e=max(.09,.0);float land=smoothstep(.5-e,.5+e,t.r);
 float lam=clamp(dot(normalize(vN),normalize(vec3(-.52,.55,.66))),0.,1.);float sh=1.-lam;
 vec3 c=mix(mix(vec3(.62,.79,.76),vec3(.20,.42,.47),sh),mix(vec3(.95,.84,.58),vec3(.66,.47,.27),sh),land);
 float I=hatch(la,px,6.,px*(.05+1.7*sh*sh+.35*(1.-land)));c=mix(c,INK,I*.62);
 float w=(1.-land)*ln(t.g,.115,.014,.012)*smoothstep(.04,.12,t.g);c=mix(c,INK,w*.42);
 c=mix(c,INK,(1.-smoothstep(.10,.34,abs(t.r-.5)))*.85);
 float dg=.5235988,pw=px*1.;c=mix(c,INK,.3*max(ln(la,dg,pw*.7,px),ln(lo,dg,pw*.7/max(.12,cos(la)),px/max(.12,cos(la)))));
 gl_FragColor=vec4(c,1.);}`;
const SKY = `precision highp float;uniform vec3 uE;uniform vec2 uR;uniform float uT,uPx;${N}
void main(){vec2 p=gl_FragCoord.xy/uPx;vec2 d=p-uE.xy;float r=length(d)/uE.z;vec2 v=p/uR;
 float gl=exp(-max(0.,r-1.)*2.6);vec3 c=mix(vec3(.075,.155,.235),vec3(.20,.37,.43),gl*.85+.12*v.y);
 float n=ns(p*vec2(.006,.02))*.7+ns(p*vec2(.02,.06))*.3;float w=.25+.75*smoothstep(.4,.8,n)*.9+gl*.75;
 c=mix(c,vec3(.83,.84,.72),ln(p.y+sin(p.x*.012+n*3.)*1.6,5.,w*.5,1./uPx)*(.12+.24*gl));
 vec2 g=floor(p/64.),f=p-g*64.-32.-(vec2(h1(g),h1(g+7.))-.5)*36.;float k=h1(g+3.);if(k>.52&&r>1.12){float s=2.+5.*(k-.52);float st=max((1.-smoothstep(.4,1.1,abs(f.x)))*step(abs(f.y),s*1.8),(1.-smoothstep(.4,1.1,abs(f.y)))*step(abs(f.x),s*1.8));st=max(st,1.-smoothstep(s*.35,s*.35+1.,length(f)));c=mix(c,vec3(.98,.92,.74),st*(.55+.4*sin(uT*.7+k*50.)));}
 gl_FragColor=vec4(c,1.);}`;
function landTex(R) {
  const W = 2048, H = 1024, c = Object.assign(document.createElement('canvas'), { width: W, height: H }), x = c.getContext('2d', { willReadFrequently: true });
  const draw = () => { x.fillStyle = '#000'; x.fillRect(0, 0, W, H); x.fillStyle = '#fff'; for (const l of LAND) { x.beginPath(); for (let i = 0; i < l.length; i += 2) x.lineTo((l[i] / 3600 + .5) * W, (.5 - l[i + 1] / 1800) * H); x.fill(); } };
  draw(); const a = x.getImageData(0, 0, W, H), b = document.createElement('canvas'); b.width = 256; b.height = 128; const y = b.getContext('2d'); y.imageSmoothingQuality = 'high'; y.drawImage(c, 0, 0, 256, 128); x.imageSmoothingQuality = 'high';
  y.globalAlpha = .5; for (const [i, j] of [[2, 0], [-2, 0], [0, 2], [0, -2], [1, 1], [-1, -1], [1, -1], [-1, 1]]) y.drawImage(b, i, j); x.drawImage(b, 0, 0, W, H); const g = x.getImageData(0, 0, W, H); for (let i = 0; i < a.data.length; i += 4) a.data[i + 1] = g.data[i]; x.putImageData(a, 0, 0);
  const t = new THREE.CanvasTexture(c); t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.wrapS = THREE.RepeatWrapping; return t;
}
function capsule(col, dark) { // 길이 1, +x가 앞
  const g = new THREE.Group(), M = new THREE.MeshStandardMaterial({ color: col, metalness: 1, roughness: .24 }), D = new THREE.MeshStandardMaterial({ color: dark, metalness: 1, roughness: .42 }), W = new THREE.MeshBasicMaterial({ color: '#ffe9a8', toneMapped: false });
  const pts = []; for (let i = 0; i <= 26; i++) { const x = i / 26, r = .2 * Math.pow(Math.sin(Math.PI * Math.min(1, .06 + x * .9)), .55); pts.push(new THREE.Vector2(i === 0 ? 0 : i === 26 ? 0 : r, x - .5)); } const body = new THREE.Mesh(new THREE.LatheGeometry(pts, 28), M); body.rotation.z = -Math.PI / 2; g.add(body);
  for (const x of [-.27, 0, .27]) { const t = new THREE.Mesh(new THREE.TorusGeometry(x ? .186 : .203, .017, 8, 30), D); t.rotation.y = Math.PI / 2; t.position.x = x; g.add(t); }
  for (const x of [-.135, .135]) { const rim = new THREE.Mesh(new THREE.TorusGeometry(.06, .016, 8, 20), D), w = new THREE.Mesh(new THREE.CircleGeometry(.055, 20), W); rim.position.set(x, 0, .192); w.position.set(x, 0, .196); g.add(rim, w); }
  for (let i = 0; i < 4; i++) { const f = new THREE.Mesh(new THREE.BoxGeometry(.2, .13, .016), D); const p = new THREE.Group(); f.position.set(-.42, .17, 0); p.rotation.x = i * Math.PI / 2 + Math.PI / 4; p.add(f); g.add(p); }
  const nose = new THREE.Mesh(new THREE.SphereGeometry(.045, 14, 10), D); nose.position.x = .5; g.add(nose); return g;
}
export function build(cv) {
  const R = new THREE.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' }); R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.15;
  const S = new THREE.Scene(), cam = new THREE.PerspectiveCamera(28, 1, .01, 50), pm = new THREE.PMREMGenerator(R); S.environment = pm.fromScene(new THREE.RoomEnvironment(), .03).texture; const sun = new THREE.DirectionalLight('#fff0cc', 3); sun.position.set(-3, 4, 5); S.add(sun);
  const tex = landTex(R), Q = { value: new THREE.Matrix3() }, U = { uT: { value: 0 }, uA: { value: new THREE.Vector2(0, 1) }, uB: { value: new THREE.Vector2(0, -1) }, uW: { value: .03 }, uG: { value: 1 }, uK: { value: new THREE.Vector4(0, 0, 9, 0) } };
  const sg = new THREE.SphereGeometry(1, 256, 128), dg = new THREE.PlaneGeometry(2, 2); const half = (s) => { const g = new THREE.Group(), D = { value: 0 }, ball = new THREE.Mesh(sg, new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: GLOBE, uniforms: { uQ: Q, uM: { value: tex }, uD: D, uS: { value: s } } })), face = new THREE.Mesh(dg, new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FACE, uniforms: { ...U, uD: D }, side: THREE.DoubleSide })); g.add(ball, face); return { g, D, ball, face }; };
  const back = half(1), front = half(-1), hinge = new THREE.Group(); hinge.position.x = -1; front.g.position.x = 1; hinge.add(front.g); S.add(back.g, hinge);
  const caps = { u: capsule('#d5dde2', '#7f8d98'), p: capsule('#e7a83a', '#9a5b1c') }; S.add(caps.u, caps.p);
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ vertexShader: 'void main(){gl_Position=vec4(position.xy,1.,1.);}', fragmentShader: SKY, depthWrite: false, depthTest: false, uniforms: { uE: { value: new THREE.Vector3() }, uR: { value: new THREE.Vector2(1, 1) }, uT: U.uT, uPx: { value: 1 } } })); sky.frustumCulled = false; sky.renderOrder = -9; S.add(sky);
  return { THREE, R, S, cam, back, front, hinge, caps, sky, U, Q };
}
