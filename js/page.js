// 시작 파일: 소개 패널을 먼저 그리고, 가능하면 3D 세계를 띄워요.
import RAW from '../content.js';
import { LANG, L, setLang, localize, persist } from './i18n.js';
import { renderPage, sectionHTML, fillRepos, esc, link } from './render.js';

const $ = s => document.querySelector(s);
const SITE = localize(RAW);

// index.html 의 고정 글: 영어일 때 data-en 값으로 바꿔요.
if (LANG === 'en') {
  document.querySelectorAll('[data-en]').forEach(el => { el.textContent = el.dataset.en; });
  document.querySelectorAll('[data-en-label]').forEach(el => el.setAttribute('aria-label', el.dataset.enLabel));
  document.querySelectorAll('[data-en-title]').forEach(el => { el.title = el.dataset.enTitle; });
}
{
  const nm = RAW.profile || {};
  document.title = LANG === 'en' ? `${nm.nameEn || nm.name || ''} · ${nm.name || ''}` : `${nm.name || ''} · ${nm.nameEn || ''}`;
  const d = document.querySelector('meta[name="description"]');
  if (d && LANG === 'en') d.content = `Homepage of ${nm.nameEn || nm.name || ''}. ${SITE.profile?.role || ''}. A small 3D world you can play with.`;
}
const langBtn = $('#btn-lang');
langBtn.textContent = LANG === 'en' ? '한국어' : 'EN';
langBtn.lang = LANG === 'en' ? 'ko' : 'en';
langBtn.title = LANG === 'en' ? '한국어로 보기' : 'View in English';
langBtn.addEventListener('click', () => setLang(LANG === 'en' ? 'ko' : 'en'));
const store = persist; // localStorage, 막혀 있으면 창 이름에 저장
const ICONS = {
  look: '<path d="M4.5 11a6.5 6.5 0 0 1 11.3-4.4M17.5 11a6.5 6.5 0 0 1-11.3 4.4"/><path d="M16.2 3.2v3.6h-3.6M5.8 18.8v-3.6h3.6"/>',
  ball: '<circle cx="11" cy="11" r="7.5"/><path d="M4 9.5c4 1.5 10 1.5 14 0M6 16c2-3 8-3 10 0"/>',
  brush: '<path d="M18.5 3.5 10 12M9.5 12.5c-2 0-3.5 1.4-3.5 3.3 0 1.2-.8 2.2-2 2.7 4 1 7.5-.6 7.5-3.8 0-.9-.6-1.7-2-2.2Z"/>',
  seed: '<path d="M11 19v-7M11 12c0-3.5 2.5-6 6.5-6 0 3.6-2.6 6-6.5 6ZM11 14.5c0-2.8-2-4.8-5.5-4.8 0 2.9 2.2 4.8 5.5 4.8Z"/>',
  play: '<path d="M8 5.5v11l9-5.5z"/>', pause: '<path d="M8 5v12M14 5v12"/>',
  fold: '<path d="M14 6 9 11l5 5"/>', unfold: '<path d="M9 6l5 5-5 5"/>',
  down: '<path d="M6 9l5 5 5-5"/>',
  enter: '<circle cx="11" cy="5.5" r="2.3"/><path d="M11 8.5v5.5M7.5 19.5l3.5-5.5 3.5 5.5M6.5 11.5h9"/>', up: '<path d="M6 14l5-5 5 5"/>'
};
const icon = n => `<svg viewBox="0 0 22 22" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n] || ICONS.look}</svg>`;

