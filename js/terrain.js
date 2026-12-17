// 섬 지형: 높이, 색, 풀, 나무, 바위, 그리고 붓으로 칠할 수 있는 칠 층
import * as THREE from 'three';
import { SimplexNoise } from 'three/addons/SimplexNoise.js';
import { mergeGeometries, mergeVertices } from 'three/addons/BufferGeometryUtils.js';
import { rng, grainTexture, woodTexture, leafTexture, normalTexture } from './textures.js';

export const ISLAND = 92;   // 섬 반지름 (m)
export const MEADOW = 36;   // 가운데 풀밭 반지름: 건물과 놀이기구가 있는 곳
export const SEA = -0.55;   // 바다 높이
const SIZE = ISLAND * 2.8;  // 지형 한 변

const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;

export function buildTerrain({ sites, lite, wind }) {
  const r = rng(20261216);
  const sx = new SimplexNoise({ random: r });
  const fbm = (x, z, o = 5) => { let a = 0, f = 0.03, amp = 1; for (let i = 0; i < o; i++) { a += amp * sx.noise(x * f, z * f); f *= 2.03; amp *= 0.5; } return a; };

  // 가운데는 완만한 풀밭, 바깥은 숲이 덮인 언덕, 북서쪽엔 산, 해안선은 들쭉날쭉
  function raw(x, z) {
    const ang = Math.atan2(z, x);
    const coast = 1 + sx.noise(Math.cos(ang) * 1.3, Math.sin(ang) * 1.3) * 0.16 + sx.noise(Math.cos(ang) * 4 + 7, Math.sin(ang) * 4) * 0.05;
    const R = Math.hypot(x, z), d = R / (ISLAND * coast) + fbm(x + 40, z - 17, 3) * 0.04;
    let h = 1.6 * (1 - smooth(0.82, 0.99, d)) - 3.4 * smooth(0.95, 1.2, d) + 0.35;
    const inland = 1 - smooth(0.75, 0.96, d);
    const out = smooth(MEADOW * 0.85, MEADOW * 1.6, R); // 풀밭 밖일수록 굴곡이 커져요
    h += fbm(x, z) * (1.0 + out * 3.2) * inland;
    h += Math.max(0, fbm(x * 0.6 + 90, z * 0.6 - 30, 4)) * 7 * out * inland;
    // 북서쪽 산과 동쪽 언덕
    h += 26 * Math.exp(-((x + 46) ** 2 + (z + 52) ** 2) / 520) * inland;
    h += 9 * Math.exp(-((x - 52) ** 2 + (z + 30) ** 2) / 300) * inland;
    // 가운데 풀밭에 있던 두 둔덕
    h += 4.2 * Math.exp(-((x + 20) ** 2 + (z + 16) ** 2) / 140);
    h += 2.2 * Math.exp(-((x - 22) ** 2 + (z + 18) ** 2) / 90);
    return h;
  }
  // 숲이 얼마나 빽빽한지 (0~1)
  function forestAt(x, z) {
    const R = Math.hypot(x, z);
    const f = sx.noise(x * 0.035 + 11, z * 0.035 - 5) * 0.5 + 0.5;
    return smooth(MEADOW * 0.95, MEADOW * 1.35, R) * smooth(0.32, 0.55, f);
  }

  // 자리(건물, 놀이기구)마다 땅 높이를 정하고 평평하게 고르기
  const groups = {};
  for (const s of sites) {
    if (s.group && groups[s.group] !== undefined) s.level = groups[s.group];
    else s.level = s.level ?? Math.max(0.6, raw(s.x, s.z));
    if (s.group && groups[s.group] === undefined) groups[s.group] = s.level;
    s.blend = s.blend ?? 4;
  }
  function heightAt(x, z) {
    let h = raw(x, z);
    for (const s of sites) {
      if (s.flatten === false) continue;
      const d = Math.hypot(x - s.x, z - s.z);
      if (d > s.r + s.blend) continue;
      h = mix(h, s.level, 1 - smooth(s.r, s.r + s.blend, d));
      if (s.carve) h -= s.carve * (1 - smooth(0, s.r, d)) ** 0.8;
    }
    return h;
  }
  const e = 0.25, nrm = new THREE.Vector3();
  function normalAt(x, z, out = nrm) {
    const dx = heightAt(x + e, z) - heightAt(x - e, z), dz = heightAt(x, z + e) - heightAt(x, z - e);
    return out.set(-dx, 2 * e, -dz).normalize();
  }
  // 소개 건물을 바라보는 카메라와 건물 사이에는 나무·바위를 두지 않아요 (가림 방지)
  const views = sites.filter((s) => String(s.id).startsWith('sec-')).map((s) => ({ x: s.x, z: s.z, fx: Math.sin(s.face || 0), fz: Math.cos(s.face || 0) }));
  function inView(x, z) {
    for (const v of views) {
      const dx = x - v.x, dz = z - v.z, t = dx * v.fx + dz * v.fz;
      if (t < -1 || t > 22) continue;
      if (Math.abs(dx * v.fz - dz * v.fx) < 3 + 0.5 * Math.max(0, t)) return true;
    }
    return false;
  }
  function blocked(x, z, pad = 0) {
    for (const s of sites) if (Math.hypot(x - s.x, z - s.z) < s.r + pad) return s;
    return null;
  }
  // 동물이 걸을 수 있는 땅인가
  function isWalkable(x, z) {
    const h = heightAt(x, z);
    if (h < 0.25) return false;
    const s = blocked(x, z, 0.4);
    return !s || s.walkable;
  }

  // ---- 지형 메시 ----
  const seg = lite ? 250 : 380;
  const geo = new THREE.PlaneGeometry(SIZE, SIZE, seg, seg);
  geo.rotateX(-Math.PI / 2);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, heightAt(p.getX(i), p.getZ(i)));
  geo.computeVertexNormals();
  const n = geo.attributes.normal, cols = new Float32Array(p.count * 3);
  const sand = new THREE.Color(0xd9c7a0), wet = new THREE.Color(0x9c8a68), g1 = new THREE.Color(0x587a34), g2 = new THREE.Color(0x7d9447), dry = new THREE.Color(0x9b9a5a), rock = new THREE.Color(0x7b766d), soil = new THREE.Color(0x6e5a44), forestFloor = new THREE.Color(0x4a4a2a), deepSea = new THREE.Color(0x0f3546);
  const c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), ny = n.getY(i);
    const v = sx.noise(x * 0.09, z * 0.09) * 0.5 + 0.5, v2 = sx.noise(x * 0.025 + 9, z * 0.025) * 0.5 + 0.5;
    c.copy(g1).lerp(g2, v).lerp(dry, smooth(0.55, 0.9, v2) * 0.6);
    c.lerp(sand, 1 - smooth(0.15, 0.75, y));
    if (y < 0.05) c.copy(wet).lerp(sand, smooth(-1.6, 0.05, y));
    if (y > 0.05) c.lerp(forestFloor, forestAt(x, z) * 0.75);
    c.lerp(g1, smooth(0.92, 0.78, ny) * 0.5);
    c.lerp(rock, smooth(0.6, 0.42, ny));
    const s = blocked(x, z);
    if (s?.ground === 'soil') c.lerp(soil, 0.55 * (1 - smooth(s.r * 0.6, s.r, Math.hypot(x - s.x, z - s.z))));
    if (y < -1.2) c.lerp(deepSea, smooth(-1.2, -2.8, y)); // 깊은 바다 바닥은 물빛에 섞여요
    cols.set([c.r, c.g, c.b], i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));

  // 칠 층: 붓으로 그린 것이 땅과 풀에 함께 보여요
  const PS = lite ? 512 : 1024;
  const pc = document.createElement('canvas'); pc.width = pc.height = PS;
  const pg = pc.getContext('2d');
  const paintTex = new THREE.CanvasTexture(pc);
  paintTex.colorSpace = THREE.SRGBColorSpace;

  const grain = grainTexture(256);
  grain.repeat.set(36, 36);
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, map: grain, roughness: 0.96, metalness: 0 });
  mat.onBeforeCompile = sh => {
    sh.uniforms.paintMap = { value: paintTex };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>\nvarying vec2 vPaintUv;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvPaintUv = vec2(position.x / ${SIZE.toFixed(1)} + 0.5, 0.5 - position.z / ${SIZE.toFixed(1)});`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\nuniform sampler2D paintMap;\nvarying vec2 vPaintUv;`)
      .replace('#include <map_fragment>', `#include <map_fragment>\nvec4 pc = texture2D(paintMap, vPaintUv);\ndiffuseColor.rgb = mix(diffuseColor.rgb, pc.rgb, pc.a * 0.92);`);
  };
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  mesh.name = 'terrain';
  // 마우스 아래 땅 찾기: 삼각형 29만 개를 다 보는 대신 높이 함수를 따라 걸어가며 찾아요(훨씬 빨라요).
  const half = SIZE / 2;
  mesh.raycast = (rc, out) => {
    const o = rc.ray.origin, d = rc.ray.direction, far = Math.min(rc.far, 900);
    const hit = t => o.y + d.y * t <= heightAt(o.x + d.x * t, o.z + d.z * t);
    let a = rc.near, t = rc.near;
    for (let i = 0; i < 900 && t < far; i++) {
      const x = o.x + d.x * t, z = o.z + d.z * t;
      if (Math.abs(x) < half && Math.abs(z) < half && hit(t)) {
        let lo = a, hi = t;
        for (let k = 0; k < 12; k++) { const m = (lo + hi) / 2; if (hit(m)) hi = m; else lo = m; }
        out.push({ distance: hi, point: rc.ray.at(hi, new THREE.Vector3()), object: mesh });
        return;
      }
      a = t; t += Math.max(0.15, t * 0.008);
    }
  };

  const toPaint = (x, z) => [(x / SIZE + 0.5) * PS, (0.5 + z / SIZE) * PS];
  let dirty = false;
  function paint(x0, z0, x1, z1, color, radius = 0.5) {
    const [a, b] = toPaint(x0, z0), [c2, d] = toPaint(x1, z1);
    pg.globalCompositeOperation = color ? 'source-over' : 'destination-out'; // color 가 없으면 지우개
    pg.strokeStyle = color || '#000'; pg.lineCap = pg.lineJoin = 'round';
    pg.lineWidth = radius * 2 / SIZE * PS;
    pg.globalAlpha = 0.9;
    pg.beginPath(); pg.moveTo(a, b); pg.lineTo(c2 + 0.01, d); pg.stroke();
    pg.globalAlpha = 1; pg.globalCompositeOperation = 'source-over';
    dirty = true;
  }
  function clearPaint() { pg.clearRect(0, 0, PS, PS); dirty = true; }
  function flushPaint() { if (dirty) { paintTex.needsUpdate = true; dirty = false; } }

  // ---- 풀 ----
  const grass = buildGrass({ heightAt, normalAt, blocked, forestAt, count: lite ? 9000 : 34000, paintTex, wind, r });

  // ---- 나무와 바위 ----
  const trees = buildTrees({ heightAt, normalAt, blocked, inView, forestAt, count: lite ? 320 : 850, wind, r });
  const rocks = buildRocks({ heightAt, normalAt, blocked, inView, r });

  return {
    heightAt, normalAt, isWalkable, blocked, forestAt, mesh, grass: grass.mesh, trees: trees.group, rocks: rocks.mesh,
    colliders: [...trees.colliders, ...rocks.colliders],
    paint, clearPaint, flushPaint, paintCanvas: pc, sites
  };
}

