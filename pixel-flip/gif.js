/** 작은 GIF 인코더. frames: 팔레트 번호 배열(Uint8Array), pal: [r,g,b] 최대 256개, delay: 1/100초 */
export function gif(w, h, frames, pal, delay) {
  let buf = new Uint8Array(1 << 20), n = 0; const b = (...v) => { for (const x of v) { if (n >= buf.length) { const q = new Uint8Array(buf.length * 2); q.set(buf); buf = q; } buf[n++] = x & 255; } }, s = (v) => b(v, v >> 8), str = (t) => b(...[...t].map((c) => c.charCodeAt(0)));
  str('GIF89a'); s(w); s(h); b(0xf7, 0, 0); for (let i = 0; i < 256; i++) b(...(pal[i] || [0, 0, 0])); b(0x21, 0xff, 11); str('NETSCAPE2.0'); b(3, 1, 0, 0, 0);
  for (const f of frames) {
    b(0x21, 0xf9, 4, 4); s(delay); b(0, 0, 0x2c, 0, 0, 0, 0); s(w); s(h); b(0, 8); let block = [], acc = 0, bits = 0; const out = (code, size) => { acc |= code << bits; bits += size; while (bits >= 8) { block.push(acc & 255); acc >>>= 8; bits -= 8; if (block.length === 255) { b(255, ...block); block = []; } } };
    let size = 9, next = 258, dict = new Map(), p = f[0]; out(256, 9); for (let i = 1; i < f.length; i++) { const k = p * 256 + f[i], v = dict.get(k); if (v !== undefined) { p = v; continue; } out(p, size); if (next < 4096) { dict.set(k, next); if (next === 1 << size) size++; next++; } else { out(256, size); dict = new Map(); size = 9; next = 258; } p = f[i]; } out(p, size); out(257, size); if (bits > 0) block.push(acc & 255); if (block.length) b(block.length, ...block); b(0);
  } b(0x3b); return buf.slice(0, n);
}