// ---- 1. 소개 ----
const P = SITE.profile || {};
const sections = SITE.sections || [];
const linksHTML = () => (SITE.links || []).map(l => `<li>${link(l.url, l.label)}</li>`).join('') + (P.email ? `<li>${link('mailto:' + P.email, P.email)}</li>` : '');
// 영어일 때는 영어 이름을 크게, 한국어 이름을 작게
const bigName = LANG === 'en' ? (P.nameEn || P.name) : P.name, smallName = LANG === 'en' ? (P.nameEn ? P.name : '') : P.nameEn;
$('#p-name').textContent = bigName || '';
$('#p-name-en').textContent = smallName || '';
$('#p-name-en').lang = LANG === 'en' ? 'ko' : 'en';
$('#p-role').textContent = P.role || '';
$('#p-tagline').textContent = P.tagline || '';
$('#p-links').innerHTML = linksHTML();
// 프로필 사진: 파일이 있을 때만 보여요
function showPhoto(img) {
  if (!img || !P.photo) return;
  img.alt = bigName || '';
  img.onload = () => { img.hidden = false; img.parentElement.classList.add('has-photo'); };
  img.onerror = () => { img.remove(); };
  img.src = P.photo;
}
showPhoto($('#p-photo'));
showPhoto($('#pg-photo'));
if (SITE.placeholder) $('#sample').hidden = false;

const tabs = $('#tabs'), body = $('#panel-body');
tabs.innerHTML = sections.map(s => `<button type="button" role="tab" id="tab-${esc(s.id)}" data-id="${esc(s.id)}" aria-selected="false">${esc(s.title)}</button>`).join('');
let world = null, current = null;
const mobile = () => matchMedia('(max-width: 760px)').matches;

function showSection(id, { fly = true, focus = false } = {}) {
  const s = sections.find(x => x.id === id) || sections[0];
  if (!s) return;
  current = s.id;
  tabs.querySelectorAll('[role=tab]').forEach(b => { const on = b.dataset.id === s.id; b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; });
  body.setAttribute('aria-labelledby', 'tab-' + s.id);
  body.innerHTML = `<h2 class="sr-only">${esc(s.title)}</h2>${sectionHTML(s.id, SITE)}`;
  body.scrollTop = 0;
  fillRepos(SITE, body);
  setPanel(true);
  if (fly) world?.focus(s.id);
  if (focus) body.focus({ preventScroll: true });
  try { const lt = location.hash.match(/lang=(en|ko)/); history.replaceState(null, '', '#' + s.id + (lt ? '&' + lt[0] : '')); } catch {}
}
tabs.addEventListener('click', e => { const b = e.target.closest('[role=tab]'); if (b) showSection(b.dataset.id); });
tabs.addEventListener('keydown', e => {
  if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
  const list = [...tabs.querySelectorAll('[role=tab]')], i = list.findIndex(b => b.dataset.id === current);
  const n = e.key === 'Home' ? 0 : e.key === 'End' ? list.length - 1 : (i + (e.key === 'ArrowRight' ? 1 : -1) + list.length) % list.length;
  showSection(list[n].dataset.id); list[n].focus(); e.preventDefault();
});

// 패널 펼치기/접기. 휴대폰에서는 아래에서 올라오는 시트가 돼요.
let panelOpen = !mobile();
const panel = $('#panel'), toggle = $('#panel-toggle');
function setPanel(open) {
  panelOpen = open;
  document.body.classList.toggle('panel-closed', !open);
  toggle.setAttribute('aria-expanded', String(open));
  toggle.title = open ? L('패널 접기', 'Collapse panel') : L('패널 펼치기', 'Expand panel');
  toggle.setAttribute('aria-label', toggle.title);
  toggle.innerHTML = icon(mobile() ? (open ? 'down' : 'up') : (open ? 'fold' : 'unfold'));
  syncInset();
}
function syncInset() { world?.setInset(panelOpen && !mobile() ? panel.offsetWidth + 24 : 0); layoutDock(); }