function buildGrass({ heightAt, normalAt, blocked, forestAt, count, paintTex, wind, r }) {
  // 한 포기에 잎 여섯 장: 세 마디로 가늘어지며 바깥으로 살짝 휘어요
  const H = 1, W = 0.05, segs = 3, pos = [], col = [], idx = [], nor = [];
  const br = rng(77);
  for (let b = 0; b < 6; b++) {
    const ang = b / 6 * Math.PI * 2 + br() * 0.8, ox = Math.cos(ang) * 0.05 * br(), oz = Math.sin(ang) * 0.05 * br();
    const lean = 0.12 + br() * 0.22, hb = 0.65 + br() * 0.45, ca = Math.cos(ang), sa = Math.sin(ang);
    const base = pos.length / 3;
    for (let i = 0; i <= segs; i++) {
      const t = i / segs, w = W * (1 - t * 0.92) * 0.5, y = t * H * hb, out = lean * t * t;
      // 잎의 가로 방향은 휘는 방향에 수직
      pos.push(ox + ca * out - sa * w, y, oz + sa * out + ca * w, ox + ca * out + sa * w, y, oz + sa * out - ca * w);
      const k = 0.42 + t * 0.62;
      col.push(k, k, k, k, k, k);
      nor.push(ca * 0.4, 1, sa * 0.4, ca * 0.4, 1, sa * 0.4);
      if (i < segs) { const a = base + i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setIndex(idx);

  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.85 });
  mat.onBeforeCompile = sh => {
    sh.uniforms.uTime = wind;
    sh.uniforms.paintMap = { value: paintTex };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>\nuniform float uTime;\nuniform sampler2D paintMap;\nvarying vec4 vTint;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vec4 ip = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        float hh = position.y * position.y;
        float w = sin(uTime * 1.6 + ip.x * 0.21 + ip.z * 0.17) * 0.6 + sin(uTime * 3.7 + ip.x * 0.9 + ip.z * 0.5) * 0.18;
        transformed.x += w * hh * 0.12;
        transformed.z += w * hh * 0.08;
        vTint = texture2D(paintMap, vec2(ip.x / ${SIZE.toFixed(1)} + 0.5, 0.5 - ip.z / ${SIZE.toFixed(1)}));`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec4 vTint;`)
      .replace('#include <color_fragment>', `#include <color_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb, vTint.rgb * 1.1, vTint.a * 0.85);`);
  };
  const mesh = new THREE.InstancedMesh(geo, mat, count);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), v = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), nn = new THREE.Vector3();
  const c = new THREE.Color(), a = new THREE.Color(0x5d8a2e), b = new THREE.Color(0x9bab52);
  let k = 0, tries = 0;
  while (k < count && tries < count * 6) {
    tries++;
    const ang = r() * Math.PI * 2, rad = Math.sqrt(r()) * MEADOW * 1.45;
    const x = Math.cos(ang) * rad, z = Math.sin(ang) * rad, h = heightAt(x, z);
    if (h < 0.45 || forestAt(x, z) > 0.4 || (rad > MEADOW && r() > 0.5)) continue;
    const st = blocked(x, z, 0.3);
    if (st && !st.grass) continue;
    normalAt(x, z, nn);
    if (nn.y < 0.82) continue;
    q.setFromUnitVectors(up, v.copy(nn).lerp(up, 0.6).normalize());
    q.multiply(new THREE.Quaternion().setFromAxisAngle(up, r() * Math.PI));
    const hs = 0.2 + r() * 0.22, sc = 0.8 + r() * 0.7;
    s.set(sc, hs, sc);
    m.compose(v.set(x, h - 0.02, z), q, s);
    mesh.setMatrixAt(k, m);
    mesh.setColorAt(k, c.copy(a).lerp(b, r()));
    k++;
  }
  mesh.count = k;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  mesh.raycast = () => {};
  return { mesh };
}

