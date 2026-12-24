/* 이상한 실험실 작품 공통 기반 (ES module)
 *
 *   import { loop, fitCanvas, audio, reduced, shader, rng, savePNG, haptic, $, clamp, lerp } from '../lib/kit.js';
 *
 * 규칙: 움직임은 반드시 초 단위(dt)로 계산한다. 프레임 수로 시간을 세면 120Hz 화면에서 두 배 빨라진다.
 */

/* tools/prefill.mjs 가 HTML에 미리 넣어 둔 첫 화면. 작품 코드가 덧붙이기로 채우므로 먼저 비운다 */
document.querySelectorAll('[data-pre]').forEach((e) => e.replaceChildren());

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
export const clamp = (v, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
export const lerp = (a, b, t) => a + (b - a) * t;
/** 프레임 속도와 무관한 감쇠 보간. rate가 클수록 빨리 따라간다. */
export const damp = (a, b, rate, dt) => lerp(a, b, 1 - Math.exp(-rate * dt));

const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
/** 움직임 줄이기 설정. 호출할 때마다 현재 값을 돌려준다. */
export const reduced = () => mq.matches;

/** 시드가 있는 난수 (mulberry32). 같은 시드는 같은 결과를 낸다. */
export function rng(seed = 1) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* 느린 기기: fitCanvas에 adapt를 켠 캔버스만, 계속 느리면 해상도를 한 단계씩 낮춘다. 낮춰도 빨라지지 않으면 되돌린다. */
const pace = { q: 1, t: 0, n: 0, warm: 0, before: 0, off: false, views: new Set() };
function watchPace(ms) {
  if (pace.off || !pace.views.size || ms <= 0 || ms > 250) return;
  if (pace.warm < 1500) { pace.warm += ms; return; }
  pace.t += ms; pace.n++;
  if (pace.t < 2500) return;
  const avg = pace.t / pace.n; pace.t = pace.n = 0;
  const set = (q) => { pace.q = q; pace.warm = 900; pace.views.forEach((f) => f()); };
  if (pace.before) {
    if (avg > pace.before * 0.92) { pace.off = true; set(pace.q / 0.75); return; }
    pace.before = 0;
  }
  if (avg > 27 && pace.q > 0.5) { pace.before = avg; set(pace.q * 0.75); }
}

/**
 * 고정 간격 시뮬레이션 + 화면 주사율 렌더링.
 *   loop({ hz: 120, step(dt) {…}, render(alpha, frameDt, time) {…} })
 * step은 늘 같은 dt로 불리고, 탭이 숨으면 멈춘다. render만 넘겨도 된다.
 */
export function loop({ hz = 120, step, render, maxFrame = 0.1 }) {
  const h = 1 / hz;
  let acc = 0, last = 0, raf = 0, running = false, time = 0;
  function frame(now) {
    raf = requestAnimationFrame(frame);
    if (last) watchPace(now - last);
    const dt = last ? clamp((now - last) / 1000, 0, maxFrame) : 0;
    last = now;
    time += dt;
    if (step) {
      acc += dt;
      while (acc >= h) { step(h); acc -= h; }
    }
    render?.(step ? acc / h : 1, dt, time);
  }
  const api = {
    start() { if (!running) { running = true; last = 0; raf = requestAnimationFrame(frame); } return api; },
    stop() { running = false; cancelAnimationFrame(raf); return api; },
    get running() { return running; }
  };
  let wasRunning = false;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { wasRunning = running; api.stop(); }
    else if (wasRunning) api.start();
  });
  return api.start();
}

/** 흐린 그림자. 사파리에는 ctx.filter가 없어서 그림자 기능으로 흐린다. save()와 restore() 사이에서 부르고, 부른 뒤 그리는 모양이 color로 흐리게 남는다 */
export function soften(g, px, color) { const m = g.getTransform(); g.shadowColor = color; g.shadowBlur = px * 2; g.shadowOffsetX = 5000; g.shadowOffsetY = 0; g.setTransform(m.a, m.b, m.c, m.d, m.e - 5000, m.f); g.fillStyle = g.strokeStyle = '#000'; }
/**
 * 캔버스를 CSS 크기 × 화면 배율에 맞춘다. 2D면 ctx가 CSS 픽셀 좌표를 쓰게 한다.
 *   const view = fitCanvas(cv, { ctx, onResize(w, h, dpr) {…} })   // view.w, view.h, view.dpr
 * adapt: true는 매 프레임 전부 다시 그리는 캔버스에만 쓴다(해상도가 바뀌면 그려 둔 것이 지워진다).
 */