// 아래 도구 칸은 왼쪽 패널과 오른쪽 아래 시계 사이 빈자리에, 알림은 도구 칸(옵션 포함) 바로 위에 놓아요.
const dockEl = $('.dock'), clockEl = $('.clock-card');
function layoutDock() {
  if (!dockEl) return;
  const st = document.body.style, W = innerWidth, gap = 12;
  if (mobile()) { st.removeProperty('--dock-x'); st.removeProperty('--dock-max'); }
  else {
    const lb = gap + (panelOpen ? panel.offsetWidth : 56) + gap;
    const ck = clockEl && getComputedStyle(clockEl).visibility !== 'hidden' ? clockEl.getBoundingClientRect() : null;
    const rb = (ck && ck.width ? ck.left : W) - gap;
    const avail = Math.max(240, rb - lb);
    st.setProperty('--dock-max', avail + 'px');
    const w = Math.min(dockEl.offsetWidth, avail);
    let c = panelOpen ? (lb - gap + W) / 2 : W / 2;
    c = Math.max(lb + w / 2, Math.min(rb - w / 2, c));
    st.setProperty('--dock-x', Math.round(c) + 'px');
  }
  const r = dockEl.getBoundingClientRect();
  const shown = r.height > 0 && getComputedStyle(dockEl).visibility !== 'hidden';
  if (shown) st.setProperty('--toast-b', Math.round(innerHeight - r.top + 8) + 'px'); else st.removeProperty('--toast-b');
}
if (globalThis.ResizeObserver) { const ro = new ResizeObserver(() => layoutDock()); if (dockEl) ro.observe(dockEl); if (clockEl) ro.observe(clockEl); }
toggle.addEventListener('click', () => setPanel(!panelOpen));
$('.panel-head').addEventListener('click', e => { if (mobile() && !e.target.closest('button')) setPanel(!panelOpen); });
addEventListener('resize', () => setPanel(panelOpen));

const fromHash = decodeURIComponent(location.hash.slice(1).split('&')[0]);
showSection(sections.some(s => s.id === fromHash) ? fromHash : sections[0]?.id, { fly: false });
setPanel(mobile() ? !!sections.some(s => s.id === fromHash) : true);