function buildTrees({ heightAt, normalAt, blocked, inView, forestAt, count, wind, r }) {
  const bark = new THREE.MeshStandardMaterial({ map: woodTexture(256, [96, 76, 58], true), roughness: 0.95 });
  bark.map.repeat.set(2, 3);
  const leafTex = leafTexture(256);
  const leafMat = new THREE.MeshStandardMaterial({ map: leafTex, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.8 });
  leafMat.onBeforeCompile = sh => {
    sh.uniforms.uTime = wind;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vec4 lp = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        transformed.x += sin(uTime * 2.1 + lp.x * 1.3 + lp.y) * 0.06;
        transformed.y += sin(uTime * 2.7 + lp.z * 1.1) * 0.04;`);
  };

  // ---- 나무 원형: 활엽수 4종, 침엽수 3종. 숲은 이것들을 돌리고 키워서 수백 그루로 만들어요 ----
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  function broadleaf(seed) {
    const q = rng(seed), H = 4.2 + q() * 1.4, parts = [], cards = [];
    const tg = new THREE.CylinderGeometry(0.16, 0.3, H, 9, 4);
    tg.translate(0, H / 2, 0);
    const tp = tg.attributes.position;
    for (let i = 0; i < tp.count; i++) { const yy = tp.getY(i) / H; tp.setX(i, tp.getX(i) + Math.sin(yy * 2.4 + seed) * 0.18 * yy); }
    parts.push(tg);
    const nb = 4 + Math.floor(q() * 3), ends = [];
    for (let b = 0; b < nb; b++) {
      const by = H * (0.5 + q() * 0.35), ba = q() * Math.PI * 2, bl = 1.3 + q() * 0.8;
      const bg = new THREE.CylinderGeometry(0.05, 0.1, bl, 6);
      bg.translate(0, bl / 2, 0); bg.rotateZ(-0.9 - q() * 0.4); bg.rotateY(ba); bg.translate(0, by, 0);
      parts.push(bg);
      ends.push(V(Math.cos(-ba) * bl * 0.75, by + bl * 0.55, Math.sin(-ba) * bl * 0.75));
    }
    ends.push(V(0, H + 0.3, 0));
    for (const e of ends) for (let l = 0; l < 15; l++) {
      const o = V(q() - 0.5, (q() - 0.35) * 0.8, q() - 0.5).normalize().multiplyScalar(q() * 1.4);
      cards.push({ p: e.clone().add(o), s: 1.0 + q() * 0.7, h: 0.24 + q() * 0.06, l: 0.4 + q() * 0.2, stretch: 1 });
    }
    return { trunk: mergeGeometries(parts), cards, H, r: 0.3 };
  }
  function conifer(seed) {
    const q = rng(seed), H = 7 + q() * 4, cards = [];
    const tg = new THREE.CylinderGeometry(0.08, 0.32, H * 0.8, 8, 2);
    tg.translate(0, H * 0.4, 0);
    const layers = 13;
    for (let k = 0; k < layers; k++) {
      const t = k / (layers - 1), y = H * (0.16 + t * 0.84), rad = (1 - t) * 2.0 + 0.2;
      const n = Math.round(5 + (1 - t) * 9);
      for (let i = 0; i < n; i++) {
        const a = i / n * Math.PI * 2 + q() * 0.7, rr = rad * (0.35 + q() * 0.6);
        cards.push({ p: V(Math.cos(a) * rr, y - rr * 0.3, Math.sin(a) * rr), s: 1.0 + (1 - t) * 1.1, h: 0.3 + q() * 0.04, l: 0.2 + q() * 0.1, stretch: 0.7 });
      }
    }
    return { trunk: tg, cards, H, r: 0.32 };
  }
  const protos = [broadleaf(3), broadleaf(8), broadleaf(14), broadleaf(21), conifer(5), conifer(9), conifer(30)];

  // ---- 자리 고르기 ----
  const colliders = [], placed = [];
  const grid = new Map(), cell = 3;
  const key = (x, z) => Math.floor(x / cell) + ',' + Math.floor(z / cell);
  const near = (x, z, d) => {
    const cx = Math.floor(x / cell), cz = Math.floor(z / cell);
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const p of grid.get((cx + i) + ',' + (cz + j)) || []) if (Math.hypot(p.x - x, p.z - z) < d) return true;
    return false;
  };
  const nn = new THREE.Vector3();
  let tries = 0, meadowTrees = 0;
  while (placed.length < count && tries < count * 40) {
    tries++;
    const ang = r() * Math.PI * 2, rad = Math.sqrt(r()) * ISLAND;
    const x = Math.cos(ang) * rad, z = Math.sin(ang) * rad, h = heightAt(x, z);
    if (h < 0.9 || blocked(x, z, 3.5) || inView(x, z)) continue;
    const f = forestAt(x, z);
    const inMeadow = rad < MEADOW * 1.05;
    if (inMeadow) { if (meadowTrees > 24 || r() > 0.08) continue; }
    else if (r() > f * 0.95 + 0.02) continue;
    if (normalAt(x, z, nn).y < 0.72) continue;
    if (near(x, z, inMeadow ? 5 : 2.4 + (1 - f) * 2)) continue;
    const coniferChance = smooth(MEADOW * 1.2, ISLAND * 0.8, rad) * 0.6 + smooth(4, 14, h) * 0.6;
    const k = r() < coniferChance ? 4 + Math.floor(r() * 3) : Math.floor(r() * 4);
    const sc = (0.8 + r() * 0.6) * (inMeadow ? 1 : 1.1);
    const p = { x, z, y: h - 0.1, k, sc, rot: r() * Math.PI * 2 };
    placed.push(p);
    const kk = key(x, z); if (!grid.has(kk)) grid.set(kk, []); grid.get(kk).push(p);
    if (inMeadow) meadowTrees++;
    if (rad < MEADOW * 1.4) colliders.push({ x, z, r: protos[k].r * sc, h: h + protos[k].H * sc });
  }

  // ---- 인스턴스로 그리기 ----
  const group = new THREE.Group();
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sv = new THREE.Vector3(), c = new THREE.Color(), up = V(0, 1, 0), pv = new THREE.Vector3();
  protos.forEach((P, k) => {
    const mine = placed.filter(p => p.k === k);
    if (!mine.length) return;
    const tm = new THREE.InstancedMesh(P.trunk, bark, mine.length);
    mine.forEach((p, i) => { q.setFromAxisAngle(up, p.rot); m.compose(pv.set(p.x, p.y, p.z), q, sv.setScalar(p.sc)); tm.setMatrixAt(i, m); });
    tm.castShadow = tm.receiveShadow = true;
    tm.raycast = () => {};
    group.add(tm);
  });
  let total = 0; for (const p of placed) total += protos[p.k].cards.length;
  const lg = new THREE.PlaneGeometry(1.4, 1.4);
  const lm = new THREE.InstancedMesh(lg, leafMat, total);
  const tq = new THREE.Quaternion(), lp = new THREE.Vector3();
  let i = 0;
  for (const p of placed) {
    tq.setFromAxisAngle(up, p.rot);
    const tint = (r() - 0.5) * 0.05;
    for (const L of protos[p.k].cards) {
      lp.copy(L.p).applyQuaternion(tq).multiplyScalar(p.sc).add(pv.set(p.x, p.y, p.z));
      q.setFromEuler(e.set(r() * Math.PI, r() * Math.PI, r() * Math.PI));
      const s0 = L.s * p.sc;
      m.compose(lp, q, sv.set(s0, s0 * L.stretch + s0 * (1 - L.stretch) * 0.3, s0));
      lm.setMatrixAt(i, m);
      lm.setColorAt(i, c.setHSL(L.h + tint, 0.45, L.l));
      i++;
    }
  }
  lm.castShadow = lm.receiveShadow = true;
  lm.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: leafTex, alphaTest: 0.45 });
  lm.raycast = () => {};
  group.add(lm);
  return { group, colliders, count: placed.length };
}

function buildRocks({ heightAt, normalAt, blocked, inView, r }) {
  const nn0 = new THREE.Vector3();
  const list = [], colliders = [];
  const sx = new SimplexNoise({ random: r });
  let tries = 0;
  while (list.length < 46 && tries < 1200) {
    tries++;
    const ang = r() * Math.PI * 2, rad = ISLAND * (0.12 + r() * 0.85);
    const x = Math.cos(ang) * rad, z = Math.sin(ang) * rad;
    if (blocked(x, z, 2) || inView(x, z)) continue;
    const s = 0.5 + r() * 1.4;
    let g = new THREE.IcosahedronGeometry(1, 4);
    g.deleteAttribute('normal'); g.deleteAttribute('uv');
    g = mergeVertices(g);
    const p = g.attributes.position, col = [];
    for (let i = 0; i < p.count; i++) {
      const vx = p.getX(i), vy = p.getY(i), vz = p.getZ(i);
      const k = 1 + sx.noise3d(vx * 1.3 + x, vy * 1.3, vz * 1.3 + z) * 0.28 + sx.noise3d(vx * 3.2, vy * 3.2 + x, vz * 3.2) * 0.08;
      p.setXYZ(i, vx * k * s * 1.2, vy * k * s * 0.7, vz * k * s);
      const m = 0.72 + (k - 0.75) * 0.6 + sx.noise3d(vx * 6, vy * 6, vz * 6 + x) * 0.06 + (vy > 0.5 ? 0.04 : 0);
      col.push(m * 0.98, m * 0.95, m * 0.88);
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.computeVertexNormals();
    g.rotateY(r() * Math.PI);
    g.translate(x, heightAt(x, z) + s * 0.15, z);
    list.push(g);
    colliders.push({ x, z, r: s * 1.0, h: heightAt(x, z) + s * 0.8 });
  }
  const mat = new THREE.MeshStandardMaterial({ color: 0x847e74, vertexColors: true, roughness: 0.9 });
  const mesh = new THREE.Mesh(mergeGeometries(list), mat);
  mesh.castShadow = mesh.receiveShadow = true;
  return { mesh, colliders };
}