export function fitCanvas(canvas, { ctx = null, maxDpr = 2, adapt = false, onResize } = {}) {
  const view = { w: 0, h: 0, dpr: 1 };
  function apply() {
    const r = canvas.getBoundingClientRect();
    const w = Math.max(1, Math.round(r.width)), h = Math.max(1, Math.round(r.height));
    const full = Math.min(window.devicePixelRatio || 1, maxDpr), dpr = adapt ? Math.max(Math.min(1, full), full * pace.q) : full;
    if (w === view.w && h === view.h && dpr === view.dpr) return;
    Object.assign(view, { w, h, dpr });
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx?.setTransform(dpr, 0, 0, dpr, 0, 0);
    onResize?.(w, h, dpr);
  }
  if (adapt) pace.views.add(apply);
  new ResizeObserver(apply).observe(canvas);
  window.addEventListener('resize', apply);
  window.addEventListener('wl-panel', () => { view.w = 0; apply(); }); // 폰에서 조작 칸을 접거나 펴면 자리를 다시 잡는다
  apply();
  return view;
}

/** 포인터 위치를 캔버스의 CSS 픽셀 좌표로 */
export function pointIn(el, e) {
  const r = el.getBoundingClientRect();
  return { x: ((e.clientX - r.left) / r.width) * el.clientWidth, y: ((e.clientY - r.top) / r.height) * el.clientHeight };
}

export function haptic(ms = 8) { try { if (navigator.userActivation?.hasBeenActive !== false) navigator.vibrate?.(ms); } catch { /* 지원 안 함 */ } }

