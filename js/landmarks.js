// 홈페이지 내용이 들어 있는 건물들. 실제로 있을 법한 모양으로 만들어요.
//  소개 = 집, 논문 = 도서관, 소식 = 신문 가판대, 이력 = 이정표, GitHub = 작업실
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/BufferGeometryUtils.js';
import { LANG } from './i18n.js';
import { rng, concreteTexture, FONT, fitText, wrapText } from './textures.js';

const DEG = Math.PI / 180;

// ===================================================================
//  질감 (이미지 파일 없이 캔버스로 그려요)
// ===================================================================
function canvas(w, h = w) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
// 한 장이 tw × th 미터를 덮고 반복되는 질감
function tiled(c, tw, th = tw) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(1 / tw, 1 / th); t.anisotropy = 8;
  return t;
}
function single(c) { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
const rgb = (r, g, b, a = 1) => `rgba(${r | 0},${g | 0},${b | 0},${a})`;
function speckle(g, w, h, r, n, alpha) {
  for (let i = 0; i < n; i++) { const d = r() < 0.5; g.fillStyle = d ? `rgba(0,0,0,${alpha * r()})` : `rgba(255,255,255,${alpha * r() * 0.7})`; g.fillRect(r() * w, r() * h, 1 + r() * 2, 1 + r() * 2); }
}
// 글씨가 들어간 질감. 글꼴이 늦게 도착하면 다시 그려요.
function textTex(w, h, draw) {
  const [c, g] = canvas(w, h), t = single(c);
  const paint = () => { g.clearRect(0, 0, w, h); draw(g, w, h); t.needsUpdate = true; };
  paint();
  document.fonts?.ready?.then(paint).catch(() => {});
  return t;
}

// 가로 판자 외벽 (밝은 크림색)
function sidingTex() {
  const S = 512, [c, g] = canvas(S), r = rng(31), n = 10, bh = S / n;
  for (let i = 0; i < n; i++) {
    const y = i * bh, v = (r() - 0.5) * 8;
    g.fillStyle = rgb(232 + v, 227 + v, 214 + v); g.fillRect(0, y, S, bh);
    const gr = g.createLinearGradient(0, y, 0, y + bh);
    gr.addColorStop(0, 'rgba(255,255,255,0.2)'); gr.addColorStop(0.7, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,0.2)');
    g.fillStyle = gr; g.fillRect(0, y, S, bh);
    g.fillStyle = 'rgba(50,46,40,0.55)'; g.fillRect(0, y + bh - 2, S, 2);
    for (let k = 0; k < 18; k++) { g.fillStyle = `rgba(90,80,60,${0.03 + r() * 0.04})`; g.fillRect(r() * S, y + 3 + r() * (bh - 6), 30 + r() * 140, 1); }
    g.fillStyle = 'rgba(0,0,0,0.2)'; g.fillRect(r() * S, y, 1.5, bh - 2);
  }
  return tiled(c, 1.6);
}
// 지붕 싱글. 세로줄(일정한 u)이 처마와 나란한 줄
function shingleTex(base = [64, 67, 73]) {
  const S = 512, [c, g] = canvas(S), r = rng(41), rows = 6, rw = S / rows;
  g.fillStyle = rgb(base[0] * 0.55, base[1] * 0.55, base[2] * 0.55); g.fillRect(0, 0, S, S);
  for (let i = 0; i < rows; i++) {
    const x0 = i * rw; let y = -r() * 40;
    while (y < S) {
      const h = 34 + r() * 44, v = (r() - 0.5) * 18;
      g.fillStyle = rgb(base[0] + v, base[1] + v, base[2] + v); g.fillRect(x0, y + 1.5, rw - 3, h - 3);
      const gr = g.createLinearGradient(x0, 0, x0 + rw, 0);
      gr.addColorStop(0, 'rgba(0,0,0,0.3)'); gr.addColorStop(0.8, 'rgba(255,255,255,0.05)'); gr.addColorStop(1, 'rgba(0,0,0,0.05)');
      g.fillStyle = gr; g.fillRect(x0, y + 1.5, rw - 3, h - 3);
      y += h;
    }
    g.fillStyle = 'rgba(0,0,0,0.55)'; g.fillRect(x0 + rw - 3, 0, 3, S);
  }
  speckle(g, S, S, r, 2500, 0.18);
  return tiled(c, 1.2);
}
// 붉은 벽돌
function brickTex() {
  const S = 512, [c, g] = canvas(S), r = rng(51), courses = 13, ch = S / courses, per = 5, bl = S / per;
  g.fillStyle = rgb(178, 172, 162); g.fillRect(0, 0, S, S);
  for (let i = 0; i < courses; i++) {
    const y = i * ch;
    for (let j = -1; j < per; j++) {
      const x = j * bl + (i % 2 ? bl / 2 : 0), v = (r() - 0.5) * 36, d = r() * 25;
      g.fillStyle = rgb(146 + v - d, 70 + v * 0.45 - d * 0.5, 52 + v * 0.35 - d * 0.4);
      g.fillRect(x + 2.5, y + 2.5, bl - 5, ch - 5);
    }
  }
  speckle(g, S, S, r, 3000, 0.25);
  return tiled(c, 1.0);
}
// 다듬은 석회암 블록
function ashlarTex() {
  const S = 512, [c, g] = canvas(S), r = rng(61), rows = 8, rh = S / rows;
  g.fillStyle = rgb(186, 178, 162); g.fillRect(0, 0, S, S);
  for (let i = 0; i < rows; i++) {
    const y = i * rh, off = r() * 100;
    let x = -off;
    while (x < S - off) {
      let w = 90 + r() * 120;
      if (x + w > S - off - 40) w = S - off - x;
      const v = (r() - 0.5) * 16;
      for (const sh of [0, S]) {
        g.fillStyle = rgb(214 + v, 205 + v, 186 + v); g.fillRect(x + sh + 1, y + 1, w - 2, rh - 2);
        const gr = g.createLinearGradient(0, y, 0, y + rh);
        gr.addColorStop(0, 'rgba(255,255,255,0.05)'); gr.addColorStop(1, 'rgba(0,0,0,0.05)');
        g.fillStyle = gr; g.fillRect(x + sh + 1, y + 1, w - 2, rh - 2);
      }
      x += w;
    }
  }
  speckle(g, S, S, r, 5000, 0.1);
  return tiled(c, 3.2);
}
// 둥근 잡석 (돌무더기, 디딤돌)
function rubbleTex() {
  const S = 256, [c, g] = canvas(S), r = rng(71);
  g.fillStyle = rgb(92, 88, 80); g.fillRect(0, 0, S, S);
  for (let i = 0; i < 70; i++) {
    const x = r() * S, y = r() * S, rx = 10 + r() * 22, ry = 8 + r() * 16, v = (r() - 0.5) * 40, a = r() * 3;
    for (const [ox, oy] of [[0, 0], [S, 0], [-S, 0], [0, S], [0, -S]]) {
      g.fillStyle = rgb(150 + v, 145 + v, 134 + v); g.beginPath(); g.ellipse(x + ox, y + oy, rx, ry, a, 0, 7); g.fill();
    }
  }
  speckle(g, S, S, r, 1500, 0.2);
  return tiled(c, 1.0);
}
// 나무결. horizontal 이면 결이 가로로 흘러요
function woodTex(base, { horizontal = true, plank = 0, tile = 1.2, seed = 81 } = {}) {
  const S = 512, [c, g] = canvas(S), r = rng(seed);
  g.fillStyle = rgb(...base); g.fillRect(0, 0, S, S);
  const line = (p, a, w) => { g.fillStyle = `rgba(40,24,10,${a})`; horizontal ? g.fillRect(0, p, S, w) : g.fillRect(p, 0, w, S); };
  for (let i = 0; i < 160; i++) line(r() * S, 0.03 + r() * 0.07, 0.6 + r() * 1.6);
  for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(255,240,210,${0.03 + r() * 0.05})`; const p = r() * S; horizontal ? g.fillRect(0, p, S, 1) : g.fillRect(p, 0, 1, S); }
  if (plank) {
    const n = Math.round(S / plank);
    for (let i = 0; i < n; i++) {
      const p = i * S / n, v = (r() - 0.5) * 0.12;
      g.fillStyle = v > 0 ? `rgba(255,255,255,${v})` : `rgba(0,0,0,${-v})`;
      horizontal ? g.fillRect(0, p, S, S / n) : g.fillRect(p, 0, S / n, S);
      g.fillStyle = 'rgba(20,12,6,0.55)'; horizontal ? g.fillRect(0, p, S, 2) : g.fillRect(p, 0, 2, S);
    }
  }
  return tiled(c, tile);
}
// 세로 판자에 덧댄 띠 (작업실 외벽)
function battenTex() {
  const S = 512, [c, g] = canvas(S), r = rng(91), n = 6, bw = S / n;
  g.fillStyle = rgb(74, 58, 46); g.fillRect(0, 0, S, S);
  for (let i = 0; i < 180; i++) { g.fillStyle = `rgba(20,12,6,${0.05 + r() * 0.1})`; g.fillRect(r() * S, 0, 1 + r(), S); }
  for (let i = 0; i <= n; i++) {
    const x = i * bw;
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(x - 9, 0, 3, S);
    g.fillStyle = rgb(84, 66, 52); g.fillRect(x - 6, 0, 12, S);
    g.fillStyle = 'rgba(255,240,220,0.1)'; g.fillRect(x - 6, 0, 2, S);
    g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(x + 6, 0, 3, S);
  }
  return tiled(c, 1.2);
}
// 골함석. 골은 경사 방향(일정한 v 줄)
function corrugatedTex() {
  const S = 256, [c, g] = canvas(S), r = rng(101), n = 12;
  for (let y = 0; y < S; y++) {
    const s = Math.sin(y / S * n * Math.PI * 2), v = 150 + s * 38;
    g.fillStyle = rgb(v * 0.92, v * 0.95, v); g.fillRect(0, y, S, 1);
  }
  for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(110,80,50,${r() * 0.08})`; g.fillRect(r() * S, r() * S, 40 + r() * 120, 2 + r() * 8); }
  return tiled(c, 0.9);
}
// 녹청 동판 지붕 (도서관). 이음매는 경사 방향
function seamTex() {
  const S = 256, [c, g] = canvas(S), r = rng(111), n = 4;
  g.fillStyle = rgb(98, 140, 124); g.fillRect(0, 0, S, S);
  for (let i = 0; i < 60; i++) { const v = (r() - 0.5) * 30; g.fillStyle = rgb(98 + v, 140 + v, 124 + v, 0.5); g.fillRect(0, r() * S, S, 4 + r() * 20); }
  for (let i = 0; i < 200; i++) { g.fillStyle = `rgba(40,70,60,${r() * 0.15})`; g.fillRect(r() * S, r() * S, 20 + r() * 80, 1); }
  for (let i = 0; i < n; i++) { const y = i * S / n; g.fillStyle = 'rgba(255,255,255,0.25)'; g.fillRect(0, y, S, 2); g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(0, y + 2, S, 3); }
  return tiled(c, 1.6);
}
// 칠한 철판 (가판대)
function paintedPanelTex(base) {
  const S = 256, [c, g] = canvas(S), r = rng(121);
  g.fillStyle = rgb(...base); g.fillRect(0, 0, S, S);
  speckle(g, S, S, r, 1200, 0.08);
  g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(0, 0, 3, S); g.fillRect(0, 0, S, 3);
  g.fillStyle = 'rgba(255,255,255,0.12)'; g.fillRect(3, 3, 2, S); g.fillRect(3, 3, S, 2);
  g.fillStyle = 'rgba(0,0,0,0.25)';
  for (const y of [14, S / 2, S - 14]) for (const x of [14, S - 14]) { g.beginPath(); g.arc(x, y, 3, 0, 7); g.fill(); }
  return tiled(c, 0.8);
}
// 줄무늬 차양
function awningTex() {
  const S = 128, [c, g] = canvas(S);
  g.fillStyle = rgb(36, 92, 70); g.fillRect(0, 0, S / 2, S);
  g.fillStyle = rgb(236, 230, 214); g.fillRect(S / 2, 0, S / 2, S);
  return tiled(c, 0.36);
}
// ---- 창 안쪽 방 그림 (뒷벽 한 장: 아래가 바닥, 위가 천장) ----
// 창 유리는 이 그림을 "깊이가 있는 방"으로 보여줘요 (interiorGlass 참고).
function shade(g, x, y, w, h, top, bottom) { const gr = g.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, top); gr.addColorStop(1, bottom); g.fillStyle = gr; g.fillRect(x, y, w, h); }
function softGlow(g, x, y, r, col) { const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); }
function books(g, r, x0, x1, base, hMin, hMax, pal) {
  let x = x0;
  while (x < x1 - 4) {
    const w = 5 + r() * 7, h = hMin + r() * (hMax - hMin), col = pal[(r() * pal.length) | 0], v = (r() - 0.5) * 24;
    if (r() < 0.07) { x += 6 + r() * 8; continue; }
    const lean = r() < 0.06 ? (r() - 0.5) * 0.25 : 0;
    g.save(); g.translate(x, base); g.rotate(lean);
    shade(g, 0, -h, w - 1, h, rgb(col[0] + v + 12, col[1] + v + 12, col[2] + v + 12), rgb(col[0] + v - 14, col[1] + v - 14, col[2] + v - 14));
    g.fillStyle = 'rgba(255,236,190,0.28)'; g.fillRect(1, -h + 5, w - 3, 1.5); g.fillRect(1, -h + 10, w - 3, 1);
    g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(w - 2, -h, 1, h);
    g.restore(); x += w;
  }
}
const BOOKS = [[122, 38, 34], [40, 68, 54], [34, 48, 82], [168, 128, 58], [206, 192, 166], [92, 38, 48], [58, 88, 98], [138, 88, 48], [60, 52, 46]];
// 집: 거실 (징두리 판벽, 액자, 소파, 스탠드, 책장)
function roomTex() {
  const S = 512, [c, g] = canvas(S), r = rng(131);
  shade(g, 0, 0, S, S, rgb(214, 196, 168), rgb(190, 168, 136));
  for (let x = 0; x < S; x += 16) { g.fillStyle = 'rgba(120,90,60,0.06)'; g.fillRect(x, 0, 7, S * 0.7); }
  // 징두리 판벽과 걸레받이
  const wy = S * 0.68; shade(g, 0, wy, S, S - wy, rgb(236, 232, 222), rgb(214, 208, 196));
  g.fillStyle = rgb(250, 248, 242); g.fillRect(0, wy - 6, S, 8);
  for (let x = 14; x < S; x += 84) { g.strokeStyle = 'rgba(0,0,0,0.12)'; g.lineWidth = 2; g.strokeRect(x, wy + 18, 66, S - wy - 46); g.strokeStyle = 'rgba(255,255,255,0.5)'; g.strokeRect(x + 2, wy + 20, 66, S - wy - 46); }
  g.fillStyle = rgb(120, 92, 70); g.fillRect(0, S - 14, S, 14);
  // 왼쪽 책장
  shade(g, 18, S * 0.18, 120, S * 0.82 - 14, rgb(92, 64, 44), rgb(70, 48, 32));
  for (let i = 0; i < 5; i++) { const y = S * 0.22 + i * 70; g.fillStyle = rgb(44, 30, 20); g.fillRect(26, y, 104, 58); books(g, r, 28, 128, y + 58, 34, 52, BOOKS); g.fillStyle = rgb(110, 80, 56); g.fillRect(22, y + 58, 112, 6); }
  // 액자 (추상 풍경)
  const fx = 196, fy = 120, fw = 170, fh = 116;
  g.fillStyle = 'rgba(0,0,0,0.18)'; g.fillRect(fx + 6, fy + 8, fw, fh);
  g.fillStyle = rgb(40, 34, 30); g.fillRect(fx - 8, fy - 8, fw + 16, fh + 16);
  g.fillStyle = rgb(240, 236, 226); g.fillRect(fx, fy, fw, fh);
  shade(g, fx + 14, fy + 14, fw - 28, fh - 28, rgb(198, 132, 92), rgb(96, 118, 130));
  g.fillStyle = 'rgba(40,58,70,0.65)'; g.beginPath(); g.moveTo(fx + 14, fy + fh - 14); g.lineTo(fx + 70, fy + 58); g.lineTo(fx + 110, fy + 78); g.lineTo(fx + fw - 14, fy + 52); g.lineTo(fx + fw - 14, fy + fh - 14); g.fill();
  // 소파
  const sy = S * 0.66;
  shade(g, 170, sy, 240, 70, rgb(66, 88, 78), rgb(46, 64, 56));
  shade(g, 160, sy + 52, 260, 80, rgb(58, 80, 70), rgb(38, 54, 48));
  for (const x of [196, 274, 352]) { shade(g, x - 30, sy + 22, 64, 44, rgb(212, 186, 140), rgb(178, 150, 108)); }
  g.fillStyle = rgb(30, 24, 20); g.fillRect(176, sy + 132, 8, 18); g.fillRect(396, sy + 132, 8, 18);
  // 스탠드와 불빛
  g.fillStyle = rgb(44, 40, 36); g.fillRect(452, 150, 4, S - 164); g.fillRect(436, S - 18, 36, 6);
  softGlow(g, 454, 150, 150, 'rgba(255,214,150,0.55)');
  shade(g, 430, 112, 48, 40, rgb(252, 236, 204), rgb(226, 196, 150));
  // 화분
  g.fillStyle = rgb(150, 92, 66); g.fillRect(470, S - 70, 30, 56);
  for (let i = 0; i < 14; i++) { g.fillStyle = `rgba(${50 + r() * 30},${90 + r() * 40},${50 + r() * 20},0.9)`; g.beginPath(); g.ellipse(485 + (r() - 0.5) * 40, S - 90 - r() * 60, 7, 18, (r() - 0.5) * 1.6, 0, 7); g.fill(); }
  speckle(g, S, S, r, 1500, 0.05);
  return single(c);
}
// 도서관: 높은 책장, 사다리, 독서등
function shelfTex() {
  const S = 512, [c, g] = canvas(S), r = rng(141);
  shade(g, 0, 0, S, S, rgb(84, 58, 40), rgb(58, 38, 26));
  for (const [x0, x1] of [[10, 246], [266, 502]]) {
    for (let i = 0; i < 7; i++) {
      const y = 22 + i * 66;
      shade(g, x0 + 6, y, x1 - x0 - 12, 60, rgb(36, 24, 16), rgb(26, 17, 11));
      books(g, r, x0 + 8, x1 - 8, y + 60, 36, 54, BOOKS);
      shade(g, x0, y + 60, x1 - x0, 7, rgb(120, 84, 56), rgb(84, 58, 38));
    }
    shade(g, x0, 0, 8, S, rgb(110, 76, 50), rgb(78, 52, 34)); shade(g, x1 - 8, 0, 8, S, rgb(110, 76, 50), rgb(78, 52, 34));
  }
  shade(g, 246, 0, 20, S, rgb(70, 48, 32), rgb(52, 34, 22));
  // 사다리
  g.save(); g.translate(330, 0); g.rotate(-0.12);
  g.fillStyle = rgb(146, 108, 70); g.fillRect(0, 20, 7, S); g.fillRect(52, 20, 7, S);
  for (let y = 50; y < S; y += 44) g.fillRect(0, y, 59, 6);
  g.restore();
  // 독서등 불빛
  for (const [x, y] of [[128, 150], [384, 290], [120, 420]]) softGlow(g, x, y, 130, 'rgba(255,206,130,0.35)');
  const v = g.createLinearGradient(0, 0, 0, S); v.addColorStop(0, 'rgba(0,0,0,0.25)'); v.addColorStop(0.5, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.3)');
  g.fillStyle = v; g.fillRect(0, 0, S, S);
  speckle(g, S, S, r, 1200, 0.05);
  return single(c);
}
// 가판대: 칸 선반에 잡지, 음료, 과자
function stallTex() {
  const S = 512, [c, g] = canvas(S), r = rng(151);
  shade(g, 0, 0, S, S, rgb(226, 222, 212), rgb(200, 194, 182));
  for (let i = 0; i < 5; i++) {
    const y = 30 + i * 96;
    shade(g, 12, y, S - 24, 84, rgb(242, 240, 234), rgb(214, 210, 200));
    let x = 20;
    while (x < S - 40) {
      const kind = r();
      if (kind < 0.45) { // 잡지 (기울여 세움)
        const w = 34 + r() * 12, h = 60 + r() * 14, hue = (r() * 360) | 0;
        shade(g, x, y + 84 - h, w, h, `hsl(${hue},45%,58%)`, `hsl(${hue},40%,38%)`);
        g.fillStyle = 'rgba(255,255,255,0.85)'; g.fillRect(x + 4, y + 84 - h + 6, w - 8, 7);
        g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(x + 4, y + 84 - h + 18, w - 14, 3);
        x += w + 4;
      } else if (kind < 0.75) { // 병
        for (let j = 0; j < 3; j++) { const hue = [8, 120, 210, 40][(r() * 4) | 0]; shade(g, x, y + 34, 14, 50, `hsl(${hue},55%,48%)`, `hsl(${hue},50%,30%)`); g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(x + 3, y + 40, 2, 38); g.fillStyle = rgb(240, 240, 236); g.fillRect(x, y + 50, 14, 10); x += 17; }
        x += 6;
      } else { // 과자 봉지
        const w = 30 + r() * 10, hue = (r() * 360) | 0;
        shade(g, x, y + 30, w, 54, `hsl(${hue},60%,62%)`, `hsl(${hue},55%,44%)`);
        g.fillStyle = 'rgba(255,255,255,0.4)'; g.fillRect(x + 4, y + 34, w - 8, 3);
        x += w + 5;
      }
    }
    shade(g, 8, y + 84, S - 16, 8, rgb(150, 150, 146), rgb(110, 110, 106));
  }
  speckle(g, S, S, r, 900, 0.04);
  return single(c);
}
// 작업실: 합판 벽, 공구 걸이, 선반
function shopTex() {
  const S = 512, [c, g] = canvas(S), r = rng(171);
  shade(g, 0, 0, S, S, rgb(206, 170, 122), rgb(176, 138, 94));
  for (let x = 0; x < S; x += 128) { g.fillStyle = 'rgba(70,46,24,0.35)'; g.fillRect(x, 0, 2, S); }
  for (let i = 0; i < 60; i++) { g.strokeStyle = `rgba(120,80,40,${0.05 + r() * 0.08})`; g.beginPath(); const y = r() * S; g.moveTo(0, y); g.bezierCurveTo(S / 3, y + (r() - 0.5) * 20, S * 2 / 3, y + (r() - 0.5) * 20, S, y + (r() - 0.5) * 10); g.stroke(); }
  // 공구 걸이판
  shade(g, 60, 150, 260, 130, rgb(198, 168, 128), rgb(176, 146, 108));
  g.fillStyle = 'rgba(60,40,20,0.5)'; for (let x = 70; x < 315; x += 12) for (let y = 160; y < 275; y += 12) g.fillRect(x, y, 2, 2);
  g.fillStyle = rgb(70, 72, 78); g.fillRect(90, 170, 8, 80); g.fillRect(80, 166, 28, 14);
  g.fillStyle = rgb(190, 60, 44); g.fillRect(150, 190, 12, 70); g.fillStyle = rgb(150, 154, 160); g.fillRect(153, 166, 6, 26);
  g.strokeStyle = rgb(150, 154, 160); g.lineWidth = 6; g.beginPath(); g.arc(230, 200, 18, 0, 7); g.stroke();
  g.fillStyle = rgb(230, 180, 50); g.beginPath(); g.arc(285, 236, 22, 0, 7); g.fill(); g.fillStyle = rgb(40, 40, 40); g.beginPath(); g.arc(285, 236, 8, 0, 7); g.fill();
  // 작업대
  shade(g, 30, 330, 380, 16, rgb(150, 108, 70), rgb(110, 78, 50));
  g.fillStyle = rgb(70, 50, 34); g.fillRect(44, 346, 10, S - 346); g.fillRect(386, 346, 10, S - 346);
  shade(g, 220, 250, 120, 78, rgb(30, 34, 40), rgb(18, 20, 24)); g.fillStyle = rgb(60, 130, 200); g.fillRect(228, 258, 104, 60);
  // 오른쪽 선반
  for (let i = 0; i < 4; i++) { const y = 120 + i * 90; shade(g, 430, y, 76, 6, rgb(120, 86, 56), rgb(90, 62, 40)); for (let j = 0; j < 3; j++) { const hue = [8, 210, 44][j]; shade(g, 436 + j * 23, y - 32, 20, 32, `hsl(${hue},50%,50%)`, `hsl(${hue},45%,32%)`); } }
  softGlow(g, 200, 60, 260, 'rgba(255,224,170,0.35)');
  speckle(g, S, S, r, 1500, 0.05);
  return single(c);
}
// 신문 한 면
function newspaperTex() {
  const [c, g] = canvas(256, 192), r = rng(161);
  g.fillStyle = rgb(232, 228, 216); g.fillRect(0, 0, 256, 192);
  g.fillStyle = rgb(40, 40, 40); g.fillRect(14, 12, 228, 18);
  g.fillStyle = rgb(80, 80, 80);
  for (let col = 0; col < 3; col++) for (let y = 44; y < 182; y += 7) g.fillRect(14 + col * 78, y, 66 - r() * 10, 3);
  g.fillStyle = rgb(150, 150, 140); g.fillRect(96, 44, 66, 48);
  return single(c);
}
// 잡지 표지 여러 장
function magazinesTex() {
  const [c, g] = canvas(256, 256), r = rng(171);
  g.fillStyle = rgb(40, 40, 40); g.fillRect(0, 0, 256, 256);
  for (let row = 0; row < 3; row++) for (let i = 0; i < 4; i++) {
    const x = 6 + i * 62, y = 6 + row * 84, hue = r() * 360;
    g.fillStyle = `hsl(${hue},${45 + r() * 35}%,${45 + r() * 20}%)`; g.fillRect(x, y, 56, 76);
    g.fillStyle = 'rgba(255,255,255,0.85)'; g.fillRect(x + 5, y + 6, 46, 9);
    g.fillStyle = `hsla(${hue + 160},40%,30%,0.7)`; g.beginPath(); g.ellipse(x + 28, y + 46, 16, 20, 0, 0, 7); g.fill();
  }
  return single(c);
}
// 타공판과 걸린 공구
function pegboardTex() {
  const [c, g] = canvas(512, 240), r = rng(181);
  g.fillStyle = rgb(176, 138, 96); g.fillRect(0, 0, 512, 240);
  speckle(g, 512, 240, r, 1500, 0.1);
  g.fillStyle = 'rgba(40,24,10,0.6)';
  for (let y = 8; y < 240; y += 14) for (let x = 8; x < 512; x += 14) { g.beginPath(); g.arc(x, y, 2, 0, 7); g.fill(); }
  const fill = (col, f) => { g.fillStyle = col; g.beginPath(); f(); g.fill(); };
  // 망치, 드라이버, 스패너, 줄자, 톱
  fill('#6b4a2e', () => g.rect(52, 60, 14, 130)); fill('#3a3d42', () => g.rect(34, 44, 50, 20));
  fill('#c23b2a', () => g.rect(118, 110, 16, 70)); fill('#9aa0a6', () => g.rect(123, 40, 6, 72));
  fill('#2c5a8a', () => g.rect(160, 120, 16, 64)); fill('#9aa0a6', () => g.rect(165, 50, 6, 72));
  fill('#9aa0a6', () => { g.arc(240, 64, 20, 0, 7); }); fill('#b08a62', () => { g.arc(240, 64, 9, 0, 7); }); fill('#9aa0a6', () => g.rect(233, 80, 14, 110));
  fill('#e0b23c', () => { g.arc(300, 150, 30, 0, 7); }); fill('#2a2a2a', () => { g.arc(300, 150, 12, 0, 7); });
  fill('#b8bcc0', () => { g.moveTo(360, 50); g.lineTo(480, 50); g.lineTo(480, 82); g.lineTo(380, 96); g.closePath(); }); fill('#6b4a2e', () => g.rect(470, 44, 26, 58));
  fill('#3a3d42', () => g.rect(360, 140, 120, 8)); fill('#3a3d42', () => g.rect(360, 170, 90, 8));
  return single(c);
}

