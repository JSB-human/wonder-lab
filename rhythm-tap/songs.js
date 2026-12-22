/* 이 게임을 위해 새로 쓴 곡 세 개. 음 이름:길이(16분음표 수), '-'는 쉼표. 한 마디 = 16 */
const S = (t) => t.trim().split('|').map((b) => b.trim());
export const SONGS = [
  { id: 'first-bus', title: '첫차', note: '느긋한 아침', bpm: 96, ink: ['#1f4fc4', '#ff6652'], art: 'sun', swing: 0.12, kit: 'soft', lead: 'epiano',
    parts: {
      I: { ch: S('C|G'), mel: S('-:16|-:16') },
      A: { ch: S('C|Am|F|G'), mel: S('E5:3 G5:1 G5:4 E5:2 D5:2 C5:4|C5:2 D5:2 E5:4 A4:8|A4:2 C5:2 F5:4 E5:2 D5:2 C5:4|D5:6 E5:2 D5:8') },
      Z: { ch: S('C|Am|F G|C'), mel: S('E5:3 G5:1 G5:4 E5:2 D5:2 C5:4|C5:2 D5:2 E5:4 A4:8|A4:2 C5:2 F5:4 D5:4 B4:4|C5:12 -:4') },
      B: { ch: S('F|G|Em|Am|Dm|G|C|C'), mel: S('A5:4 G5:2 F5:2 E5:4 F5:4|G5:4 F5:2 E5:2 D5:4 B4:4|E5:4 D5:2 B4:2 G4:4 B4:4|C5:8 E5:8|F5:4 E5:2 D5:2 A4:4 D5:4|D5:2 E5:2 F5:4 G5:8|E5:3 D5:1 C5:4 G4:8|C5:12 -:4') },
      E: { ch: S('C'), mel: S('C5:8 -:8') }
    }, form: 'IAZBAZE' },
  { id: 'shower', title: '골목 소나기', note: '뛰어서 집으로', bpm: 126, ink: ['#00757c', '#f2559a'], art: 'rain', swing: 0, kit: 'tight', lead: 'pluck',
    parts: {
      I: { ch: S('Am|G'), mel: S('-:16|-:16') },
      A: { ch: S('Am|F|C|G'), mel: S('A4:3 C5:3 E5:2 D5:3 C5:3 A4:2|C5:3 F5:3 E5:2 C5:4 A4:4|G4:3 C5:3 E5:2 G5:3 E5:3 C5:2|D5:3 B4:3 G4:2 B4:8') },
      Z: { ch: S('Am|F|C|G'), mel: S('A4:3 C5:3 E5:2 D5:3 C5:3 A4:2|C5:3 F5:3 E5:2 C5:4 A4:4|G4:3 C5:3 E5:2 G5:3 E5:3 C5:2|D5:3 E5:3 D5:2 B4:4 G4:4') },
      B: { ch: S('F|G|Am|Am|F|G|C|E'), mel: S('A5:4 G5:2 F5:2 A5:4 C6:4|B5:4 A5:2 G5:2 D5:8|E5:2 A5:2 C6:2 B5:2 A5:8|-:4 E5:4 G5:2 A5:6|A5:4 G5:2 F5:2 C5:4 F5:4|G5:4 F5:2 D5:2 B4:8|C5:2 E5:2 G5:2 E5:2 C6:8|B5:4 G#5:4 E5:8') },
      E: { ch: S('Am'), mel: S('A4:8 -:8') }
    }, form: 'IAZBAZBE' },
  { id: 'night-market', title: '야시장', note: '정신없이 북적북적', bpm: 148, ink: ['#d3263a', '#f5a800'], art: 'lantern', swing: 0, kit: 'big', lead: 'reed',
    parts: {
      I: { ch: S('Dm|A'), mel: S('-:16|-:16') },
      A: { ch: S('Dm|C|Bb|A'), mel: S('D5:2 F5:2 A5:2 G5:2 F5:2 D5:2 C5:2 D5:2|E5:2 G5:2 C6:4 G5:2 E5:2 C5:4|D5:2 F5:2 Bb5:4 A5:2 F5:2 D5:4|E5:2 C#5:2 E5:2 G5:2 A5:8') },
      Z: { ch: S('Dm|C|Bb|A Dm'), mel: S('D5:2 F5:2 A5:2 G5:2 F5:2 D5:2 C5:2 D5:2|E5:2 G5:2 C6:4 G5:2 E5:2 C5:4|D5:2 F5:2 Bb5:4 A5:2 F5:2 D5:4|A5:2 G5:2 E5:2 C#5:2 D5:8') },
      B: { ch: S('Bb|C|Dm|Dm|Bb|C|A|A'), mel: S('D6:4 C6:2 Bb5:2 F5:4 Bb5:4|C6:4 Bb5:2 G5:2 E5:4 G5:4|A5:2 F5:2 D5:2 F5:2 A5:4 D6:4|-:2 A5:2 G5:2 F5:2 D5:8|Bb5:3 A5:3 G5:2 F5:4 D5:4|G5:3 E5:3 C5:2 E5:4 G5:4|A5:2 A5:2 C#6:2 A5:2 E5:4 G5:4|A5:14 -:2') },
      E: { ch: S('Dm'), mel: S('D5:8 -:8') }
    }, form: 'IAZBAZBAZE' }
];
const PC = { C: 0, 'C#': 1, D: 2, E: 4, F: 5, G: 7, 'G#': 8, A: 9, Bb: 10, B: 11 };
const midi = (n) => { const m = n.match(/^([A-G][#b]?)(\d)$/); return PC[m[1]] + (+m[2] + 1) * 12; };
const chord = (c) => { const m = c.match(/^([A-G][#b]?)(m?)$/), r = PC[m[1]]; return { root: 36 + r, notes: [0, m[2] ? 3 : 4, 7].map((i) => { let n = 60 + r + i; while (n > 67) n -= 12; return n; }) }; };

/** 곡을 초 단위 사건 목록으로 편다 */
export function expand(song) {
  const six = 60 / song.bpm / 4, ev = [], mel = []; let bar = 0;
  const at = (s) => (s + (s % 2 >= 1 ? song.swing * 2 : 0)) * six;
  [...song.form].forEach((key, pi) => {
    const p = song.parts[key];
    p.ch.forEach((cs, bi) => {
      const o = bar * 16, parts = cs.split(' ').map(chord), full = key === 'B' || pi > 3, last = bi === p.ch.length - 1;
      if (key === 'E') { ev.push({ t: at(o), k: 'chord', n: parts[0].notes, d: 12 * six }, { t: at(o), k: 'bass', n: parts[0].root, d: 10 * six }, { t: at(o), k: 'kick' }, { t: at(o), k: 'crash' }); }
      else {
        const step = 16 / parts.length;
        parts.forEach((c, ci) => {
          for (const s of song.kit === 'soft' ? [0, 6, 8, 14] : song.kit === 'tight' ? [0, 3, 6, 8, 11, 14] : [0, 2, 4, 6, 8, 10, 12, 14]) if (s >= ci * step && s < (ci + 1) * step) ev.push({ t: at(o + s), k: 'bass', n: c.root + (song.kit === 'big' && s % 4 === 2 ? 12 : s === 14 ? 7 : 0), d: 1.7 * six });
          for (const s of song.kit === 'soft' ? [0, 8] : [2, 6, 10, 14]) if (s >= ci * step && s < (ci + 1) * step) ev.push({ t: at(o + s), k: 'chord', n: c.notes, d: (song.kit === 'soft' ? 6 : 1.5) * six });
        });
        const kick = song.kit === 'soft' ? [0, 7, 8] : song.kit === 'tight' ? [0, 6, 10] : [0, 4, 8, 12];
        if (key !== 'I' || bi === 1) kick.forEach((s) => ev.push({ t: at(o + s), k: 'kick' }));
        if (key !== 'I') [4, 12].forEach((s) => ev.push({ t: at(o + s), k: 'snare' }));
        for (let s = 0; s < 16; s += full || song.kit === 'big' ? 1 : 2) ev.push({ t: at(o + s), k: 'hat', v: s % 4 === 0 ? 1 : s % 2 ? 0.4 : 0.7 });
        if (last && key !== 'I') [13, 14, 15].forEach((s, i) => ev.push({ t: at(o + s), k: 'tom', v: i }));
        if (bi === 0 && key !== 'I') ev.push({ t: at(o), k: 'crash' });
      }
      let s = 0;
      for (const tok of p.mel[bi].split(' ')) { const [n, l] = tok.split(':'); if (n !== '-') mel.push({ s: o + s, len: +l, m: midi(n), t: at(o + s), d: l * six }); s += +l; }
      if (s !== 16) throw new Error(`${song.title} ${key}${bi}: 한 마디 길이가 ${s}`);
      bar++;
    });
  });
  for (const m of mel) ev.push({ t: m.t, k: 'lead', n: m.m, d: m.d });
  ev.sort((a, b) => a.t - b.t);
  return { ev, mel, six, beat: six * 4, length: bar * 16 * six };
}

/** 멜로디에서 채보를 만든다. 음이 오르면 오른쪽, 내리면 왼쪽 줄로 간다. diff: 0 쉬움, 1 보통, 2 어려움 */
export function chart(x, diff) {
  const ps = x.mel.map((m) => m.m).sort((a, b) => a - b), out = []; let prev = null, lastS = -99;
  for (const m of x.mel) {
    const on = diff === 0 ? m.s % 4 === 0 && m.s - lastS >= 4 : diff === 1 ? m.s % 2 === 0 || m.s - lastS >= 3 : true;
    if (!on) continue;
    let lane = Math.min(3, Math.floor(((ps.indexOf(m.m) + ps.lastIndexOf(m.m)) / 2 / ps.length) * 4));
    if (prev && m.m !== prev.m && lane === prev.lane) lane = m.m > prev.m ? lane + 1 : lane - 1;
    if (lane > 3) lane = 2; if (lane < 0) lane = 1;
    const hold = m.len >= 8 ? m.d - x.six * 2.5 : 0;
    out.push({ t: m.t, lane, hold }); prev = { m: m.m, lane }; lastS = m.s;
    if (diff === 2 && m.s % 8 === 0 && !hold) out.push({ t: m.t, lane: lane < 2 ? lane + 2 : lane - 2, hold: 0 });
    if (diff === 2 && hold) for (let k = 4; k < m.len - 2; k += 4) out.push({ t: m.t + k * x.six, lane: (lane + 2) % 4, hold: 0 });
  }
  return out.sort((a, b) => a.t - b.t || a.lane - b.lane);
}