export function savePNG(canvas, name = 'wonder-lab') {
  return new Promise((resolve) => canvas.toBlob((blob) => {
    if (!blob) return resolve(false);
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${name}.png`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    resolve(true);
  }, 'image/png'));
}

/* ---------- 소리 ----------
 * 컨텍스트 하나, 마스터 → 컴프레서 → 출력, 잔향 버스 하나를 모든 작품이 같은 방식으로 쓴다.
 * 브라우저 정책 때문에 첫 터치/키 입력 뒤에 소리가 난다. 음소거 상태는 작품 사이에서 유지된다.
 */
const MUTE_KEY = 'wonderlab:mute';
/* 잔향은 만드는 데 오래 걸려서, 첫 터치 때 한꺼번에 하면 느린 폰에서 화면이 멈칫한다.
 * 울림의 모양은 화면이 한가할 때 미리 계산해 두고, 끼우는 일은 첫 소리가 난 바로 뒤로 미룬다. */
const idle = (f, timeout) => (window.requestIdleCallback ? requestIdleCallback(f, { timeout }) : setTimeout(f, 80));
const room = [];
function roomSide(ch, len) {
  if (room[ch]?.length !== len) {
    const d = (room[ch] = new Float32Array(len));
    for (let i = 0; i < len; i++) { const k = 1 - i / len; d[i] = (Math.random() * 2 - 1) * k * k * k; }
  }
  return room[ch];
}
[0, 1].forEach((ch) => idle(() => roomSide(ch, 105600), 4000)); // 48000Hz × 2.2초. 다른 기기는 끼울 때 다시 만든다
// 작품마다 소리 크기를 맞춘다. <body data-vol="1.6">처럼 적으면 그 배로 커진다 (100개를 재서 정한 값)
const VOL = +document.body?.dataset.vol || 1;
export const audio = {
  ctx: null, master: null, wet: null, held: false,
  muted: (() => { try { return localStorage.getItem(MUTE_KEY) === '1'; } catch { return false; } })(),
  /** 사용자 입력 안에서 부른다. 이미 있으면 재개만 한다. */
  ensure() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      const c = (this.ctx = new AC({ latencyHint: 'interactive' }));
      const off = c.suspend.bind(c), on = c.resume.bind(c); // 작품이 일부러 멈춘 동안에는 단추 소리가 소리를 도로 켜지 않는다
      c.suspend = () => { this.held = true; return off(); }; c.resume = () => { this.held = false; return on(); };
      const comp = c.createDynamicsCompressor();
      comp.threshold.value = -14; comp.ratio.value = 5; comp.attack.value = 0.004; comp.release.value = 0.18;
      this.master = c.createGain();
      this.master.gain.value = this.muted ? 0 : 0.8;
      const pre = c.createGain(), lim = c.createWaveShaper(), cv = new Float32Array(2049); // 소리가 겹쳐 한계를 넘을 때 찢어지지 않고 둥글게 눌린다
      for (let i = 0; i < 2049; i++) { const x = (i / 1024 - 1) * 4, a = Math.abs(x); cv[i] = Math.sign(x) * (a < 0.6 ? a : 0.6 + 0.36 * Math.tanh((a - 0.6) / 0.36)); }
      pre.gain.value = 0.25 * VOL; lim.curve = cv;
      this.master.connect(comp).connect(pre).connect(lim).connect(c.destination);
      const conv = c.createConvolver();
      idle(() => {
        const rate = c.sampleRate, len = Math.floor(rate * 2.2), buf = c.createBuffer(2, len, rate);
        for (let ch = 0; ch < 2; ch++) buf.copyToChannel(roomSide(ch, len), ch);
        conv.buffer = buf;
      }, 500);
      this.wet = c.createGain();
      this.wet.gain.value = 0.35;
      this.wet.connect(conv).connect(this.master);
    }
    if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {}); // 아이폰은 전화가 오면 'interrupted'가 된다
    return this.ctx;
  },
  /** 같은 순간(0.04초)에 소리가 열 개 넘게 몰리면 점점 작게 하고, 마흔 개가 넘으면 내지 않는다. 화음은 그대로 두고 무더기만 줄인다 */
  pile(t) { const m = (this._pile ||= new Map()), k = Math.round(t * 25), n = (m.get(k) || 0) + 1; if (m.size > 400) m.clear(); m.set(k, n); return n > 40 ? 0 : n > 10 ? 1 / Math.sqrt(1 + (n - 10) * 0.8) : 1; },
  get now() { return this.ctx ? this.ctx.currentTime : 0; },
  /** 음 하나. at은 ctx 시각(초). send는 잔향량 0~1, pan은 -1~1. */
  tone({ freq = 440, type = 'sine', at, dur = 0.3, gain = 0.15, attack = 0.004, slideTo, cutoff, send = 0, pan = 0, detune = 0 } = {}) {
    const c = this.ctx; if (!c) return null;
    const t = Math.max(at ?? c.currentTime, c.currentTime), few = this.pile(t); if (!few) return null; gain *= few;
    const o = c.createOscillator(), g = c.createGain(), p = c.createStereoPanner();
    o.type = type; o.frequency.setValueAtTime(freq, t); o.detune.value = detune;
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(gain, 0.0002), t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + dur);
    let node = o;
    if (cutoff) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cutoff; node = o.connect(f); }
    p.pan.value = clamp(pan, -1, 1);
    node.connect(g).connect(p).connect(this.master);
    if (send) { const s = c.createGain(); s.gain.value = send; p.connect(s).connect(this.wet); }
    o.start(t); o.stop(t + attack + dur + 0.05);
    return o;
  },
  /** 소음 한 번 (타격음·바람·물). band는 필터 종류, freq는 필터 주파수. */
  noise({ at, dur = 0.15, gain = 0.15, band = 'bandpass', freq = 1800, q = 1, slideTo, send = 0, pan = 0 } = {}) {
    const c = this.ctx; if (!c) return null;
    const t = Math.max(at ?? c.currentTime, c.currentTime), few = this.pile(t); if (!few) return null; gain *= few;
    if (!this._noise) {
      this._noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
      const d = this._noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), p = c.createStereoPanner();
    s.buffer = this._noise; s.loop = true;
    f.type = band; f.Q.value = q; f.frequency.setValueAtTime(freq, t);
    if (slideTo) f.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    p.pan.value = clamp(pan, -1, 1);
    s.connect(f).connect(g).connect(p).connect(this.master);
    if (send) { const w = c.createGain(); w.gain.value = send; p.connect(w).connect(this.wet); }
    s.start(t, Math.random()); s.stop(t + dur + 0.02);
    return s;
  },
  setMuted(m) {
    this.muted = m;
    try { localStorage.setItem(MUTE_KEY, m ? '1' : '0'); } catch { /* 저장 불가 */ }
    if (this.master) this.master.gain.setTargetAtTime(m ? 0 : 0.8, this.ctx.currentTime, 0.02);
  },
  /** 음소거 버튼 연결. 켜짐·꺼짐은 스피커 그림(kit.css)과 aria-label로 알린다. 고른 단추처럼 진하게 칠하지 않는다. */
  bindMute(btn) {
    const paint = () => {
      btn.textContent = '소리';
      btn.dataset.mute = this.muted ? 'off' : 'on';
      btn.setAttribute('aria-label', this.muted ? '소리 꺼짐, 누르면 켜요' : '소리 켜짐, 누르면 꺼요');
    };
    btn.addEventListener('click', () => { this.ensure(); this.setMuted(!this.muted); paint(); });
    paint();
  }
};
let paused = false; // 자리를 비우기 전에 작품이 이미 멈춰 두었는지. 그랬다면 돌아와도 켜지 않는다
document.addEventListener('visibilitychange', () => {
  if (!audio.ctx) return;
  if (document.hidden) { paused = audio.held; audio.ctx.suspend().catch(() => {}); } else if (!paused) audio.ctx.resume().catch(() => {});
});
/* 단추 소리: 작품이 스스로 소리를 내지 않은 단추만 재료에 맞는 짧은 소리로 답한다. 재료는 <body data-tap="wood"> 로 바꾼다. */
let started = -1e9;
for (const C of [window.AudioScheduledSourceNode, window.AudioBufferSourceNode]) {
  const f = C && Object.hasOwn(C.prototype, 'start') && C.prototype.start; if (!f) continue;
  C.prototype.start = function (...a) { started = performance.now(); return f.apply(this, a); };
}
const TAP = {
  soft: [520, 380, .045, 2400], wood: [310, 210, .05, 1500], paper: [0, 0, .035, 3600], glass: [1480, 1420, .12, 6000], metal: [980, 900, .09, 5200], stone: [230, 150, .04, 1100], water: [420, 760, .07, 2600]
};
document.addEventListener('click', (e) => {
  const b = e.target.closest?.('button, summary, [role="radio"], [role="tab"], select, input[type="checkbox"]'); if (!b || b.dataset.mute || b.closest('.wl-dock, .wl-drawer') || audio.muted) return;
  const t = performance.now();
  setTimeout(() => {
    if (started > t - 90 || audio.muted || audio.held || !audio.ensure()) return;
    const [f, to, dur, cut] = TAP[document.body.dataset.tap] || TAP.soft, k = .94 + Math.random() * .12;
    if (f) audio.tone({ freq: f * k, slideTo: to * k, type: 'triangle', dur, gain: .07, attack: .002, cutoff: cut });
    audio.noise({ dur: f ? .018 : .05, gain: f ? .025 : .06, freq: cut * k, q: .8 });
  }, 40);
}, true);
// 다른 앱에 다녀온 뒤 자동으로 못 켠 소리는 다음 터치에서 켠다
for (const e of ['pointerup', 'keydown']) window.addEventListener(e, () => { if (audio.ctx && !document.hidden && !audio.held && audio.ctx.state !== 'running') audio.ctx.resume().catch(() => {}); }, { capture: true, passive: true });

/* ---------- WebGL2 전체 화면 셰이더 ----------
 *   const gl = shader(canvas);  if (!gl) → 대체 화면
 *   const p = gl.program(FRAG);                       // FRAG는 #version 없이, uv(0~1)와 `out vec4 o`가 이미 선언됨
 *   gl.draw(p, { uTime: 1.2, uRes: [w, h], uTex: tex }, target?)
 *   const buf = gl.pingpong(w, h);  buf.read / buf.write / buf.swap()   // 되먹임 시뮬레이션 (float)
 */
export function shader(canvas, opts = {}) {
  const g = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance', ...opts });
  if (!g) return null;
  const full = !!g.getExtension('EXT_color_buffer_float'), float = full || !!g.getExtension('EXT_color_buffer_half_float'); // float: 16비트 그림판, full: 32비트까지. 폰에 따라 앞의 것만 된다
  g.getExtension('OES_texture_float_linear');
  const vao = g.createVertexArray();
  const VERT = '#version 300 es\nout vec2 uv;void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);uv=p;gl_Position=vec4(p*2.-1.,0,1);}';
  const compile = (type, src) => {
    const s = g.createShader(type);
    g.shaderSource(s, src); g.compileShader(s);
    if (!g.getShaderParameter(s, g.COMPILE_STATUS)) throw new Error('셰이더 오류: ' + g.getShaderInfoLog(s));
    return s;
  };
  return {
    gl: g, float, full,
    /** bits: 결과를 32비트 실수의 비트 그대로 정수 그림판(RGBA32UI)에 쓴다. 읽을 때는 usampler2D와 uintBitsToFloat */
    program(frag, bits = false) {
      if (bits) frag = frag.replace('void main()', 'void body()') + '\nvoid main(){body();q=floatBitsToUint(o);}';
      const p = g.createProgram();
      g.attachShader(p, compile(g.VERTEX_SHADER, VERT));
      g.attachShader(p, compile(g.FRAGMENT_SHADER, '#version 300 es\nprecision highp float;precision highp int;precision highp sampler2D;precision highp usampler2D;\nin vec2 uv;' + (bits ? 'out uvec4 q;vec4 o;\n' : 'out vec4 o;\n') + frag));
      g.linkProgram(p);
      if (!g.getProgramParameter(p, g.LINK_STATUS)) throw new Error('셰이더 연결 오류: ' + g.getProgramInfoLog(p));
      const u = {};
      for (let i = 0, n = g.getProgramParameter(p, g.ACTIVE_UNIFORMS); i < n; i++) {
        const info = g.getActiveUniform(p, i), name = info.name.replace(/\[0\]$/, '');
        u[name] = { loc: g.getUniformLocation(p, info.name), type: info.type, size: info.size };
      }
      return { p, u };
    },
    texture(w, h, { data = null, filter = g.LINEAR, wrap = g.CLAMP_TO_EDGE, f = false } = {}) {
      const t = g.createTexture();
      g.bindTexture(g.TEXTURE_2D, t);
      g.texImage2D(g.TEXTURE_2D, 0, f ? g.RGBA16F : g.RGBA8, w, h, 0, g.RGBA, f ? (data ? g.FLOAT : g.HALF_FLOAT) : g.UNSIGNED_BYTE, data);
      for (const [k, v] of [[g.TEXTURE_MIN_FILTER, filter], [g.TEXTURE_MAG_FILTER, filter], [g.TEXTURE_WRAP_S, wrap], [g.TEXTURE_WRAP_T, wrap]]) g.texParameteri(g.TEXTURE_2D, k, v);
      return t;
    },
    target(w, h, o = { f: float }) {
      const tex = this.texture(w, h, o), fb = g.createFramebuffer();
      g.bindFramebuffer(g.FRAMEBUFFER, fb);
      g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, tex, 0);
      g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT);
      g.bindFramebuffer(g.FRAMEBUFFER, null);
      return { tex, fb, w, h };
    },
    pingpong(w, h, o) {
      const a = this.target(w, h, o), b = this.target(w, h, o);
      return { read: a, write: b, w, h, swap() { [this.read, this.write] = [this.write, this.read]; } };
    },
    draw(prog, uniforms = {}, target = null) {
      g.useProgram(prog.p); g.bindVertexArray(vao);
      let unit = 0;
      for (const [k, v] of Object.entries(uniforms)) {
        const u = prog.u[k]; if (!u) continue;
        const { loc, type } = u;
        if (type === g.SAMPLER_2D || type === g.UNSIGNED_INT_SAMPLER_2D) { g.activeTexture(g.TEXTURE0 + unit); g.bindTexture(g.TEXTURE_2D, v.tex || v); g.uniform1i(loc, unit++); }
        else if (type === g.INT || type === g.BOOL) g.uniform1iv(loc, [].concat(v).map(Number));
        else if (type === g.FLOAT) g.uniform1fv(loc, typeof v === 'number' ? [v] : v);
        else if (type === g.FLOAT_VEC2) g.uniform2fv(loc, v);
        else if (type === g.FLOAT_VEC3) g.uniform3fv(loc, v);
        else if (type === g.FLOAT_VEC4) g.uniform4fv(loc, v);
        else if (type === g.FLOAT_MAT3) g.uniformMatrix3fv(loc, false, v);
        else if (type === g.FLOAT_MAT4) g.uniformMatrix4fv(loc, false, v);
      }
      g.bindFramebuffer(g.FRAMEBUFFER, target ? target.fb : null);
      g.viewport(0, 0, target ? target.w : canvas.width, target ? target.h : canvas.height);
      g.drawArrays(g.TRIANGLES, 0, 3);
    }
  };
}