// ===================================================================
//  재질
// ===================================================================
let M = null;
function mats() {
  if (M) return M;
  const std = (o) => new THREE.MeshStandardMaterial(o);
  const conc = concreteTexture(256, 190); conc.repeat.set(0.5, 0.5);
  const stoneMap = concreteTexture(256, 228); stoneMap.repeat.set(0.35, 0.35);
  const glow = (map, room) => interiorGlass(map, room);
  M = {
    concrete: std({ map: conc, roughness: 0.92 }),
    siding: std({ map: sidingTex(), roughness: 0.8 }),
    shingle: std({ map: shingleTex(), roughness: 0.85 }),
    brick: std({ map: brickTex(), roughness: 0.9 }),
    ashlar: std({ map: ashlarTex(), color: 0xd8d0c0, roughness: 0.88 }),
    ashlarLight: std({ map: stoneMap, color: 0xd9cfbc, roughness: 0.82 }),
    rubble: std({ map: rubbleTex(), roughness: 0.95 }),
    copper: std({ map: seamTex(), roughness: 0.6, metalness: 0.25 }),
    trim: std({ color: 0xf1ede4, roughness: 0.6 }),
    frame: std({ color: 0x23262a, roughness: 0.45, metalness: 0.4 }),
    bronze: std({ color: 0x3b3026, roughness: 0.4, metalness: 0.6 }),
    brass: std({ color: 0xb89650, roughness: 0.3, metalness: 0.9 }),
    steel: std({ color: 0x2e3135, roughness: 0.4, metalness: 0.7 }),
    galv: std({ color: 0xa8adb2, roughness: 0.35, metalness: 0.8 }),
    door: std({ map: woodTex([46, 70, 72], { horizontal: false, tile: 1.0, seed: 82 }), roughness: 0.55 }),
    darkWood: std({ map: woodTex([84, 56, 36], { horizontal: false, tile: 1.4, seed: 83 }), roughness: 0.6 }),
    deck: std({ map: woodTex([150, 112, 76], { horizontal: false, plank: 64, tile: 1.0, seed: 84 }), roughness: 0.75 }),
    signWood: std({ map: woodTex([196, 158, 108], { horizontal: true, tile: 1.6, seed: 85 }), roughness: 0.7 }),
    post: std({ map: woodTex([96, 70, 48], { horizontal: false, tile: 1.2, seed: 86 }), roughness: 0.8 }),
    crate: std({ map: woodTex([176, 140, 96], { horizontal: true, plank: 85, tile: 0.6, seed: 87 }), roughness: 0.8 }),
    plywood: std({ map: woodTex([196, 162, 118], { horizontal: true, tile: 1.6, seed: 88 }), roughness: 0.8 }),
    plyLit: null,
    batten: std({ map: battenTex(), roughness: 0.85 }),
    corrugated: std({ map: corrugatedTex(), color: 0xa4a9ae, roughness: 0.65, metalness: 0.15 }),
    kiosk: std({ map: paintedPanelTex([38, 78, 62]), roughness: 0.5, metalness: 0.3 }),
    kioskTrim: std({ color: 0xe8e0cc, roughness: 0.55 }),
    awning: std({ map: awningTex(), roughness: 0.9, side: THREE.DoubleSide }),
    paper: std({ color: 0xe6e1d3, roughness: 0.95 }),
    newspaper: std({ map: newspaperTex(), roughness: 0.95 }),
    magazines: std({ map: magazinesTex(), roughness: 0.7 }),
    peg: std({ map: pegboardTex(), roughness: 0.85 }),
    leaf: std({ color: 0x47662f, roughness: 0.9, flatShading: true }),
    clay: std({ color: 0xa25a3a, roughness: 0.85 }),
    cans: [0x9c3b2e, 0x2f5d7c, 0xc9a640].map(c => std({ color: c, roughness: 0.45, metalness: 0.4 })),
    roomGlass: glow(roomTex(), { depth: 3.0, side: 1.1, below: 0.95, above: 0.75, wall: [0.8, 0.72, 0.6], floor: [0.42, 0.28, 0.17], ceil: [0.86, 0.83, 0.78], light: [1.0, 0.82, 0.6] }),
    shelfGlass: glow(shelfTex(), { depth: 2.2, side: 0.8, below: 0.7, above: 0.9, wall: [0.3, 0.2, 0.13], floor: [0.36, 0.22, 0.13], ceil: [0.72, 0.66, 0.58], light: [1.0, 0.78, 0.5] }),
    stallGlass: glow(stallTex(), { depth: 0.45, side: 0.05, below: 0.05, above: 0.05, wall: [0.78, 0.76, 0.72], floor: [0.6, 0.58, 0.55], ceil: [0.85, 0.84, 0.8], light: [1.0, 0.92, 0.78] }),
    shopGlass: glow(shopTex(), { depth: 2.6, side: 1.0, below: 1.1, above: 1.1, wall: [0.62, 0.48, 0.32], floor: [0.55, 0.55, 0.53], ceil: [0.66, 0.52, 0.36], light: [1.0, 0.85, 0.62], plain: true }),
    lamp: std({ color: 0xfff0d2, roughness: 0.4, emissive: 0xffc27a, emissiveIntensity: 0 }),
    black: std({ color: 0x111214, roughness: 0.5 })
  };
  M.plyLit = std({ map: M.plywood.map, roughness: 0.8, emissive: 0x6e4c2a, emissiveMap: M.plywood.map, emissiveIntensity: 0 });
  for (const k of ['roomGlass', 'shelfGlass', 'stallGlass', 'shopGlass']) M[k].userData.noShadow = true;
  return M;
}

