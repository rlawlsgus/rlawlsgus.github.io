// 이미지 파일 없이 코드로 만드는 질감들 (콘크리트, 나무껍질, 잎, 물결 법선 등)
import * as THREE from 'three';

export function rng(seed = 1) {
  let a = seed >>> 0;
  return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}

// 이어 붙여도 티가 안 나는 값 노이즈
function tileNoise(size, scale, r) {
  const g = [];
  for (let i = 0; i < scale * scale; i++) g.push(r());
  const at = (x, y) => g[((y % scale + scale) % scale) * scale + ((x % scale + scale) % scale)];
  const out = new Float32Array(size * size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const fx = x / size * scale, fy = y / size * scale, ix = Math.floor(fx), iy = Math.floor(fy);
    let tx = fx - ix, ty = fy - iy; tx = tx * tx * (3 - 2 * tx); ty = ty * ty * (3 - 2 * ty);
    const a = at(ix, iy), b = at(ix + 1, iy), c = at(ix, iy + 1), d = at(ix + 1, iy + 1);
    out[y * size + x] = (a + (b - a) * tx) + ((c + (d - c) * tx) - (a + (b - a) * tx)) * ty;
  }
  return out;
}
export function fbmField(size, seed = 3, octaves = [4, 8, 16, 32, 64]) {
  const r = rng(seed), f = new Float32Array(size * size);
  let amp = 1, tot = 0;
  for (const s of octaves) { const n = tileNoise(size, s, r); for (let i = 0; i < f.length; i++) f[i] += n[i] * amp; tot += amp; amp *= 0.55; }
  for (let i = 0; i < f.length; i++) f[i] /= tot;
  return f;
}

function canvas(size) { const c = document.createElement('canvas'); c.width = c.height = size; return c; }
function toTexture(c, srgb = true, repeat = 1) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat, repeat);
  t.anisotropy = 4;
  return t;
}

// 흑백 알갱이 (지형의 잔결)
export function grainTexture(size = 256) {
  const c = canvas(size), g = c.getContext('2d'), img = g.createImageData(size, size), f = fbmField(size, 11, [16, 32, 64, 128]);
  for (let i = 0; i < f.length; i++) { const v = 200 + (f[i] - 0.5) * 110; img.data.set([v, v, v, 255], i * 4); }
  g.putImageData(img, 0, 0);
  return toTexture(c, true);
}

// 밝은 회색 콘크리트
export function concreteTexture(size = 256, tone = 196) {
  const c = canvas(size), g = c.getContext('2d'), img = g.createImageData(size, size), f = fbmField(size, 21, [8, 16, 32, 64, 128]);
  const r = rng(5);
  for (let i = 0; i < f.length; i++) {
    let v = tone + (f[i] - 0.5) * 34 + (r() - 0.5) * 10;
    if (r() < 0.002) v -= 40; // 작은 기공
    img.data.set([v, v * 0.995, v * 0.98, 255], i * 4);
  }
  g.putImageData(img, 0, 0);
  return toTexture(c, true);
}

// 세로결 나무 (판재, 나무껍질)
export function woodTexture(size = 256, base = [150, 104, 66], bark = false) {
  const c = canvas(size), g = c.getContext('2d'), img = g.createImageData(size, size), f = fbmField(size, bark ? 31 : 41, [4, 8, 16, 64]);
  const r = rng(bark ? 7 : 9);
  const streak = new Float32Array(size).map(() => r());
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = y * size + x;
    const s = Math.sin(x / size * Math.PI * (bark ? 26 : 10) + f[i] * (bark ? 9 : 5)) * 0.5 + 0.5;
    const k = 0.72 + s * 0.22 + (streak[x] - 0.5) * (bark ? 0.25 : 0.08) + (f[i] - 0.5) * 0.25;
    img.data.set([base[0] * k, base[1] * k, base[2] * k, 255], i * 4);
  }
  g.putImageData(img, 0, 0);
  return toTexture(c, true);
}

// 잎 뭉치 (투명 배경)
export function leafTexture(size = 256, seed = 13) {
  const c = canvas(size), g = c.getContext('2d'), r = rng(seed);
  for (let i = 0; i < 46; i++) {
    const x = size * (0.15 + r() * 0.7), y = size * (0.15 + r() * 0.7), a = r() * Math.PI * 2, L = size * (0.09 + r() * 0.07);
    const h = 95 + r() * 30, l = 26 + r() * 22;
    g.save(); g.translate(x, y); g.rotate(a);
    g.fillStyle = `hsl(${h} 45% ${l}%)`;
    g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(L * 0.5, -L * 0.35, L, 0); g.quadraticCurveTo(L * 0.5, L * 0.35, 0, 0); g.fill();
    g.strokeStyle = `hsl(${h} 40% ${l - 8}%)`; g.lineWidth = 1; g.beginPath(); g.moveTo(0, 0); g.lineTo(L * 0.9, 0); g.stroke();
    g.restore();
  }
  const t = toTexture(c, true);
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}

// 높이 노이즈 → 법선 맵 (바다 물결, 바위)
export function normalTexture(size = 256, seed = 17, strength = 3, octaves = [8, 16, 32, 64], repeat = 1) {
  const f = fbmField(size, seed, octaves), c = canvas(size), g = c.getContext('2d'), img = g.createImageData(size, size);
  const h = (x, y) => f[((y + size) % size) * size + ((x + size) % size)];
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const dx = (h(x + 1, y) - h(x - 1, y)) * strength, dy = (h(x, y + 1) - h(x, y - 1)) * strength;
    const l = Math.hypot(dx, dy, 1);
    img.data.set([(-dx / l * 0.5 + 0.5) * 255, (-dy / l * 0.5 + 0.5) * 255, (1 / l * 0.5 + 0.5) * 255, 255], (y * size + x) * 4);
  }
  g.putImageData(img, 0, 0);
  return toTexture(c, false, repeat);
}

// 부드러운 빛 점 (불꽃, 반딧불, 별)
export function glowSprite(size = 64) {
  const c = canvas(size), g = c.getContext('2d'), gr = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,0.75)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(c);
}

// 글자가 들어간 화면/간판. draw(g, w, h) 로 그려요. 다시 그리려면 돌려받은 redraw() 를 불러요.
export function screenTexture(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d');
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  const redraw = (...a) => { g.clearRect(0, 0, w, h); draw(g, w, h, ...a); t.needsUpdate = true; };
  redraw();
  return { texture: t, redraw, canvas: c };
}

export const FONT = "'Pretendard Variable', Pretendard, 'Apple SD Gothic Neo', 'Noto Sans KR', system-ui, sans-serif";

// 한 줄이 넘치면 … 으로 줄이기
export function fitText(g, text, maxW) {
  text = String(text ?? '');
  if (g.measureText(text).width <= maxW) return text;
  while (text.length > 1 && g.measureText(text + '…').width > maxW) text = text.slice(0, -1);
  return text + '…';
}
// 여러 줄로 감싸기
export function wrapText(g, text, maxW, maxLines = 3) {
  const words = String(text ?? '').split(/(\s+)/), lines = [];
  let cur = '';
  for (const w of words) {
    const t = cur + w;
    if (g.measureText(t).width > maxW && cur.trim()) { lines.push(cur.trim()); cur = w.trimStart(); }
    else cur = t;
  }
  if (cur.trim()) lines.push(cur.trim());
  if (lines.length > maxLines) { lines.length = maxLines; lines[maxLines - 1] = fitText(g, lines[maxLines - 1] + ' …', maxW); }
  return lines;
}
