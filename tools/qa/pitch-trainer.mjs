export async function play({ page, check, mobile, shot }) {
  const r = await page.evaluate(async () => {
    const L = window.__lab, sr = 44100, bad = [], out = {}; const pw = (d, f) => { let a = 0, b = 0; const n = 44100; for (let i = 3000; i < n; i++) { const w = 6.283185307 * f * i / sr, h = 0.5 - 0.5 * Math.cos(6.283185 * (i - 3000) / (n - 3000)); a += d[i] * h * Math.cos(w); b += d[i] * h * Math.sin(w); } return Math.hypot(a, b); };
    for (const m of [60, 64, 69, 72, 82]) { const d = L.pianoNote(m, sr), f = 440 * 2 ** ((m - 69) / 12); let bc = 0, bv = 0; for (let c = -30; c <= 30; c += 2) { const v = pw(d, f * 2 ** (c / 1200)); if (v > bv) { bv = v; bc = c; } } if (Math.abs(bc) > 4) bad.push([m, bc]); }
    // 네 음 화음을 실제 경로(압축기 포함)로
    const o = new OfflineAudioContext(2, sr * 2, sr), m = o.createGain(), c = o.createDynamicsCompressor(), w = o.createGain(); m.gain.value = 0.8; c.threshold.value = -14; c.ratio.value = 5; c.attack.value = 0.004; c.release.value = 0.18; m.connect(c).connect(o.destination); const keep = new Map(L.bank); L.bank.clear(); for (const s of [0, 4, 7, 11]) L.strike(o, m, w, 60 + s, 0.01, 0.8, 1.8, 0.68); const d = (await o.startRendering()).getChannelData(0); L.bank.clear(); for (const [k, v] of keep) L.bank.set(k, v); let p = 0, e = 0; for (const v of d) { p = Math.max(p, Math.abs(v)); e += v * v; } out.chord = [p, Math.sqrt(e / d.length)];
    // 간격 반복: 약한 음이 더 자주 나오는지
    const B = L.book.note; for (const i of [0, 4, 7]) B[i] = { box: i === 4 ? 0 : 4, due: i === 4 ? 0 : 9e15, n: 5, ok: 3 }; let n4 = 0; for (let i = 0; i < 1000; i++) if (L.choose('note') === 4) n4++; for (const i of [0, 4, 7]) delete B[i]; return { ...out, bad, n4 };
  });
  console.log('  pitch', mobile ? 'm' : 'pc', JSON.stringify(r)); check(!r.bad.length, '음높이 ' + JSON.stringify(r.bad)); check(r.chord[0] < 0.95 && r.chord[1] > 0.04, '화음 크기 ' + r.chord); check(r.n4 > 850, '약한 음 우선 실패 ' + r.n4);
  const key = (i) => page.locator(`#piano [data-m="${60 + i}"]`), ans = () => page.evaluate(() => window.__lab.q.id), wait = (s) => page.waitForFunction((s) => window.__lab.state === s, s);
  await page.click('#b-hear'); await wait('ask'); await page.waitForTimeout(1300);
  const pl = await page.evaluate(() => window.__lab.played.slice(-2)); check(pl[0].m === 60 && Math.abs(pl[1].t - pl[0].t - 1.05) < 1e-6 && pl[1].m === 60 + (await ans()), '기준음과 문제 소리');
  const hit = async (i) => { const b = await key(i).boundingBox(); await page.mouse.click(b.x + b.width / 2, b.y + b.height * 0.85); };
  await hit(await ans()); check(await page.evaluate(() => window.__lab.streak) === 1, '정답 처리'); await shot('right'); check(await page.evaluate(() => localStorage.getItem('wl_pitch_best') === '1' && JSON.parse(localStorage.getItem('wonderlab:v1'))['pitch-trainer'].best.streak === 1), '기록 필드');
  await wait('ask'); const wrong = [0, 4, 7].find((x) => x !== 0 || true) ; const a = await ans(); await hit([0, 4, 7].find((x) => x !== a)); check(await page.evaluate(() => window.__lab.streak === 0 && window.__lab.state === 'told'), '오답 처리'); await page.waitForTimeout(300); await shot('wrong');
  await page.click('[data-m=iv]'); await page.evaluate(() => { window.__lab.book.step.iv = 4; }); await page.click('#b-hear'); await wait('ask'); await page.waitForTimeout(300); await shot('interval'); await page.click(`#ans [data-id="${await ans()}"]`); check(await page.evaluate(() => window.__lab.streak) === 1, '음정 정답');
  await page.click('[data-m=chord]'); await page.evaluate(() => { window.__lab.book.step.chord = 2; }); await page.click('#b-hear'); await wait('ask'); await page.click(`#ans [data-id="${await ans()}"]`); await page.waitForTimeout(250); await shot('chord');
  await page.click('[data-m=free]'); for (const k of 'adg') await page.keyboard.press(k); check((await page.textContent('#msg')).includes('도 장3화음'), '화음 이름 ' + await page.textContent('#msg')); await shot('free');
  if (mobile) { await page.click('#b-card'); await page.waitForTimeout(150); await shot('card'); await page.click('#b-shut'); }
}