// ===================================================================
//  창 유리: 유리 뒤에 실제 방이 있는 것처럼 보여요 (interior mapping)
//  - 유리 판의 UV 정수 부분에 창 크기(cm)를, 소수 부분에 창 안 위치(0..1)를 넣어 둬요.
//  - 조각 셰이더가 보는 방향으로 방 상자(뒷벽, 옆벽, 바닥, 천장)를 찾아 그 면을 그려요.
//  - 유리 자체는 하늘을 비추는 반사(환경맵)를 그대로 써요. 밤에는 방 불빛이 밝아져요.
// ===================================================================
function glassGeo(w, h) {
  const g = new THREE.PlaneGeometry(w, h), uv = g.attributes.uv, W = Math.round(w * 100), H = Math.round(h * 100);
  for (let i = 0; i < uv.count; i++) uv.setXY(i, W + 0.001 + 0.998 * uv.getX(i), H + 0.001 + 0.998 * uv.getY(i));
  return g;
}
const INTERIOR_GLSL = /* glsl */`
uniform sampler2D uBack; uniform float uDepth, uSide, uBelow, uAbove, uDay, uPlain; uniform vec3 uWallC, uFloorC, uCeilC, uLightC;
vec3 roomColor(vec2 uvRaw, vec3 vpos, vec3 N) {
  vec2 sz = floor(uvRaw) / 100.0, st = clamp((fract(uvRaw) - 0.001) / 0.998, 0.0, 1.0);
  vec3 q0 = dFdx(vpos), q1 = dFdy(vpos); vec2 s0 = dFdx(uvRaw), s1 = dFdy(uvRaw);
  vec3 q1p = cross(q1, N), q0p = cross(N, q0);
  vec3 T = normalize(q1p * s0.x + q0p * s1.x + 1e-9), B = normalize(q1p * s0.y + q0p * s1.y + 1e-9);
  vec3 rd = normalize(vpos);
  vec3 r = vec3(dot(rd, T), dot(rd, B), min(dot(rd, N), -0.03));
  vec3 p0 = vec3(st * sz, 0.0);
  vec3 mn = vec3(-uSide, -uBelow, -uDepth), mx = vec3(sz.x + uSide, sz.y + uAbove, 0.0);
  vec3 tt = vec3(
    abs(r.x) < 1e-4 ? 1e9 : ((r.x > 0.0 ? mx.x : mn.x) - p0.x) / r.x,
    abs(r.y) < 1e-4 ? 1e9 : ((r.y > 0.0 ? mx.y : mn.y) - p0.y) / r.y,
    (mn.z - p0.z) / r.z);
  float t = min(tt.x, min(tt.y, tt.z));
  vec3 h = p0 + r * t;
  vec3 col; vec3 edge = min(h - mn, mx - h);
  if (t == tt.z) {
    vec2 buv = vec2((h.x - mn.x) / (mx.x - mn.x), (h.y - mn.y) / (mx.y - mn.y));
    col = texture2D(uBack, buv).rgb; edge.z = 9.0;
  } else if (t == tt.y) {
    if (r.y < 0.0) { float pl = fract(h.x / 0.16); col = uFloorC * (0.86 + 0.1 * sin(floor(h.x / 0.16) * 12.9898)) * mix(0.7, 1.0, smoothstep(0.0, 0.04, pl) * smoothstep(1.0, 0.96, pl)); if (uPlain > 0.5) col = uFloorC; }
    else col = uCeilC;
    edge.y = 9.0;
  } else { col = uWallC; edge.x = 9.0; }
  float d = min(edge.x, min(edge.y, edge.z));
  float ao = mix(0.55, 1.0, smoothstep(0.0, 0.45, d));
  vec3 L = vec3((mn.x + mx.x) * 0.5, mx.y - 0.25, mn.z * 0.45);
  float lit = 0.45 + 0.9 / (1.0 + dot(h - L, h - L) * 0.35);
  float deep = mix(1.0, 0.72, clamp(-h.z / max(uDepth, 0.01), 0.0, 1.0));
  vec2 fe = min(st, 1.0 - st) * sz;
  float frame = mix(0.55, 1.0, smoothstep(0.0, 0.09, min(fe.x, fe.y)));
  return col * uLightC * lit * ao * deep * frame;
}
`;
function interiorGlass(map, o) {
  const m = new THREE.MeshStandardMaterial({ color: 0x0c0f12, roughness: 0.05, metalness: 0.1, emissive: 0xffffff, emissiveIntensity: 0 });
  m.defines = { USE_UV: '' };
  const u = {
    uBack: { value: map }, uDepth: { value: o.depth }, uSide: { value: o.side }, uBelow: { value: o.below }, uAbove: { value: o.above },
    uDay: { value: 0.42 }, uPlain: { value: o.plain ? 1 : 0 },
    uWallC: { value: new THREE.Color(...o.wall) }, uFloorC: { value: new THREE.Color(...o.floor) }, uCeilC: { value: new THREE.Color(...o.ceil) }, uLightC: { value: new THREE.Color(...o.light) }
  };
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\n' + INTERIOR_GLSL)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance = roomColor(vUv, -vViewPosition, normalize(normal)) * (uDay + totalEmissiveRadiance.r);');
  };
  m.customProgramCacheKey = () => 'interiorGlass1';
  return m;
}

