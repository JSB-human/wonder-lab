// 한글을 두벌식 자판에서 치는 글쇠 차례로 풀고 다시 모은다.
// 조합 중인 '한'(ㅎㅏㄴ)도 '하늘'(ㅎㅏㄴㅡㄹ)의 앞부분으로 알아볼 수 있다.
const CHO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ', JUNG = 'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ', JONG = ' ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ';
const SPLIT = { ㅘ: 'ㅗㅏ', ㅙ: 'ㅗㅐ', ㅚ: 'ㅗㅣ', ㅝ: 'ㅜㅓ', ㅞ: 'ㅜㅔ', ㅟ: 'ㅜㅣ', ㅢ: 'ㅡㅣ', ㄳ: 'ㄱㅅ', ㄵ: 'ㄴㅈ', ㄶ: 'ㄴㅎ', ㄺ: 'ㄹㄱ', ㄻ: 'ㄹㅁ', ㄼ: 'ㄹㅂ', ㄽ: 'ㄹㅅ', ㄾ: 'ㄹㅌ', ㄿ: 'ㄹㅍ', ㅀ: 'ㄹㅎ', ㅄ: 'ㅂㅅ' };
const JOIN = Object.fromEntries(Object.entries(SPLIT).map(([a, b]) => [b, a]));
const EN = 'rRseEfaqQtTdwWczxvgkoiOjpuPhynbml', KO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎㅏㅐㅑㅒㅓㅔㅕㅖㅗㅛㅜㅠㅡㅣ', E2K = Object.fromEntries([...EN].map((e, i) => [e, KO[i]])), K2E = Object.fromEntries([...KO].map((k, i) => [k, EN[i]]));
const split = (c) => SPLIT[c] || c;
export function toKeys(s) { let o = ''; for (const c of s.normalize('NFC')) { const n = c.charCodeAt(0) - 0xac00; if (n >= 0 && n < 11172) o += CHO[Math.floor(n / 588)] + split(JUNG[Math.floor((n % 588) / 28)]) + (n % 28 ? split(JONG[n % 28]) : ''); else o += split(c); } return o; }
/** 언어 설정과 다른 자판 상태로 쳐도 같은 글쇠로 읽는다 */
export function normalize(s, lang) { const k = toKeys(s); return lang === 'ko' ? [...k].map((c) => E2K[c] || E2K[c.toLowerCase()] || c).join('') : [...k].map((c) => K2E[c] || c).join('').toLowerCase(); }
const isV = (c) => JUNG.includes(c);
export function fromKeys(k) {
  let o = '', a = '', v = '', z = ''; const flush = () => { if (a && v) o += String.fromCharCode(0xac00 + CHO.indexOf(a) * 588 + JUNG.indexOf(v) * 28 + (z ? JONG.indexOf(z) : 0)); else o += a + v + z; a = v = z = ''; };
  for (const c of k) {
    if (isV(c)) { if (z) { const t = split(z), last = t[t.length - 1]; z = t.length > 1 ? t[0] : ''; flush(); a = last; v = c; } else if (v) { if (JOIN[v + c]) v = JOIN[v + c]; else { flush(); v = c; } } else v = c; }
    else if (CHO.includes(c)) { if (!a && !v) a = c; else if (!v || !a) { flush(); a = c; } else if (!z) { if (JONG.includes(c)) z = c; else { flush(); a = c; } } else if (JOIN[z + c] && JONG.includes(JOIN[z + c])) z = JOIN[z + c]; else { flush(); a = c; } }
    else { flush(); o += c; }
  } flush(); return o;
}