// ---- 2. 설정 ----
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const autoLite = (navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 4 || matchMedia('(max-width: 600px)').matches;
const settings = { sound: store.get('sound', true), lite: store.get('lite', autoLite), off: store.get('off', false), calm };
function syncButtons() {
  const b = (id, on, label) => { const el = $(id); el.setAttribute('aria-pressed', String(on)); el.textContent = label; };
  b('#btn-sound', settings.sound, settings.sound ? L('소리 켜짐', 'Sound on') : L('소리 꺼짐', 'Sound off'));
  b('#btn-lite', settings.lite, settings.lite ? L('가벼운 화질', 'Light quality') : L('높은 화질', 'High quality'));
  b('#btn-3d', !settings.off, settings.off ? L('3D 켜기', 'Turn on 3D') : L('3D 끄기', 'Turn off 3D'));
}
syncButtons();
$('#btn-sound').addEventListener('click', () => { settings.sound = !settings.sound; store.set('sound', settings.sound); syncButtons(); });
$('#btn-lite').addEventListener('click', () => { store.set('lite', !settings.lite); location.reload(); });
$('#btn-3d').addEventListener('click', () => { store.set('off', !settings.off); location.reload(); });
$('#btn-home').addEventListener('click', () => world?.home());

// ---- 3. 세계와 화면을 잇는 부분 ----
const toastEl = $('#toast'), tipEl = $('#tip'), loadEl = $('#loading');
let toastT = 0;
const ui = {
  stage: $('#stage'), canvas: $('#world'), hud: $('#hud'),
  loading(text) { loadEl.hidden = !text; if (text) loadEl.querySelector('span').textContent = text; },
  toast(text) {
    clearTimeout(toastT);
    toastEl.textContent = text || '';
    if (text) layoutDock();
    toastEl.classList.toggle('show', !!text);
    if (text) toastT = setTimeout(() => toastEl.classList.remove('show'), 3800);
  },
  tip(text, x, y) {
    tipEl.hidden = !text;
    if (text) { tipEl.textContent = text; tipEl.style.transform = `translate(${x + 14}px, ${y + 16}px)`; }
  },
  label(text, onClick, cls = '') {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'label ' + cls; b.textContent = text;
    b.addEventListener('click', onClick);
    $('#labels').appendChild(b);
    return b;
  },
  openSection(id) { showSection(id, { fly: false }); },
  addTool(t, onClick) {
    const b = document.createElement('button');
    b.type = 'button'; b.dataset.tool = t.id; b.setAttribute('aria-pressed', 'false');
    b.title = (t.hint || t.name) + (t.key ? ` (${t.key})` : '');
    b.innerHTML = `${icon(t.icon)}<span>${esc(t.name)}</span>`;
    b.addEventListener('click', onClick);
    $('#tools').appendChild(b);
  },
  setTool(t) {
    document.querySelectorAll('#tools [data-tool]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.tool === t.id)));
    const box = $('#tool-options');
    box.replaceChildren(...(t.panel ? [t.panel] : []));
    box.hidden = !t.panel;
    document.body.dataset.tool = t.id;
    layoutDock();
  },
  setTime(h, playing) { clock.set(h, playing); },
  onTime(api) { clock.bind(api); }
};

// ---- 3-1. 시계: 바늘을 잡고 돌리면 세계의 시간이 바뀌어요 ----
// 분침 한 바퀴 = 1시간, 시침 한 바퀴 = 12시간. 계속 돌리면 다음 날로 넘어가요.
const clock = (() => {
  const el = $('#clock'), svg = el.querySelector('svg'), out = $('#time-out'), pb = $('#time-play');
  const NS = 'http://www.w3.org/2000/svg';
  const ticks = svg.querySelector('.ticks');
  for (let i = 0; i < 12; i++) {
    const l = document.createElementNS(NS, 'line'), a = i / 12 * Math.PI * 2, big = i % 3 === 0;
    const r1 = big ? 36 : 39, r2 = 43;
    l.setAttribute('x1', 50 + Math.sin(a) * r1); l.setAttribute('y1', 50 - Math.cos(a) * r1);
    l.setAttribute('x2', 50 + Math.sin(a) * r2); l.setAttribute('y2', 50 - Math.cos(a) * r2);
    l.setAttribute('class', big ? 'tick big' : 'tick');
    ticks.appendChild(l);
  }
  const hourEls = svg.querySelectorAll('.hour'), minEls = svg.querySelectorAll('.min');
  let h = 12, playing = true, api = null, drag = null;
  const fmt = v => {
    const hh = Math.floor(v) % 24, mm = Math.floor((v - Math.floor(v)) * 60 + 1e-6) % 60, h12 = hh % 12 || 12, m2 = String(mm).padStart(2, '0');
    return LANG === 'en' ? `${h12}:${m2} ${hh < 12 ? 'AM' : 'PM'}` : `${hh < 12 ? '오전' : '오후'} ${h12}:${m2}`;
  };
  function draw() {
    const m = (h % 1) * 360, hr = (h % 12) / 12 * 360;
    hourEls.forEach(e => e.setAttribute('transform', `rotate(${hr.toFixed(2)} 50 50)`));
    minEls.forEach(e => e.setAttribute('transform', `rotate(${m.toFixed(2)} 50 50)`));
    const t = fmt(h);
    if (t !== lastT) {
      lastT = t;
      out.textContent = t;
      el.setAttribute('aria-valuenow', h.toFixed(2));
      el.setAttribute('aria-valuetext', t);
      el.classList.toggle('pm', h >= 12);
    }
    if (playing !== lastP) {
      lastP = playing;
      pb.innerHTML = icon(playing ? 'pause' : 'play');
      pb.setAttribute('aria-label', playing ? L('시간 멈추기', 'Pause time') : L('시간 흐르게 하기', 'Let time flow'));
      pb.title = pb.getAttribute('aria-label');
    }
  }
  let lastT = '', lastP = null;
  const wrap = v => ((v % 24) + 24) % 24;
  function setTo(v) { h = wrap(v); draw(); api?.set(h); }
  // 화면 좌표 → 12시 방향에서 시계 방향 각도(라디안)
  function angle(ev) {
    const r = svg.getBoundingClientRect();
    return Math.atan2(ev.clientX - (r.left + r.width / 2), -(ev.clientY - (r.top + r.height / 2)));
  }
  el.addEventListener('pointerdown', ev => {
    if (ev.button > 0) return;
    const r = svg.getBoundingClientRect();
    let hand = ev.target.dataset?.hand;
    if (!hand) {
      // 바늘 밖을 잡으면: 바깥쪽은 분침, 안쪽은 시침
      const d = Math.hypot(ev.clientX - (r.left + r.width / 2), ev.clientY - (r.top + r.height / 2)) / (r.width / 2);
      hand = d > 0.62 ? 'min' : 'hour';
    }
    drag = { hand, a: angle(ev), id: ev.pointerId };
    el.classList.add('dragging', 'drag-' + hand);
    try { el.setPointerCapture(ev.pointerId); } catch {}
    el.focus({ preventScroll: true });
    ev.preventDefault();
  });
  el.addEventListener('pointermove', ev => {
    if (!drag || ev.pointerId !== drag.id) return;
    const a = angle(ev);
    let d = a - drag.a;
    if (d > Math.PI) d -= Math.PI * 2; else if (d < -Math.PI) d += Math.PI * 2;
    drag.a = a;
    setTo(h + d / (Math.PI * 2) * (drag.hand === 'min' ? 1 : 12));
  });
  const end = ev => { if (!drag || (ev && ev.pointerId !== drag.id)) return; el.classList.remove('dragging', 'drag-' + drag.hand); drag = null; };
  el.addEventListener('pointerup', end);
  el.addEventListener('pointercancel', end);
  el.addEventListener('keydown', e => {
    const step = { ArrowRight: 1 / 6, ArrowUp: 1 / 6, ArrowLeft: -1 / 6, ArrowDown: -1 / 6, PageUp: 1, PageDown: -1 }[e.key];
    if (step == null) return;
    setTo(h + step); e.preventDefault();
  });
  pb.addEventListener('click', () => api?.toggle());
  draw();
  return {
    set(v, p) { if (drag) { playing = p; return; } h = wrap(v); playing = p; draw(); },
    bind(a) { api = a; }
  };
})();

// ---- 4. 3D 세계 ----
function webglOK() {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; }
}
function no3d(msg) {
  document.body.classList.add('no3d');
  const page = $('#page');
  page.hidden = false;
  $('#pg-name').textContent = bigName || '';
  $('#pg-role').textContent = P.role || '';
  $('#pg-tagline').textContent = P.tagline || '';
  $('#pg-links').innerHTML = linksHTML();
  $('#hint3d').textContent = msg || '';
  renderPage(SITE, $('#content'));
  fillRepos(SITE, $('#content'));
}
if (settings.off) no3d(L('3D를 꺼 두었어요. 오른쪽 위 "3D 켜기"로 다시 켤 수 있어요.', '3D is turned off. Use “Turn on 3D” at the top right to bring it back.'));
else if (!webglOK()) no3d(L('이 브라우저에서는 3D를 그릴 수 없어서 글로만 보여드려요.', 'This browser can’t draw 3D, so here is the text version.'));
else {
  import('./world.js')
    .then(m => m.start({ SITE, settings, ui, store }))
    .then(w => { world = w; syncInset(); })
    .catch(err => { console.error(err); ui.loading(null); no3d(L('3D 세계를 불러오지 못해서 글로 보여드려요.', 'The 3D world couldn’t load, so here is the text version.')); });
}