// ===================================================================
//  도형 도구
// ===================================================================
// 질감이 미터 단위로 맞도록 UV 를 늘린 상자. raw 이면 면마다 0..1
function boxGeo(w, h, d, raw = false) {
  const g = new THREE.BoxGeometry(w, h, d);
  if (!raw) {
    const uv = g.attributes.uv, sz = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
    for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) { const i = f * 4 + k; uv.setXY(i, uv.getX(i) * sz[f][0], uv.getY(i) * sz[f][1]); }
  }
  return g;
}
function cylGeo(rt, rb, h, seg = 16) {
  const g = new THREE.CylinderGeometry(rt, rb, h, seg);
  const uv = g.attributes.uv, cu = Math.PI * 2 * Math.max(rt, rb);
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * cu, uv.getY(i) * h);
  return g;
}
// 다각형 판 (벽, 박공). pts 는 [x,y] 목록, holes 는 {x(가운데), y(아래), w, h}
function slabGeo(pts, depth, holes = []) {
  // 바닥에 닿는 구멍(문, 셔터)은 구멍이 아니라 외곽선의 홈으로 만들어요.
  // 구멍으로 파면 문턱 자리에 얇은 면이 남아 건물 바닥과 겹쳐 깜빡여요.
  const notches = holes.filter(o => o.y <= 1e-3).sort((a, b) => a.x - b.x);
  if (notches.length && pts[0][1] === 0 && pts[1][1] === 0) {
    const mid = notches.flatMap(o => [[o.x - o.w / 2, 0], [o.x - o.w / 2, o.h], [o.x + o.w / 2, o.h], [o.x + o.w / 2, 0]]);
    pts = [pts[0], ...mid, ...pts.slice(1)];
    holes = holes.filter(o => o.y > 1e-3);
  }
  const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
  for (const o of holes) {
    const p = new THREE.Path();
    p.moveTo(o.x - o.w / 2, o.y); p.lineTo(o.x + o.w / 2, o.y); p.lineTo(o.x + o.w / 2, o.y + o.h); p.lineTo(o.x - o.w / 2, o.y + o.h); p.closePath();
    s.holes.push(p);
  }
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 4 });
  g.translate(0, 0, -depth / 2);
  return g;
}
function wallGeo(w, h, gable, depth, holes) {
  const pts = gable > 0 ? [[-w / 2, 0], [w / 2, 0], [w / 2, h], [0, h + gable], [-w / 2, h]] : [[-w / 2, 0], [w / 2, 0], [w / 2, h], [-w / 2, h]];
  return slabGeo(pts, depth, holes);
}

// 재질별로 모아 한 덩어리로 합쳐요 (그리기 호출을 줄이려고)
class Kit {
  constructor() { this.lists = new Map(); this.frames = [new THREE.Matrix4()]; this.extra = []; }
  get M() { return this.frames[this.frames.length - 1]; }
  at(x, y, z, ry, fn) {
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), ry), new THREE.Vector3(1, 1, 1));
    this.frames.push(this.M.clone().multiply(m)); const out = fn(); this.frames.pop(); return out;
  }
  local(x, y, z, rx, ry, rz) {
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1));
    return this.M.clone().multiply(m);
  }
  add(geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    geo.applyMatrix4(this.local(x, y, z, rx, ry, rz));
    const g = geo.index ? geo.toNonIndexed() : geo;
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') g.deleteAttribute(k);
    g.clearGroups();
    if (!this.lists.has(mat)) this.lists.set(mat, []);
    this.lists.get(mat).push(g);
    return this;
  }
  box(w, h, d, mat, x, y, z, rx, ry, rz) { return this.add(boxGeo(w, h, d), mat, x, y, z, rx, ry, rz); }
  cyl(rt, rb, h, seg, mat, x, y, z, rx, ry, rz) { return this.add(cylGeo(rt, rb, h, seg), mat, x, y, z, rx, ry, rz); }
  // 글씨 판: 한 장짜리 질감이라 따로 둬요
  plane(w, h, mat, x, y, z, ry = 0, rx = 0) {
    const geo = new THREE.PlaneGeometry(w, h);
    geo.applyMatrix4(this.local(x, y, z, rx, ry, 0));
    const mesh = new THREE.Mesh(geo, mat); mesh.receiveShadow = true; mesh.castShadow = false;
    this.extra.push(mesh);
    return mesh;
  }
  build(group = new THREE.Group()) {
    for (const [mat, list] of this.lists) {
      const mesh = new THREE.Mesh(mergeGeometries(list), mat);
      mesh.castShadow = !mat.userData.noShadow && !mat.transparent;
      mesh.receiveShadow = true;
      group.add(mesh);
    }
    for (const e of this.extra) group.add(e);
    return group;
  }
}

