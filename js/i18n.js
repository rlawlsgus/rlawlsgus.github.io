// 저장: 보통은 localStorage, 막혀 있으면(미리보기 틀 안 등) 창 이름(window.name)에 적어 두어 새로고침해도 남아요.
const mem = (() => { try { return window.name.startsWith('pg:') ? JSON.parse(window.name.slice(3)) : {}; } catch { return {}; } })();
let canLS = false;
try { localStorage.setItem('pg.__t', '1'); localStorage.removeItem('pg.__t'); canLS = true; } catch {}
export const persist = {
  get(k, d) {
    if (canLS) { try { const v = localStorage.getItem('pg.' + k); if (v !== null) return JSON.parse(v); } catch {} }
    return k in mem ? mem[k] : d;
  },
  set(k, v) {
    if (canLS) { try { localStorage.setItem('pg.' + k, JSON.stringify(v)); } catch {} }
    mem[k] = v;
    try { const s = JSON.stringify(mem); if (s.length < 200000) window.name = 'pg:' + s; } catch {}
  }
};

// 언어: ?lang=en / ?lang=ko 가 우선, 그다음 방문자가 고른 언어, 없으면 영어가 기본이에요.
// (기본을 영어로 바꾸면서 저장 이름을 langPick 으로 새로 정했어요. 예전 저장값은 쓰지 않아요.)
const q = new URLSearchParams(location.search).get('lang');
const hq = (location.hash.match(/lang=(en|ko)/) || [])[1];
const saved = persist.get('langPick', null);
export const LANG = (q === 'en' || q === 'ko') ? q : hq ? hq : (saved === 'en' || saved === 'ko') ? saved : 'en';
document.documentElement.lang = LANG;
// L('한국어', 'English') → 지금 언어의 글
export const L = (ko, en) => (LANG === 'en' && en != null ? en : ko);
// 바꾸면 저장하고 새로고침. 주소에 ?lang= 이 있으면 그것만 바꿔요.
export function setLang(l) {
  persist.set('langPick', l);
  // 저장이 막힌 곳(미리보기 틀 등)에서도 되도록 주소 # 뒤에도 적어 두고 새로고침해요.
  if (q) { const u = new URL(location.href); u.searchParams.set('lang', l); location.replace(u.toString()); return; }
  const sec = location.hash.slice(1).split('&')[0];
  try { history.replaceState(null, '', '#' + (sec && !sec.startsWith('lang=') ? sec + '&' : '') + 'lang=' + l); } catch {}
  location.reload();
}

// content.js 의 항목마다 붙은 en: { ... } 을 영어일 때 덮어써요. 영어 칸이 없으면 한국어가 그대로 나와요.
export function localize(v) {
  if (Array.isArray(v)) return v.map(localize);
  if (!v || typeof v !== 'object') return v;
  const out = {};
  for (const [k, x] of Object.entries(v)) if (k !== 'en') out[k] = localize(x);
  if (LANG === 'en' && v.en && typeof v.en === 'object') for (const [k, x] of Object.entries(v.en)) if (x !== '' && x != null) out[k] = localize(x);
  return out;
}