// 벽 위의 창문. 벽 좌표계: 바깥이 +z, 벽 두께 t, 아래 가운데가 원점
function addWindow(k, x, y, w, h, t, o = {}) {
  const fz = t / 2 - 0.05, fw = 0.06, frame = o.frame || mats().frame;
  k.box(w, fw, 0.07, frame, x, y + fw / 2, fz); k.box(w, fw, 0.07, frame, x, y + h - fw / 2, fz);
  k.box(fw, h - 2 * fw, 0.07, frame, x - w / 2 + fw / 2, y + h / 2, fz); k.box(fw, h - 2 * fw, 0.07, frame, x + w / 2 - fw / 2, y + h / 2, fz);
  const cols = o.cols ?? 2, rows = o.rows ?? 2;
  for (let i = 1; i < cols; i++) k.box(0.035, h - 2 * fw, 0.045, frame, x - w / 2 + w * i / cols, y + h / 2, fz + 0.005);
  for (let j = 1; j < rows; j++) k.box(w - 2 * fw, 0.035, 0.045, frame, x, y + h * (o.split ?? j / rows), fz + 0.005);
  k.add(glassGeo(w - 0.04, h - 0.04), o.glass, x, y + h / 2, fz - 0.025);
  if (o.trim) {
    const tw = 0.1, tz = t / 2 + 0.015;
    k.box(w + 2 * tw, tw, 0.03, o.trim, x, y + h + tw / 2, tz);
    k.box(tw, h, 0.03, o.trim, x - w / 2 - tw / 2, y + h / 2, tz); k.box(tw, h, 0.03, o.trim, x + w / 2 + tw / 2, y + h / 2, tz);
  }
  // 창턱은 벽 앞면에서 시작해요. 벽 속으로 들어가면 창 구멍 바닥과 창턱 윗면이 같은 높이에서 깜빡여요.
  if (o.sill) k.box(w + 0.18, 0.05, 0.13, o.sill, x, y - 0.025, t / 2 + 0.065);
}
// 박공 지붕 한 쌍. 용마루가 local z 방향, 처마가 ±x 쪽
function gableRoof(k, { half, wallTop, pitch, over, side, depth, th, mat, trim, cap }) {
  const tp = Math.tan(pitch), L = (half + over) / Math.cos(pitch);
  const yUnderRidge = wallTop + half * tp, xc = (half + over) / 2;
  const cx = xc + Math.sin(pitch) * th / 2, cy = yUnderRidge - xc * tp + Math.cos(pitch) * th / 2;
  for (const s of [1, -1]) {
    k.add(boxGeo(L, th, depth + 2 * side), mat, s * cx, cy, 0, 0, s > 0 ? 0 : Math.PI, -pitch);
    if (trim) {
      // 박공널(바지보드), 처마널(파시아), 처마 밑판
      for (const e of [1, -1]) k.add(boxGeo(L + 0.04, 0.22, 0.05), trim, s * (cx - Math.sin(pitch) * 0.08), cy - Math.cos(pitch) * 0.08, e * (depth / 2 + side + 0.02), 0, s > 0 ? 0 : Math.PI, -pitch);
      k.box(0.05, 0.2, depth + 2 * side + 0.06, trim, s * (half + over + 0.02), wallTop - over * tp + 0.04, 0);
      k.box(over, 0.03, depth + 2 * side, trim, s * (half + over / 2), wallTop - over * tp - 0.01, 0);
    }
  }
  const top = yUnderRidge + th / Math.cos(pitch);
  if (cap) k.box(0.26, 0.09, depth + 2 * side + 0.04, cap, 0, top - 0.02, 0);
  return top;
}
function sectionTitle(S, id, fallback) { return (S.sections || []).find(s => s.id === id)?.title || fallback; }
function shrub(k, x, z, s, r) { k.add(new THREE.IcosahedronGeometry(s, 1), mats().leaf, x, s * 0.75, z, r() * 3, r() * 3, 0); }

// ===================================================================
//  건물들. 각 모델은 { group, colliders, height, radius, glows, tick? }
// ===================================================================
const MODELS = {
  // 소개: 내 집 (1.5층 박공지붕 집, 현관 포치, 굴뚝, 이름표와 우체통)
  house(S) {
    const m = mats(), k = new Kit(), r = rng(7);
    const P = S.profile || {};
    const W = 6.0, D = 5.0, B = 0.4, Hw = 3.3, T = 0.2, pitch = 40 * DEG, rise = (W / 2) * Math.tan(pitch) - 0.03;
    const win = { glass: m.roomGlass, trim: m.trim, sill: m.trim };
    k.box(W + 0.14, B, D + 0.14, m.concrete, 0, B / 2, 0);
    // 앞벽: 현관문, 거실 창, 다락 창
    k.at(0, B, D / 2 - T / 2, 0, () => {
      k.add(wallGeo(W, Hw, rise, T, [{ x: -1.15, y: 0, w: 1.0, h: 2.15 }, { x: 1.3, y: 0.85, w: 1.3, h: 1.35 }, { x: 0, y: Hw + 0.15, w: 1.2, h: 1.25 }]), m.siding);
      addWindow(k, 1.3, 0.85, 1.3, 1.35, T, win);
      addWindow(k, 0, Hw + 0.15, 1.2, 1.25, T, { ...win, sill: null });
      k.box(0.96, 2.12, 0.05, m.door, -1.15, 1.06, 0);
      k.add(glassGeo(0.56, 0.5), m.roomGlass, -1.15, 1.6, 0.04);
      k.box(0.04, 0.16, 0.05, m.brass, -0.78, 1.0, 0.05);
      const tw = 0.1;
      k.box(1.0 + 2 * tw, tw, 0.03, m.trim, -1.15, 2.15 + tw / 2, T / 2 + 0.015);
      k.box(tw, 2.15, 0.03, m.trim, -1.15 - 0.5 - tw / 2, 1.075, T / 2 + 0.015); k.box(tw, 2.15, 0.03, m.trim, -1.15 + 0.5 + tw / 2, 1.075, T / 2 + 0.015);
      k.box(0.12, 0.22, 0.12, m.lamp, -0.32, 2.0, T / 2 + 0.07);
      k.box(0.06, 0.06, 0.1, m.frame, -0.32, 1.86, T / 2 + 0.05);
    });
    // 문 옆 이름표
    const plate = textTex(420, 160, (g, w, h) => {
      g.fillStyle = '#23262a'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#f2efe6'; g.font = `700 64px ${FONT}`; g.textBaseline = 'middle';
      const big = LANG === 'en' ? (P.nameEn || P.name) : P.name, small = LANG === 'en' ? P.name : P.nameEn;
      g.fillText(fitText(g, big || '', w - 40), 22, 62);
      g.fillStyle = '#b9b4a8'; g.font = `500 30px ${FONT}`; g.fillText(fitText(g, small || '', w - 40), 24, 120);
    });
    k.plane(0.42, 0.16, new THREE.MeshStandardMaterial({ map: plate, roughness: 0.5 }), -0.32, B + 1.5, D / 2 + 0.02);
    // 뒷벽
    k.at(0, B, -D / 2 + T / 2, Math.PI, () => {
      k.add(wallGeo(W, Hw, rise, T, [{ x: -1.3, y: 0.85, w: 1.1, h: 1.3 }, { x: 1.3, y: 0.85, w: 1.1, h: 1.3 }, { x: 0, y: Hw + 0.2, w: 0.9, h: 1.0 }]), m.siding);
      addWindow(k, -1.3, 0.85, 1.1, 1.3, T, win); addWindow(k, 1.3, 0.85, 1.1, 1.3, T, win);
      addWindow(k, 0, Hw + 0.2, 0.9, 1.0, T, { ...win, sill: null });
    });
    // 옆벽: 한쪽은 큰 작업실 창, 다른 쪽은 창 두 개
    k.at(-W / 2 + T / 2, B, 0, -Math.PI / 2, () => {
      k.add(wallGeo(D - 2 * T, Hw, 0, T, [{ x: 0, y: 0.7, w: 2.4, h: 1.75 }]), m.siding);
      addWindow(k, 0, 0.7, 2.4, 1.75, T, { ...win, cols: 3, rows: 2, split: 0.72 });
    });
    k.at(W / 2 - T / 2, B, 0, Math.PI / 2, () => {
      k.add(wallGeo(D - 2 * T, Hw, 0, T, [{ x: -1.0, y: 0.85, w: 1.0, h: 1.3 }, { x: 1.1, y: 1.2, w: 0.7, h: 0.9 }]), m.siding);
      addWindow(k, -1.0, 0.85, 1.0, 1.3, T, win); addWindow(k, 1.1, 1.2, 0.7, 0.9, T, { ...win, cols: 1 });
    });
    // 모서리 판
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.box(0.14, Hw, 0.14, m.trim, sx * (W / 2 - 0.05), B + Hw / 2, sz * (D / 2 - 0.05));
    // 지붕
    const top = gableRoof(k, { half: W / 2, wallTop: B + Hw, pitch, over: 0.42, side: 0.38, depth: D, th: 0.16, mat: m.shingle, trim: m.trim, cap: m.steel });
    // 벽돌 굴뚝
    const cTop = top + 0.55, cBot = B + Hw - 0.2;
    k.box(0.7, cTop - cBot, 0.75, m.brick, 1.45, (cTop + cBot) / 2, -1.1);
    k.box(0.84, 0.09, 0.89, m.concrete, 1.45, cTop + 0.045, -1.1);
    k.cyl(0.09, 0.1, 0.28, 10, m.clay, 1.33, cTop + 0.23, -1.1); k.cyl(0.09, 0.1, 0.22, 10, m.clay, 1.58, cTop + 0.2, -1.1);
    // 현관 포치: 데크, 계단, 기둥, 지붕
    const px = -1.15, pz = D / 2 + 0.7;
    // 데크는 기단 끝(D/2 + 0.07)에서 시작해요. 기단 윗면과 겹치면 같은 높이의 두 면이 깜빡여요.
    const dz0 = D / 2 + 0.07, dz1 = D / 2 + 1.4;
    k.box(2.6, 0.12, dz1 - dz0, m.deck, px, B - 0.06, (dz0 + dz1) / 2);
    k.box(2.5, B - 0.12, 1.3, m.concrete, px, (B - 0.12) / 2, pz);
    k.box(1.4, 0.27, 0.3, m.concrete, px, 0.135, D / 2 + 1.55); k.box(1.4, 0.135, 0.3, m.concrete, px, 0.0675, D / 2 + 1.85);
    for (const sx of [-1, 1]) k.box(0.11, 2.62, 0.11, m.trim, px + sx * 1.18, B + 1.31, D / 2 + 1.28);
    k.box(2.8, 0.08, 1.7, m.steel, px, B + 2.68, D / 2 + 0.72, 0.12);
    k.box(2.8, 0.14, 0.06, m.trim, px, B + 2.56, D / 2 + 1.55);
    // 우체통과 이름
    const mbx = -2.75, mbz = D / 2 + 2.3;
    k.box(0.08, 1.05, 0.08, m.post, mbx, 0.52, mbz);
    k.box(0.24, 0.18, 0.44, m.kiosk, mbx, 1.12, mbz); k.add(cylGeo(0.12, 0.12, 0.44, 12), m.kiosk, mbx, 1.21, mbz, Math.PI / 2, 0, 0);
    k.box(0.03, 0.14, 0.03, m.clay, mbx + 0.13, 1.28, mbz - 0.12);
    const mbl = textTex(256, 80, (g, w, h) => { g.fillStyle = '#efe9da'; g.fillRect(0, 0, w, h); g.fillStyle = '#1f2a24'; g.font = `700 44px ${FONT}`; g.textBaseline = 'middle'; g.fillText(fitText(g, (LANG === 'en' ? P.nameEn || P.name : P.name) || '', w - 24), 12, h / 2 + 2); });
    k.plane(0.3, 0.09, new THREE.MeshStandardMaterial({ map: mbl, roughness: 0.6 }), mbx + 0.125, 1.12, mbz, Math.PI / 2);
    // 디딤돌과 화단
    for (const [x, z] of [[-1.1, D / 2 + 2.45], [-1.3, D / 2 + 3.1]]) k.add(cylGeo(0.32, 0.34, 0.07, 7), m.rubble, x, 0.03, z, 0, r() * 3, 0);
    shrub(k, 0.6, D / 2 + 0.45, 0.42, r); shrub(k, 1.5, D / 2 + 0.4, 0.35, r); shrub(k, 2.4, D / 2 + 0.45, 0.45, r);
    shrub(k, W / 2 + 0.45, -1.2, 0.5, r); shrub(k, -W / 2 - 0.4, 1.6, 0.4, r);
    const group = k.build();
    return {
      group,
      colliders: [{ x: 0, y: (B + Hw + rise) / 2, z: 0, w: W, h: B + Hw + rise, d: D }, { x: px, y: B / 2, z: pz, w: 2.6, h: B, d: 1.4 }, { x: 1.45, y: (cTop + cBot) / 2, z: -1.1, w: 0.7, h: cTop - cBot, d: 0.75 }],
      height: cTop + 0.1, radius: 4.4, glows: [m.roomGlass, m.lamp]
    };
  },

  // 논문: 작은 도서관 (돌 기단과 계단, 기둥 네 개의 현관, 박공, 책장이 비치는 높은 창)
  library(S) {
    const m = mats(), k = new Kit();
    const title = sectionTitle(S, 'papers', 'Publications');
    const PH = 0.9, bz0 = -3.4, bz1 = 1.2, BW = 6.2, Hb = 4.2, T = 0.3, ent0 = 4.9, ent1 = 5.75;
    const zc = (bz0 + bz1) / 2;
    // 기단과 계단
    k.box(7.4, PH - 0.1, 7.0, m.ashlar, 0, (PH - 0.1) / 2, -0.2);
    k.box(7.6, 0.1, 7.2, m.ashlarLight, 0, PH - 0.05, -0.2);
    for (let i = 0; i < 3; i++) { const top = PH - (i + 1) * 0.225; k.box(4.4, top, 0.3, m.ashlarLight, 0, top / 2, 3.4 + 0.15 + i * 0.3); }
    // 계단 옆 볼은 기단 윗판 끝(z 3.4)부터: 겹치면 같은 높이의 윗면이 깜빡여요
    for (const sx of [-1, 1]) k.box(0.55, PH, 0.925, m.ashlar, sx * 2.48, PH / 2, 3.8625);
    // 몸채 벽
    const winL = { glass: m.shelfGlass, frame: m.bronze, cols: 2, rows: 3, sill: m.ashlarLight };
    k.at(0, PH, bz1 - T / 2, 0, () => {
      k.add(wallGeo(BW, Hb, 0, T, [{ x: 0, y: 0, w: 1.5, h: 3.4 }, { x: -2.1, y: 0.7, w: 0.95, h: 2.9 }, { x: 2.1, y: 0.7, w: 0.95, h: 2.9 }]), m.ashlar);
      addWindow(k, -2.1, 0.7, 0.95, 2.9, T, winL); addWindow(k, 2.1, 0.7, 0.95, 2.9, T, winL);
      // 두 짝 나무 문과 위 채광창
      for (const sx of [-1, 1]) {
        k.box(0.72, 2.66, 0.08, m.door, sx * 0.37, 1.33, -0.02);
        k.box(0.5, 0.9, 0.03, m.door, sx * 0.37, 1.9, 0.035); k.box(0.5, 0.9, 0.03, m.door, sx * 0.37, 0.75, 0.035);
        k.box(0.04, 0.22, 0.06, m.brass, sx * 0.08, 1.3, 0.06);
      }
      k.box(1.5, 0.08, 0.1, m.bronze, 0, 2.7, 0);
      k.add(glassGeo(1.44, 0.66), m.shelfGlass, 0, 3.07, -0.01);
      for (const x of [-0.36, 0, 0.36]) k.box(0.035, 0.66, 0.05, m.bronze, x, 3.07, 0.0);
      // 문 양옆 등
      for (const sx of [-1, 1]) { k.box(0.2, 0.34, 0.2, m.lamp, sx * 1.12, 2.35, T / 2 + 0.18); k.box(0.26, 0.05, 0.26, m.bronze, sx * 1.12, 2.55, T / 2 + 0.18); k.box(0.05, 0.05, 0.2, m.bronze, sx * 1.12, 2.35, T / 2 + 0.06); }
    });
    k.at(0, PH, bz0 + T / 2, Math.PI, () => {
      k.add(wallGeo(BW, Hb, 0, T, [{ x: 0, y: 0.7, w: 0.95, h: 2.9 }]), m.ashlar);
      addWindow(k, 0, 0.7, 0.95, 2.9, T, winL);
    });
    for (const sx of [-1, 1]) k.at(sx * (BW / 2 - T / 2), PH, zc, sx * Math.PI / 2, () => {
      k.add(wallGeo(bz1 - bz0 - 2 * T, Hb, 0, T, [{ x: -1.0, y: 0.7, w: 0.9, h: 2.9 }, { x: 1.0, y: 0.7, w: 0.9, h: 2.9 }]), m.ashlar);
      addWindow(k, -1.0, 0.7, 0.9, 2.9, T, winL); addWindow(k, 1.0, 0.7, 0.9, 2.9, T, winL);
    });
    for (const sx of [-1, 1]) for (const z of [bz0, bz1]) k.box(0.46, Hb, 0.46, m.ashlarLight, sx * (BW / 2 - 0.08), PH + Hb / 2, z + (z === bz0 ? 0.08 : -0.08));
    k.box(BW + 0.12, 0.3, bz1 - bz0 + 0.12, m.ashlarLight, 0, PH + 0.15, zc);
    // 기둥 네 개 (받침, 몸통, 머리)
    const colX = [-2.7, -0.95, 0.95, 2.7], colZ = 2.8;
    for (const x of colX) {
      k.box(0.62, 0.14, 0.62, m.ashlarLight, x, PH + 0.07, colZ);
      k.cyl(0.27, 0.29, 0.12, 20, m.ashlarLight, x, PH + 0.2, colZ);
      k.cyl(0.2, 0.23, ent0 - PH - 0.58, 20, m.ashlarLight, x, (PH + 0.26 + ent0 - 0.32) / 2, colZ);
      k.cyl(0.3, 0.21, 0.16, 20, m.ashlarLight, x, ent0 - 0.24, colZ);
      k.box(0.66, 0.16, 0.66, m.ashlarLight, x, ent0 - 0.08, colZ);
    }
    // 엔태블러처, 돌림띠, 박공벽, 지붕
    const ez0 = -3.55, ez1 = 3.2, ezc = (ez0 + ez1) / 2;
    k.box(6.9, ent1 - ent0, ez1 - ez0, m.ashlarLight, 0, (ent0 + ent1) / 2, ezc);
    k.box(7.0, 0.06, 0.05, m.ashlar, 0, ent0 + 0.3, ez1 + 0.02);
    k.box(7.2, 0.14, ez1 - ez0 + 0.3, m.ashlarLight, 0, ent1 + 0.07, ezc);
    const rise = 1.35, half = 3.6, pa = Math.atan(rise / half);
    for (const z of [ez1 - 0.15, ez0 + 0.15]) k.add(slabGeo([[-half, 0], [half, 0], [0, rise]], 0.3), m.ashlar, 0, ent1 + 0.14, z);
    const L = Math.hypot(half + 0.15, rise + 0.06);
    for (const z of [ez1 + 0.02, ez0 - 0.02]) for (const s of [1, -1]) k.add(boxGeo(L, 0.14, 0.42), m.ashlarLight, s * (half + 0.15) / 2, ent1 + 0.14 + rise / 2 + 0.05, z - (z > 0 ? 0.15 : -0.15), 0, s > 0 ? 0 : Math.PI, -pa);
    gableRoof(k, { half: 3.45, wallTop: ent1 + 0.2, pitch: pa, over: 0.25, side: 0.05, depth: ez1 - ez0 - 0.3, th: 0.12, mat: m.copper, cap: m.copper });
    // 박공의 둥근 장식과 머릿돌 글씨
    k.add(cylGeo(0.36, 0.36, 0.06, 24), m.ashlarLight, 0, ent1 + 0.14 + 0.55, ez1 + 0.01, Math.PI / 2, 0, 0);
    const frieze = textTex(1024, 120, (g, w, h) => {
      g.fillStyle = '#ece6d8'; g.fillRect(0, 0, w, h);
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 78px ${FONT}`;
      const t = fitText(g, title.toUpperCase().split('').join(' '), w - 60);
      g.fillStyle = 'rgba(255,255,255,0.8)'; g.fillText(t, w / 2 + 2, h / 2 + 3);
      g.fillStyle = '#6d6556'; g.fillText(t, w / 2, h / 2);
    });
    k.plane(4.2, 0.48, new THREE.MeshStandardMaterial({ map: frieze, roughness: 0.85 }), 0, ent0 + 0.58, ez1 + 0.02);
    // 계단 옆 안내판: 논문 제목
    const papers = S.papers || [];
    const board = textTex(512, 680, (g, w, h) => {
      g.fillStyle = '#f4f1ea'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#20242a'; g.fillRect(0, 0, w, 96);
      g.fillStyle = '#ffffff'; g.font = `700 48px ${FONT}`; g.textBaseline = 'middle'; g.fillText(fitText(g, title, w - 60), 30, 50);
      let y = 150;
      g.textBaseline = 'alphabetic';
      for (const p of papers.slice(0, 3)) {
        g.fillStyle = '#b8462e'; g.font = `700 26px ${FONT}`; g.fillText(String(p.year ?? ''), 30, y);
        g.fillStyle = '#1c1f23'; g.font = `700 30px ${FONT}`;
        const lines = wrapText(g, p.title, w - 60, 4);
        lines.forEach((l, i) => g.fillText(l, 30, y + 42 + i * 38));
        y += 42 + (lines.length - 1) * 38 + 36;
        g.fillStyle = '#6a6e75'; g.font = `500 22px ${FONT}`; g.fillText(fitText(g, p.venue || '', w - 60), 30, y);
        y += 70;
      }
    });
    k.at(3.3, 0, 4.7, -0.45, () => {
      for (const sx of [-1, 1]) k.box(0.05, 1.45, 0.05, m.steel, sx * 0.42, 0.72, -0.08);
      k.box(0.94, 1.22, 0.04, m.steel, 0, 1.18, 0, -0.12);
      k.plane(0.86, 1.14, new THREE.MeshStandardMaterial({ map: board, roughness: 0.8 }), 0, 1.18, 0.025, 0, -0.12);
    });
    const group = k.build();
    const cols = colX.map(x => ({ x, y: (PH + ent0) / 2, z: colZ, w: 0.5, h: ent0 - PH, d: 0.5 }));
    return {
      group,
      colliders: [{ x: 0, y: PH / 2, z: -0.2, w: 7.4, h: PH, d: 7.0 }, { x: 0, y: (PH + ent1) / 2, z: zc, w: BW, h: ent1 - PH, d: bz1 - bz0 }, { x: 0, y: 0.34, z: 3.85, w: 4.4, h: 0.675, d: 0.9 }, ...cols,
        { x: 0, y: (ent0 + ent1 + rise + 0.14) / 2, z: ezc, w: 7.2, h: ent1 - ent0 + rise + 0.14, d: ez1 - ez0 }],
      height: ent1 + 0.14 + rise + 0.2, radius: 4.8, glows: [m.shelfGlass, m.lamp]
    };
  },

  // 소식: 신문 가판대 (차양, 신문 더미, 최근 소식 게시판, 지붕 간판)
  kiosk(S) {
    const m = mats(), k = new Kit();
    const title = sectionTitle(S, 'news', 'News');
    const W = 2.4, D = 1.6, H = 2.4, b = 0.12, T = 0.08;
    k.box(3.2, b, 2.6, m.concrete, 0, b / 2, 0.2);
    k.at(0, b, D / 2 - T / 2, 0, () => {
      k.add(wallGeo(W, H, 0, T, [{ x: 0.55, y: 0.9, w: 1.0, h: 1.05 }]), m.kiosk);
      k.box(1.12, 0.06, 0.05, m.kioskTrim, 0.55, 0.9 + 1.05 + 0.03, T / 2 + 0.02);
      k.box(0.06, 1.05, 0.05, m.kioskTrim, 0.02, 1.42, T / 2 + 0.02); k.box(0.06, 1.05, 0.05, m.kioskTrim, 1.08, 1.42, T / 2 + 0.02);
    });
    k.box(W, H, T, m.kiosk, 0, b + H / 2, -D / 2 + T / 2);
    for (const sx of [-1, 1]) k.box(T, H, D - 2 * T, m.kiosk, sx * (W / 2 - T / 2), b + H / 2, 0);
    k.box(W + 0.04, 0.22, D + 0.04, m.kioskTrim, 0, b + 0.11, 0);
    // 지붕과 처마 돌림
    k.box(W + 0.3, 0.1, D + 0.3, m.kiosk, 0, b + H + 0.05, 0);
    k.box(W + 0.36, 0.12, D + 0.36, m.kioskTrim, 0, b + H + 0.16, 0);
    // 안쪽 진열대 (밤에 빛나요)
    k.add(glassGeo(W - 0.3, H - 0.3), m.stallGlass, 0, b + H / 2, -D / 2 + T + 0.03);
    // 계산대와 신문 더미
    k.box(1.2, 0.05, 0.36, m.kioskTrim, 0.55, b + 0.9, D / 2 + 0.16);
    const stack = (x, y, z, n = 6) => {
      k.box(0.34, 0.012 * n, 0.24, m.paper, x, y + 0.006 * n, z);
      // 맨 위 신문은 6mm 두께: 너무 얇으면 아래 종이 더미 윗면과 멀리서 깜빡여요
      k.add(boxGeo(0.34, 0.006, 0.24, true), m.newspaper, x, y + 0.012 * n + 0.003, z);
    };
    stack(0.22, b + 0.925, D / 2 + 0.17, 8); stack(0.6, b + 0.925, D / 2 + 0.17, 5); stack(0.95, b + 0.925, D / 2 + 0.17, 10);
    // 줄무늬 차양
    k.box(1.34, 0.025, 0.8, m.awning, 0.55, b + 2.2, D / 2 + 0.36, 0.38);
    k.box(1.34, 0.16, 0.02, m.awning, 0.55, b + 1.98, D / 2 + 0.74);
    for (const sx of [-1, 1]) k.box(0.02, 0.02, 0.8, m.steel, 0.55 + sx * 0.66, b + 2.18, D / 2 + 0.36, 0.38);
    // 소식 게시판: 최근 소식 3개
    const news = S.news || [];
    const poster = textTex(512, 640, (g, w, h) => {
      g.fillStyle = '#f3efe4'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#1d4636'; g.fillRect(0, 0, w, 92);
      g.fillStyle = '#ffffff'; g.font = `700 50px ${FONT}`; g.textBaseline = 'middle'; g.fillText(fitText(g, title, w - 50), 26, 48);
      let y = 146;
      g.textBaseline = 'alphabetic';
      for (const n of news.slice(0, 3)) {
        g.fillStyle = '#b8462e'; g.font = `700 26px ${FONT}`; g.fillText(String(n.date ?? ''), 26, y);
        g.fillStyle = '#1c1f23'; g.font = `600 30px ${FONT}`;
        const lines = wrapText(g, n.text, w - 52, 3);
        lines.forEach((l, i) => g.fillText(l, 26, y + 42 + i * 38));
        y += 42 + (lines.length - 1) * 38 + 30;
        g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(26, y, w - 52, 2);
        y += 52;
      }
    });
    k.box(1.0, 1.3, 0.04, m.kioskTrim, -0.6, b + 1.38, D / 2 + 0.02);
    const posterMat = new THREE.MeshStandardMaterial({ map: poster, roughness: 0.85, emissive: 0x8a8a8a, emissiveMap: poster, emissiveIntensity: 0 });
    k.plane(0.92, 1.15, posterMat, -0.6, b + 1.38, D / 2 + 0.045);
    // 지붕 간판 (밤에 빛나요)
    const signTex = textTex(640, 128, (g, w, h) => {
      g.fillStyle = '#f6f1e2'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#1d4636'; g.font = `800 84px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(fitText(g, title, w - 40), w / 2, h / 2 + 4);
    });
    const signMat = new THREE.MeshStandardMaterial({ map: signTex, emissive: 0xffffff, emissiveMap: signTex, emissiveIntensity: 0, roughness: 0.5 });
    k.box(2.0, 0.46, 0.14, m.kiosk, 0, b + H + 0.47, 0);
    k.plane(1.9, 0.38, signMat, 0, b + H + 0.47, 0.075);
    k.plane(1.9, 0.38, signMat, 0, b + H + 0.47, -0.075, Math.PI);
    // 옆면 잡지 진열대
    k.at(-W / 2 - 0.02, b, 0, -Math.PI / 2, () => {
      k.plane(1.25, 1.05, m.magazines, 0, 1.25, 0.06, 0, -0.1);
      for (const y of [0.78, 1.12, 1.46]) k.box(1.3, 0.025, 0.12, m.steel, 0, y, 0.12);
      for (const x of [-0.64, 0.64]) k.box(0.025, 1.1, 0.12, m.steel, x, 1.25, 0.08);
    });
    // 뒤쪽 옆문
    k.at(W / 2 + 0.005, b, 0, Math.PI / 2, () => { k.box(0.7, 1.95, 0.02, m.kiosk, 0, 0.98, 0); k.box(0.04, 0.12, 0.04, m.brass, 0.28, 1.0, 0.02); });
    // 앞 신문 거치대
    k.at(-0.6, b, D / 2 + 0.45, 0, () => {
      for (const sx of [-1, 1]) k.box(0.025, 0.55, 0.025, m.steel, sx * 0.3, 0.27, 0);
      k.box(0.65, 0.025, 0.32, m.steel, 0, 0.5, 0);
      stack(-0.15, 0.51, 0, 12); stack(0.17, 0.51, 0, 9);
    });
    const group = k.build();
    return { group, colliders: [{ x: 0, y: b + H / 2, z: 0, w: W, h: H, d: D }], height: b + H + 0.75, radius: 2.0, glows: [m.stallGlass, signMat, posterMat] };
  },

  // 이력: 나무 이정표 (거쳐 온 곳마다 화살표 판 하나, 돌무더기 받침, 등, 디딤돌)
  signpost(S) {
    const m = mats(), k = new Kit(), r = rng(11);
    const items = (S.cv || []).flatMap(gr => gr.items || []).slice(0, 5);
    // 받침 돌무더기
    k.cyl(0.42, 0.55, 0.36, 9, m.rubble, 0, 0.18, 0);
    k.cyl(0.3, 0.4, 0.26, 9, m.rubble, 0, 0.49, 0, 0, 0.3, 0);
    for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2 + r(); k.add(new THREE.IcosahedronGeometry(0.12 + r() * 0.1, 0), m.rubble, Math.cos(a) * 0.62, 0.06, Math.sin(a) * 0.62, r() * 3, r() * 3, 0); }
    // 기둥과 머리
    const top = 3.7;
    k.box(0.17, top - 0.3, 0.17, m.post, 0, 0.3 + (top - 0.3) / 2, 0);
    k.add(new THREE.ConeGeometry(0.15, 0.2, 4), m.darkWood, 0, top + 0.1, 0, 0, Math.PI / 4, 0);
    // 매달린 등
    k.box(0.44, 0.04, 0.04, m.steel, 0.29, top - 0.25, 0);
    k.box(0.02, 0.12, 0.02, m.steel, 0.47, top - 0.33, 0);
    k.box(0.17, 0.03, 0.17, m.steel, 0.47, top - 0.4, 0);
    k.box(0.12, 0.2, 0.12, m.lamp, 0.47, top - 0.52, 0);
    k.box(0.17, 0.03, 0.17, m.steel, 0.47, top - 0.63, 0);
    // 화살표 판
    const L = 1.95, HH = 0.44;
    const arrow = slabGeo([[0.08, -HH / 2], [L - 0.26, -HH / 2], [L, 0], [L - 0.26, HH / 2], [0.08, HH / 2]], 0.05);
    const yaws = [0.35, -0.4, 0.75, -0.15, 0.5];
    items.forEach((it, i) => {
      const y = top - 1.0 - i * 0.56, dir = i % 2 ? -1 : 1;
      const tex = textTex(640, 140, (g, w, h) => {
        const carve = (txt, x, yy) => { g.fillStyle = 'rgba(255,240,215,0.6)'; g.fillText(txt, x + 2, yy + 2); g.fillStyle = '#2a1709'; g.fillText(txt, x, yy); };
        g.textBaseline = 'middle';
        g.font = `700 38px ${FONT}`; carve(fitText(g, [it.period, it.title].filter(Boolean).join(' · '), w - 24), 10, 34);
        g.font = `800 56px ${FONT}`; carve(fitText(g, it.place || '', w - 24), 10, 100);
      });
      const tm = new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.8, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 });
      k.at(0, y, 0, yaws[i % yaws.length] + (dir < 0 ? Math.PI : 0), () => {
        k.add(arrow.clone(), m.signWood);
        const pw = L - 0.34, ph = pw * 140 / 640;
        k.plane(pw, ph, tm, 0.12 + pw / 2, 0, 0.027);
        k.plane(pw, ph, tm, 0.12 + pw / 2, 0, -0.027, Math.PI);
      });
    });
    // 디딤돌
    [[0.15, 1.0], [-0.1, 1.6], [0.12, 2.2]].forEach(([x, z]) => k.add(cylGeo(0.26 + r() * 0.06, 0.3, 0.07, 7), m.rubble, x, 0.03, z, 0, r() * 3, 0));
    const group = k.build();
    return { group, colliders: [{ x: 0, y: top / 2, z: 0, w: 0.3, h: top, d: 0.3 }, { x: 0, y: 0.3, z: 0, w: 1.0, h: 0.6, d: 1.0 }], height: top + 0.3, radius: 1.8, glows: [m.lamp] };
  },

  // GitHub: 작업실 (말아 올린 셔터 문, 작업대, 타공판, 모니터, 펜던트 등)
  workshop(S) {
    const m = mats(), k = new Kit(), r = rng(13);
    const u = S.github?.username || '';
    const W = 4.4, D = 3.6, b = 0.15, Hw = 2.8, T = 0.15, pitch = 25 * DEG, rise = (D / 2) * Math.tan(pitch) - 0.02;
    const op = { x: -0.3, w: 2.5, h: 2.25 };
    k.box(4.8, b, 4.6, m.concrete, 0, b / 2, 0.45);
    // 벽 (박공은 양옆)
    k.at(0, b, D / 2 - T / 2, 0, () => {
      k.add(wallGeo(W, Hw, 0, T, [{ x: op.x, y: 0, w: op.w, h: op.h }, { x: 1.58, y: 1.1, w: 0.62, h: 0.72 }]), m.batten);
      addWindow(k, 1.58, 1.1, 0.62, 0.72, T, { glass: m.shopGlass, cols: 2, rows: 1, sill: m.darkWood });
    });
    k.at(0, b, -D / 2 + T / 2, Math.PI, () => k.add(wallGeo(W, Hw, 0, T, []), m.batten));
    // 옆벽은 앞뒤 벽 사이에만 둬요: 모서리에서 두 벽이 겹치면 같은 면이 맞붙어 깜빡여요
    for (const sx of [-1, 1]) k.at(sx * (W / 2 - T / 2), b, 0, sx * Math.PI / 2, () => {
      k.add(wallGeo(D - 2 * T, Hw, rise, T, sx < 0 ? [{ x: 0.3, y: 1.1, w: 0.8, h: 0.7 }] : []), m.batten);
      if (sx < 0) addWindow(k, 0.3, 1.1, 0.8, 0.7, T, { glass: m.shopGlass, cols: 2, rows: 1, sill: m.darkWood });
    });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.box(0.1, Hw, 0.1, m.darkWood, sx * (W / 2 - 0.03), b + Hw / 2, sz * (D / 2 - 0.03));
    // 지붕: 용마루가 x 방향이라 틀을 돌려서 만들어요
    k.at(0, 0, 0, Math.PI / 2, () => gableRoof(k, { half: D / 2, wallTop: b + Hw, pitch, over: 0.35, side: 0.3, depth: W, th: 0.08, mat: m.corrugated, trim: m.darkWood, cap: m.galv }));
    // 안쪽 마감 (합판)
    // 합판은 벽·바닥·천장에서 조금 띄워 붙여요 (맞닿은 면이 깜빡이지 않게)
    const ph = Hw - 0.06, py = b + 0.02 + ph / 2;
    k.box(W - 2 * T - 0.06, ph, 0.02, m.plyLit, 0, py, -D / 2 + T + 0.025);
    for (const sx of [-1, 1]) k.box(0.02, ph, D - 2 * T - 0.06, m.plyLit, sx * (W / 2 - T - 0.025), py, 0);
    k.box(W - 2 * T - 0.06, 0.02, D - 2 * T - 0.06, m.plyLit, 0, b + Hw - 0.035, 0);
    // 셔터: 위에 말린 통, 마지막 날개, 양옆 레일
    k.box(op.w + 0.2, 0.36, 0.34, m.galv, op.x, b + op.h + 0.2, D / 2 + 0.1);
    k.box(op.w - 0.04, 0.1, 0.04, m.galv, op.x, b + op.h - 0.04, D / 2 - 0.02);
    for (const sx of [-1, 1]) k.box(0.06, op.h, 0.08, m.galv, op.x + sx * (op.w / 2 - 0.02), b + op.h / 2, D / 2 - 0.02);
    // 타공판과 공구
    const bz = -D / 2 + T + 0.05;
    k.add(boxGeo(2.4, 1.1, 0.02, true), m.peg, op.x, b + 1.6, bz);
    // 작업대
    const wz = -D / 2 + T + 0.4;
    k.box(2.6, 0.07, 0.7, m.deck, op.x, b + 0.9, wz);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) k.box(0.07, 0.87, 0.07, m.darkWood, op.x + sx * 1.22, b + 0.435, wz + sz * 0.3);
    k.box(2.5, 0.03, 0.62, m.plywood, op.x, b + 0.25, wz);
    k.box(0.2, 0.14, 0.26, m.steel, op.x + 1.0, b + 1.0, wz + 0.12);
    for (let i = 0; i < 3; i++) k.box(0.32, 0.22, 0.26, m.crate, op.x - 0.9 + i * 0.4, b + 0.38, wz);
    // 모니터와 키보드
    const mx = op.x - 0.35, my = b + 0.935;
    k.box(0.22, 0.02, 0.16, m.black, mx, my + 0.01, wz - 0.1);
    k.box(0.04, 0.22, 0.04, m.black, mx, my + 0.12, wz - 0.12);
    k.box(0.68, 0.42, 0.03, m.black, mx, my + 0.42, wz - 0.11);
    const scr = textTex(512, 300, (g, w, h) => {
      g.fillStyle = '#0d1117'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#161b22'; g.fillRect(0, 0, w, 34);
      ['#ff5f56', '#ffbd2e', '#27c93f'].forEach((c, i) => { g.fillStyle = c; g.beginPath(); g.arc(18 + i * 18, 17, 5, 0, 7); g.fill(); });
      g.fillStyle = '#e6edf3'; g.font = `700 44px ${FONT}`; g.textBaseline = 'middle'; g.fillText(fitText(g, u ? '@' + u : 'GitHub', w - 40), 22, 80);
      g.fillStyle = '#8b949e'; g.font = `400 22px ${FONT}`; g.fillText(fitText(g, u ? 'github.com/' + u : '', w - 40), 24, 120);
      const cols = ['#ff7b72', '#79c0ff', '#d2a8ff', '#7ee787', '#e6edf3'], rr = rng(5);
      for (let i = 0; i < 6; i++) { let x = 24 + (i % 3) * 18; const y = 160 + i * 22; for (let j = 0; j < 4; j++) { const ww = 20 + rr() * 70; g.fillStyle = cols[(rr() * cols.length) | 0]; g.globalAlpha = 0.75; g.fillRect(x, y, ww, 9); x += ww + 10; } }
      g.globalAlpha = 1;
    });
    k.plane(0.62, 0.36, new THREE.MeshStandardMaterial({ map: scr, emissive: 0xffffff, emissiveMap: scr, emissiveIntensity: 0.85, roughness: 0.3 }), mx, my + 0.42, wz - 0.093);
    k.box(0.42, 0.02, 0.14, m.black, mx + 0.05, my + 0.01, wz + 0.15);
    // 의자
    k.cyl(0.18, 0.18, 0.05, 16, m.darkWood, op.x + 0.1, b + 0.66, wz + 0.75);
    for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2; k.cyl(0.015, 0.015, 0.64, 6, m.steel, op.x + 0.1 + Math.cos(a) * 0.12, b + 0.32, wz + 0.75 + Math.sin(a) * 0.12); }
    // 왼쪽 선반과 페인트 통
    const lx = -W / 2 + T + 0.22;
    for (const sz of [-1, 1]) k.box(0.04, 1.9, 0.04, m.steel, lx + 0.18, b + 0.95, -0.2 + sz * 0.5);
    for (const y of [0.4, 0.95, 1.5]) {
      k.box(0.42, 0.03, 1.04, m.plywood, lx, b + y, -0.2);
      for (let i = 0; i < 3; i++) k.cyl(0.08, 0.08, 0.2, 12, m.cans[(i + (y * 10 | 0)) % 3], lx, b + y + 0.115, -0.55 + i * 0.32);
    }
    // 펜던트 등
    k.cyl(0.006, 0.006, 0.45, 4, m.black, op.x, b + Hw - 0.22, 0.2);
    k.cyl(0.05, 0.22, 0.18, 16, m.kiosk, op.x, b + Hw - 0.52, 0.2);
    k.add(new THREE.SphereGeometry(0.07, 12, 8), m.lamp, op.x, b + Hw - 0.6, 0.2);
    // 바깥 이름판
    const plate = textTex(512, 160, (g, w, h) => {
      g.fillStyle = '#1b1d20'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#f2efe6'; g.font = `700 62px ${FONT}`; g.textBaseline = 'middle'; g.fillText(fitText(g, u ? '@' + u : 'GitHub', w - 40), 24, 64);
      g.fillStyle = '#9aa0a6'; g.font = `500 28px ${FONT}`; g.fillText('github.com', 26, 122);
    });
    k.box(1.06, 0.34, 0.04, m.darkWood, 1.58, b + 2.25, D / 2 + 0.02);
    k.plane(1.0, 0.3, new THREE.MeshStandardMaterial({ map: plate, roughness: 0.5 }), 1.58, b + 2.25, D / 2 + 0.045);
    k.box(0.1, 0.16, 0.1, m.lamp, 1.58, b + 2.6, D / 2 + 0.08);
    // 바깥 나무 상자
    k.box(0.62, 0.55, 0.62, m.crate, -1.85, b + 0.275, D / 2 + 0.5, 0, 0.2, 0);
    k.box(0.46, 0.4, 0.46, m.crate, -1.8, b + 0.75, D / 2 + 0.45, 0, -0.15, 0);
    const group = k.build();
    const fz = D / 2 - T / 2;
    return {
      group,
      colliders: [
        { x: 0, y: b + Hw / 2, z: -D / 2 + T / 2, w: W, h: Hw, d: T },
        { x: -W / 2 + T / 2, y: b + Hw / 2, z: 0, w: T, h: Hw, d: D }, { x: W / 2 - T / 2, y: b + Hw / 2, z: 0, w: T, h: Hw, d: D },
        { x: (-W / 2 + op.x - op.w / 2) / 2, y: b + Hw / 2, z: fz, w: op.x - op.w / 2 + W / 2, h: Hw, d: T },
        { x: (W / 2 + op.x + op.w / 2) / 2, y: b + Hw / 2, z: fz, w: W / 2 - op.x - op.w / 2, h: Hw, d: T },
        { x: op.x, y: b + op.h + (Hw - op.h) / 2, z: fz, w: op.w, h: Hw - op.h, d: T },
        { x: op.x, y: b + 0.48, z: wz, w: 2.6, h: 0.96, d: 0.7 },
        { x: 0, y: b + Hw + rise / 2, z: 0, w: W, h: rise, d: D }
      ],
      height: b + Hw + rise + 0.25, radius: 3.0, glows: [m.shopGlass, m.lamp, m.plyLit]
    };
  }
};
// 예전 이름도 받아요
Object.assign(MODELS, { pavilion: MODELS.house, archive: MODELS.library, totem: MODELS.kiosk, tower: MODELS.signpost, terminal: MODELS.workshop });

// 섹션 id 마다 기본 모양과 자리
export const DEFAULTS = {
  about: { model: 'house', at: [-6, -9], face: 0.5, r: 5.6 },
  papers: { model: 'library', at: [-19, 1], face: 1.5, r: 5.6 },
  news: { model: 'kiosk', at: [5, -13], face: 0.1, r: 2.4 },
  cv: { model: 'signpost', at: [-15, -21], face: 0.7, r: 2.6 },
  github: { model: 'workshop', at: [14, -7], face: -0.6, r: 3.6 }
};

export function buildLandmark(model, S) {
  return (MODELS[model] || MODELS.house)(S);
}
