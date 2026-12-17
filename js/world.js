// 세계의 중심: 하늘과 시간, 지형, 물리, 건축물, 도구, 그리고 toys 폴더의 요소들을 한데 묶어요.
// 요소끼리는 world.emit / world.on (사건)과 world.provide / world.get (서로의 기능)으로 이야기해요.
import * as THREE from 'three';
import { L as tr } from './i18n.js';
import { OrbitControls } from 'three/addons/OrbitControls.js';
import { Sky } from 'three/addons/Sky.js';
import { buildTerrain, ISLAND, SEA, MEADOW } from './terrain.js';
import { createPhysics } from './physics.js';
import { buildLandmark, DEFAULTS } from './landmarks.js';
import { normalTexture, glowSprite } from './textures.js';

const TAU = Math.PI * 2;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const HOME = { target: new THREE.Vector3(-1, 0.5, -1), dir: new THREE.Vector3(0.55, 0.52, 0.66), dist: 64 };

export async function start({ SITE, settings, ui, store }) {
  const { lite, calm } = settings;
  const stage = ui.stage, canvas = ui.canvas;
  const clock = new THREE.Clock(false);
  let T = 0; // 탭을 다녀와도 처음으로 돌아가지 않는 누적 시간
  ui.loading(tr('세계를 만드는 중', 'Building the world'));

  // ---- 1. 요소(toys) 불러오기 ----
  const names = (SITE.toys || []).filter(n => /^[\w-]+$/.test(n));
  const mods = await Promise.all(names.map(n => import(`../toys/${n}.js`).then(m => m.default).catch(err => { console.warn(`요소 "${n}"을(를) 불러오지 못했어요`, err); return null; })));
  const defs = mods.filter(d => d && typeof d.create === 'function');

  // ---- 2. 자리 정하기 ----
  const sites = [];
  const secs = (SITE.sections || []).map(s => {
    const d = DEFAULTS[s.id] || {};
    const at = s.at || d.at || [0, 0];
    const site = { id: 'sec-' + s.id, x: at[0], z: at[1], r: d.r || 3, face: s.face ?? d.face ?? 0, model: s.model || d.model };
    sites.push(site);
    return { ...s, site };
  });
  for (const d of defs) if (d.site) { d._site = { face: 0, ...d.site, id: d.id }; sites.push(d._site); }

  // ---- 3. 지형 ----
  const wind = { value: 0 };
  await new Promise(r => setTimeout(r, 0));
  const terrain = buildTerrain({ sites, lite, wind });

  // ---- 4. 렌더러, 장면, 카메라 ----
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !lite, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, lite ? 1 : 1.6));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.55;

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0xc8d6e0, 170, 720);
  const camera = new THREE.PerspectiveCamera(40, 1, 0.3, 5000);
  camera.position.copy(HOME.target).addScaledVector(HOME.dir.clone().normalize(), HOME.dist);

  const controls = new OrbitControls(camera, canvas);
  Object.assign(controls, { enableDamping: true, dampingFactor: 0.07, enablePan: true, screenSpacePanning: false, panSpeed: 1.1, minDistance: 8, maxDistance: 230, maxPolarAngle: 1.42, minPolarAngle: 0.12, autoRotate: !calm, autoRotateSpeed: 0.22, zoomSpeed: 0.8, rotateSpeed: 0.6 });
  controls.target.copy(HOME.target);
  const LOOK_BUTTONS = { LEFT: THREE.MOUSE.PAN, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.ROTATE }; // 왼쪽 끌기: 옮기기, 오른쪽 끌기: 돌리기
  const TOOL_BUTTONS = { LEFT: -1, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.ROTATE };
  controls.mouseButtons = { ...LOOK_BUTTONS };

  // ---- 5. 하늘, 빛, 바다 ----
  const sky = new Sky(); sky.scale.setScalar(4000); scene.add(sky);
  const skyEnv = new Sky(); skyEnv.scale.setScalar(50);
  const envScene = new THREE.Scene(); envScene.add(skyEnv);
  for (const s of [sky, skyEnv]) {
    const u = s.material.uniforms;
    u.turbidity.value = 5.5; u.rayleigh.value = 1.4; u.mieCoefficient.value = 0.004; u.mieDirectionalG.value = 0.82;
  }
  const pmrem = new THREE.PMREMGenerator(renderer);
  let envRT = null;

  const sun = new THREE.DirectionalLight(0xfff2e0, 3);
  sun.castShadow = true;
  const S = 46; // 그림자 상자: 보는 곳을 따라다녀요
  Object.assign(sun.shadow.camera, { left: -S, right: S, top: S, bottom: -S, near: 1, far: 220 });
  sun.shadow.mapSize.set(lite ? 1024 : 2048, lite ? 1024 : 2048);
  sun.shadow.bias = -0.0003; sun.shadow.normalBias = 0.04;
  const hemi = new THREE.HemisphereLight(0xcfe3ff, 0x4a5a32, 0.5);
  scene.add(sun, sun.target, hemi);

  const oceanNormal = normalTexture(256, 41, 2.5, [8, 16, 32], 1);
  oceanNormal.repeat.set(140, 140);
  const ocean = new THREE.Mesh(new THREE.CircleGeometry(900, 96), new THREE.MeshStandardMaterial({ color: 0x0f3546, roughness: 0.08, metalness: 0.1, normalMap: oceanNormal, normalScale: new THREE.Vector2(0.3, 0.3), transparent: true, opacity: 0.9 }));
  ocean.rotation.x = -Math.PI / 2; ocean.position.y = SEA; ocean.receiveShadow = true;
  ocean.userData.noPick = true;
  scene.add(ocean);
  // 섬 둘레 밖의 깊은 바다 바닥 (바다 빛이 어디서나 같게)
  const seaFloor = new THREE.Mesh(new THREE.CircleGeometry(900, 64), new THREE.MeshStandardMaterial({ color: 0x0f3546, roughness: 1 }));
  seaFloor.rotation.x = -Math.PI / 2; seaFloor.position.y = SEA - 3.6; seaFloor.userData.noPick = true;
  scene.add(seaFloor);

  // 별과 달
  const starGeo = new THREE.BufferGeometry(), sp = [];
  for (let i = 0; i < 1500; i++) { const u = Math.random() * 0.95 + 0.05, a = Math.random() * TAU, q = Math.sqrt(1 - u * u); sp.push(Math.cos(a) * q * 1500, u * 1500, Math.sin(a) * q * 1500); }
  starGeo.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
  const starMat = new THREE.PointsMaterial({ color: 0xffffff, size: 2, sizeAttenuation: false, transparent: true, opacity: 0, depthWrite: false, fog: false });
  const stars = new THREE.Points(starGeo, starMat); scene.add(stars);
  const moon = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowSprite(64), color: 0xf3f0e6, fog: false, transparent: true, opacity: 0, depthWrite: false }));
  moon.scale.setScalar(70); scene.add(moon);

  // ---- 6. 지형 붙이기 ----
  scene.add(terrain.mesh, terrain.grass, terrain.trees, terrain.rocks);

  // ---- 7. 사건, 물리 ----
  const handlers = {}, services = {};
  const bus = {
    on(n, f) { (handlers[n] ||= []).push(f); return () => { handlers[n] = handlers[n].filter(x => x !== f); }; },
    emit(n, d) { for (const f of handlers[n] || []) { try { f(d); } catch (e) { console.warn(e); } } },
    provide(n, api) { services[n] = api; },
    get(n) { return services[n]; }
  };
  const physics = createPhysics({ heightAt: terrain.heightAt, normalAt: terrain.normalAt, emit: bus.emit });
  for (const c of terrain.colliders) physics.addCylinder({ x: c.x, z: c.z, r: c.r, y0: -5, y1: c.h, bounce: 0.35 });
  // 바다: 공이 떠서 천천히 밀려나요
  physics.addWater({
    contains: (x, z) => Math.hypot(x, z) > ISLAND * 0.6 && terrain.heightAt(x, z) < SEA,
    level: x => SEA + Math.sin(x * 0.4 + T * 1.3) * 0.05,
    drag: 1.2,
    onEnter: (b, speed) => bus.emit('splash', { x: b.pos.x, z: b.pos.z, speed, body: b, sea: true }),
    onInside: (b, dt) => { const d = Math.hypot(b.pos.x, b.pos.z) || 1; b.vel.x += b.pos.x / d * 0.2 * dt; b.vel.z += b.pos.z / d * 0.2 * dt; }
  });

  // ---- 8. 소리 ----
  let actx = null, master = null;
  function audio() {
    if (!settings.sound) return null;
    try {
      if (!actx) { actx = new (window.AudioContext || window.webkitAudioContext)(); master = actx.createGain(); master.gain.value = 0.8; master.connect(actx.destination); }
      if (actx.state === 'suspended') actx.resume();
    } catch { return null; }
    return actx;
  }
  // partials: [[배수, 크기, 파형], ...] 로 배음을 더해요
  function tone(freq, { dur = 0.8, type = 'sine', gain = 0.15, partials = [], when = 0, pan = 0 } = {}) {
    const a = audio(); if (!a) return;
    const t = a.currentTime + when;
    const out = a.createStereoPanner ? a.createStereoPanner() : a.createGain();
    if (out.pan) out.pan.value = clamp(pan, -1, 1);
    out.connect(master);
    [[1, 1, type], ...partials].forEach(([mul, g, ty]) => {
      const o = a.createOscillator(), e = a.createGain();
      o.type = ty || 'sine'; o.frequency.value = freq * mul;
      const d = dur / (mul > 1 ? Math.sqrt(mul) * 1.5 : 1);
      e.gain.setValueAtTime(0.0001, t); e.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain * g), t + 0.004); e.gain.exponentialRampToValueAtTime(0.0001, t + d);
      o.connect(e).connect(out); o.start(t); o.stop(t + d + 0.05);
    });
  }
  function noise({ dur = 0.3, gain = 0.2, freq = 1200, q = 0.7, type = 'lowpass', sweep = 0, pan = 0 } = {}) {
    const a = audio(); if (!a) return;
    const n = Math.floor(a.sampleRate * dur), buf = a.createBuffer(1, n, a.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 2;
    const s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
    f.type = type; f.frequency.value = freq; f.Q.value = q; g.gain.value = gain;
    if (sweep) f.frequency.exponentialRampToValueAtTime(Math.max(40, freq * sweep), a.currentTime + dur);
    const out = a.createStereoPanner ? a.createStereoPanner() : a.createGain();
    if (out.pan) out.pan.value = clamp(pan, -1, 1);
    s.buffer = buf; s.connect(f).connect(g).connect(out).connect(master); s.start();
  }
  // 소리가 난 자리를 화면 좌우로 나눠 들려줘요
  const _pv = new THREE.Vector3();
  function panAt(pos) { _pv.copy(pos).project(camera); return clamp(_pv.x * 0.8, -0.8, 0.8); }
  function volAt(pos) { return clamp(1.4 - pos.distanceTo(camera.position) / 90, 0.15, 1); }
  let lastThud = 0;
  bus.on('impact', e => {
    const now = performance.now();
    if (now - lastThud < 45 || e.speed < 1.5) return;
    lastThud = now;
    const v = volAt(e.pos), pan = panAt(e.pos);
    if (e.kind === 'ball') tone(700 + Math.random() * 250, { dur: 0.05, gain: Math.min(0.1, e.speed * 0.016) * v, type: 'triangle', pan });
    else noise({ dur: 0.12, gain: Math.min(0.2, e.speed * 0.03) * v, freq: 220 + e.speed * 40, pan });
  });

  // ---- 9. 시간 ----
  const now = new Date();
  const savedT = store.get('time', null);
  const freshT = savedT && typeof savedT === 'object' && Date.now() - savedT.at < 3600e3 ? savedT.h : null; // 한 시간 지나면 다시 실제 시각
  const time = { h: freshT ?? (now.getHours() + now.getMinutes() / 60), playing: store.get('timePlay', !calm), speed: 1 / 30 }; // 실제 1초에 세계 2분
  let day = 1, lastEnvH = -99, lastEnvAt = 0, envTimer = 0, nightState = null, skyDirty = false, saveT = 0;
  const sunDir = new THREE.Vector3();
  const C = { fogDay: new THREE.Color(0xc4d4df), fogDusk: new THREE.Color(0xe2b08b), fogNight: new THREE.Color(0x0a1120), moonLight: new THREE.Color(0x9db4ff), skyHemi: new THREE.Color(0xcfe3ff), nightHemi: new THREE.Color(0x3d5285) };
  const isNight = () => day < 0.15;
  const lightDir = new THREE.Vector3(0, 1, 0);
  const _sr = new THREE.Vector3(), _su = new THREE.Vector3(), _upY = new THREE.Vector3(0, 1, 0), _upZ = new THREE.Vector3(0, 0, 1);
  function updateSky(force = false) {
    const h = time.h;
    const elev = Math.sin((h - 6) / 12 * Math.PI) * 1.1;
    const az = (h / 24) * TAU + 2.2;
    sunDir.set(Math.cos(elev) * Math.cos(az), Math.sin(elev), Math.cos(elev) * Math.sin(az)).normalize();
    for (const s of [sky, skyEnv]) s.material.uniforms.sunPosition.value.copy(sunDir);
    day = smooth(-0.08, 0.3, sunDir.y);
    const dusk = smooth(0.35, 0.02, Math.abs(sunDir.y)) * smooth(-0.15, 0.02, sunDir.y);
    const nightDir = _pv.copy(sunDir).negate();
    lightDir.copy(sunDir.y > -0.05 ? sunDir : nightDir);
    sun.intensity = 3.2 * day + (1 - day) * 0.9;
    sun.color.setRGB(1, 0.8 + day * 0.16 - dusk * 0.25, 0.64 + day * 0.28 - dusk * 0.3).lerp(C.moonLight, 1 - day);
    hemi.intensity = 0.5 + day * 0.07;
    hemi.color.copy(C.skyHemi).lerp(C.nightHemi, 1 - day);
    starMat.opacity = smooth(0.15, 0, day) * 0.9;
    moon.position.copy(nightDir).multiplyScalar(1400);
    moon.material.opacity = smooth(0.25, 0, day);
    scene.fog.color.copy(C.fogDay).lerp(C.fogDusk, dusk * 0.7).lerp(C.fogNight, 1 - day);
    renderer.toneMappingExposure = 0.5 + (1 - day) * 0.55;
    scene.environmentIntensity = 0.3 + day * 0.55;
    const nowMs = performance.now();
    // 주변 반사(환경맵)만 조금씩 나눠서 다시 만들어요 (무거워서). 변화가 작아 끊겨 보이지 않아요.
    if (force || (Math.abs(h - lastEnvH) > 0.05 && nowMs - lastEnvAt > 600)) {
      lastEnvH = h; lastEnvAt = nowMs;
      envRT?.dispose();
      envRT = pmrem.fromScene(envScene, 0, 0.1, 200);
      scene.environment = envRT.texture;
    }
    ui.setTime?.(h, time.playing);
    const n = isNight();
    if (n !== nightState) { nightState = n; document.documentElement.dataset.sky = n ? 'night' : 'day'; }
    bus.emit('time', { h, day, night: n });
  }
  updateSky(true);
  ui.onTime?.({
    set(h) {
      time.h = ((h % 24) + 24) % 24; skyDirty = true; ui.setTime?.(time.h, time.playing);
      clearTimeout(saveT); saveT = setTimeout(() => store.set('time', { h: time.h, at: Date.now() }), 400);
    },
    toggle() { time.playing = !time.playing; store.set('timePlay', time.playing); ui.setTime?.(time.h, time.playing); }
  });

  // ---- 10. 누르기, 도구 ----
  const clicks = [], solids = [terrain.mesh];
  // 들어간 사람이 가까이 가서 쓸 수 있는 것들 (건물, 불꽃 발사대, 공 비탈, 실로폰, 연못…)
  const spots = [];
  bus.provide('spots', { list: () => spots });
  function clickable(obj, opt) {
    if (typeof opt === 'function') opt = { click: opt };
    const e = { obj, opt };
    clicks.push(e); obj.userData._click = e;
    return () => { const i = clicks.indexOf(e); if (i >= 0) clicks.splice(i, 1); delete obj.userData._click; };
  }
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  function pick(ev, { only } = {}) {
    const r = canvas.getBoundingClientRect();
    ndc.set((ev.clientX - r.left) / r.width * 2 - 1, -(ev.clientY - r.top) / r.height * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const list = only || [...solids, ...clicks.map(c => c.obj)];
    for (const h of ray.intersectObjects(list, true)) {
      if (!h.object.visible || h.object.userData.noPick) continue;
      let o = h.object;
      while (o && !o.userData._click) o = o.parent;
      return { hit: h, point: h.point, object: h.object, entry: o ? o.userData._click : null, ray: ray.ray };
    }
    return { hit: null, point: null, entry: null, ray: ray.ray };
  }

  // 화면 광선이 높이 y 인 수평면과 만나는 점 (끌기용)
  const _pl = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  function rayToPlane(r, y, out = new THREE.Vector3()) { _pl.constant = -y; return r.intersectPlane(_pl, out); }

  const tools = new Map();
  let tool = null;
  function addTool(t) {
    tools.set(t.id, t);
    ui.addTool?.(t, () => selectTool(t.id));
    return t;
  }
  function selectTool(id) {
    let next = tools.get(id) || tools.get('look');
    if (tool === next && id !== 'look') next = tools.get('look');
    tool?.onDeselect?.();
    tool = next;
    const look = tool.id === 'look', free = look || tool.orbitIdle; // orbitIdle: 누르기 전에는 화면을 옮겨 볼 수 있는 도구
    controls.mouseButtons = free ? { ...LOOK_BUTTONS } : { ...TOOL_BUTTONS };
    controls.touches = free ? { ONE: THREE.TOUCH.PAN, TWO: THREE.TOUCH.DOLLY_ROTATE } : { ONE: -1, TWO: THREE.TOUCH.DOLLY_ROTATE };
    canvas.style.cursor = tool.cursor || (look ? 'grab' : 'crosshair');
    tool.onSelect?.();
    ui.setTool?.(tool);
    if (tool.hint && !look) ui.toast(tool.hint);
    bus.emit('tool', tool.id);
  }
  const NAV_HINT = tr('왼쪽으로 끌면 화면을 옮기고, 오른쪽으로 끌면 돌려요. 휠로 가까이·멀리 봐요.', 'Drag to move the view, right-drag to turn it, scroll to zoom.');
  const NAV_HINT_TOUCH = tr('한 손가락으로 화면을 옮기고, 두 손가락으로 돌리거나 확대해요.', 'One finger moves the view; two fingers turn and zoom.');
  addTool({ id: 'look', name: tr('둘러보기', 'Look'), icon: 'look', key: '1', hint: NAV_HINT });

  let down = null, dragging = false, dragId = null, hoverEntry = null, grab = null;
  stage.addEventListener('pointerdown', ev => {
    if (ev.target !== canvas) return;
    if ((grab && ev.pointerId !== grab.id) || (dragging && ev.pointerId !== dragId)) return; // 두 번째 손가락은 무시(확대·회전은 그대로)
    idle(); audio();
    const p = pick(ev);
    down = { x: ev.clientX, y: ev.clientY, p, t: performance.now() };
    const primary = ev.button === 0 || ev.pointerType !== 'mouse';
    // 끌 수 있는 물체(공, 동물, 물)는 둘러보기에서도 회전보다 먼저 잡혀요.
    const dg = p.entry?.opt.drag;
    if (primary && dg && (tool.id === 'look' || p.entry.opt.always) && !tool.blockDrag) {
      const st = dg.start?.(p, ev);
      if (st !== false) {
        grab = { dg, st, moved: false, id: ev.pointerId };
        controls.enabled = false;
        try { canvas.setPointerCapture(ev.pointerId); } catch {}
        canvas.style.cursor = 'grabbing';
        ev.stopPropagation();
        return;
      }
    }
    if (tool.id !== 'look' && primary && tool.down && (tool.exclusive?.() || !(p.entry && p.entry.opt.always))) {
      dragging = true; dragId = ev.pointerId;
      try { canvas.setPointerCapture(ev.pointerId); } catch {}
      tool.down(p, ev);
    }
  }, { capture: true });
  canvas.addEventListener('pointermove', ev => {
    if (grab) {
      if (ev.pointerId !== grab.id) return;
      if (down && Math.hypot(ev.clientX - down.x, ev.clientY - down.y) > 6) grab.moved = true;
      grab.dg.move?.(pick(ev), ev, grab); return;
    }
    if (dragging) { if (ev.pointerId === dragId) tool.move?.(pick(ev), ev); return; }
    if (ev.pointerType !== 'mouse' || ev.buttons) return;
    hoverEv = ev; // 마우스를 올린 곳 확인은 한 프레임에 한 번만 (frame 에서)
  });
  let hoverEv = null;
  function doHover() {
    const ev = hoverEv; hoverEv = null;
    if (grab || dragging) return;
    const p = pick(ev);
    tool.hover?.(p, ev);
    const e = p.entry;
    if (e !== hoverEntry) {
      hoverEntry?.opt.hoverOff?.(); hoverEntry = e; hoverEntry?.opt.hoverOn?.();
      if (tool.id === 'look') canvas.style.cursor = e ? 'pointer' : 'grab';
    }
    ui.tip(e?.opt.hint || '', ev.clientX, ev.clientY);
  }
  canvas.addEventListener('pointerleave', () => { hoverEv = null; ui.tip(''); tool.hover?.(null); });
  addEventListener('pointerup', ev => {
    if (grab) {
      if (ev.pointerId !== grab.id) return;
      const g = grab; grab = null; controls.enabled = true;
      canvas.style.cursor = tool.cursor || (tool.id === 'look' ? 'grab' : 'crosshair');
      g.dg.end?.(pick(ev), ev, g);
      if (!g.moved && down && performance.now() - down.t < 650 && down.p.entry?.opt.click) down.p.entry.opt.click(down.p, ev);
      down = null; return;
    }
    if (dragging) { if (ev.pointerId !== dragId) return; dragging = false; tool.up?.(pick(ev), ev); down = null; return; }
    if (down && Math.hypot(ev.clientX - down.x, ev.clientY - down.y) < 7 && performance.now() - down.t < 650) {
      if (down.p.entry?.opt.click) down.p.entry.opt.click(down.p, ev);
      else tool.click?.(down.p, ev);
    }
    down = null;
  });
  addEventListener('pointercancel', ev => { if (grab && ev.pointerId !== grab.id) return; if (dragging && ev.pointerId !== dragId) return; if (grab) { const g = grab; grab = null; controls.enabled = true; g.dg.end?.(null, null, g); } if (dragging) { dragging = false; tool.up?.(null); } down = null; });
  addEventListener('keydown', e => {
    if (e.target.closest?.('input, textarea, [contenteditable]')) return;
    if (e.key === 'Escape' && tool.id !== 'look') selectTool('look');
    for (const t of tools.values()) if (t.key && e.key === t.key && !e.metaKey && !e.ctrlKey) selectTool(t.id);
  });

  let idleTimer = 0;
  function idle() { controls.autoRotate = false; clearTimeout(idleTimer); if (!calm) idleTimer = setTimeout(() => { if (tool.id === 'look') controls.autoRotate = true; }, 25000); }
  controls.addEventListener('start', () => { idle(); fly = null; }); // 끌기 시작하면 날아가던 화면을 멈춰요

  // 카메라 날아가기
  let fly = null;
  function flyTo(target, dist = 22, dir = null) {
    const from = { t: controls.target.clone(), p: camera.position.clone() };
    const d = (dir ? dir.clone() : camera.position.clone().sub(controls.target)).normalize();
    d.y = Math.max(d.y, 0.32); d.normalize();
    fly = { from, to: { t: target.clone(), p: target.clone().addScaledVector(d, dist) }, k: calm ? 0.999 : 0 };
    idle();
  }

  // ---- 11. 이름표 ----
  const labels = [];
  function addLabel(text, obj, dy, onClick, cls = '') {
    const el = ui.label(text, onClick, cls);
    const l = { el, obj, dy, x: -1, y: -1, vis: null, w: 0, h: 0 };
    labels.push(l);
    // 크기는 바뀔 때만 다시 재요 (매 프레임 재면 화면 배치를 다시 계산하느라 버벅여요)
    const measure = () => { l.w = el.offsetWidth; l.h = el.offsetHeight; l.x = -1; };
    if (globalThis.ResizeObserver) new ResizeObserver(measure).observe(el); else requestAnimationFrame(measure);
    return el;
  }
  const tmp = new THREE.Vector3();
  function placeLabels(w, h) {
    for (const l of labels) {
      tmp.setFromMatrixPosition(l.obj.matrixWorld); tmp.y += l.dy;
      const dist = tmp.distanceTo(camera.position);
      tmp.project(camera);
      const vis = tmp.z < 1 && Math.abs(tmp.x) < 1.05 && Math.abs(tmp.y) < 1.05 && dist < 115;
      if (vis !== l.vis) { l.vis = vis; l.el.style.visibility = vis ? 'visible' : 'hidden'; }
      if (!vis) continue;
      // 소수점 위치 그대로 옮겨요: 1px 단위로 반올림하면 화면이 천천히 돌 때 이름표가 계단처럼 떨려요
      if (!l.w && !l.h) { l.w = l.el.offsetWidth; l.h = l.el.offsetHeight; }
      const x = Math.round(((tmp.x * 0.5 + 0.5) * w - l.w / 2) * 20) / 20, y = Math.round(((-tmp.y * 0.5 + 0.5) * h - l.h - 9) * 20) / 20;
      if (x !== l.x || y !== l.y) { l.x = x; l.y = y; l.el.style.transform = `translate3d(${x}px, ${y}px, 0)`; }
      const op = (Math.round(clamp(1.7 - dist / 70, 0.4, 1) * 20) / 20).toFixed(2); if (op !== l.op) { l.op = op; l.el.style.opacity = op; }
    }
  }

  // ---- 12. 건축물 (홈페이지 내용) ----
  const glows = [], ticks = [], secObjs = {};
  for (const s of secs) {
    const L = buildLandmark(s.site.model, SITE);
    const g = L.group;
    g.position.set(s.site.x, s.site.level, s.site.z);
    g.rotation.y = s.site.face;
    g.traverse(o => { if (o.isMesh) { o.castShadow = o.castShadow !== false; o.receiveShadow = true; } });
    scene.add(g);
    g.updateMatrixWorld(true);
    solids.push(g);
    glows.push(...L.glows);
    if (L.tick) ticks.push(L.tick);
    for (const c of L.colliders) {
      const center = new THREE.Vector3(c.x, c.y, c.z).applyMatrix4(g.matrixWorld);
      physics.addBox({ center, half: new THREE.Vector3(c.w / 2, c.h / 2, c.d / 2), quat: g.quaternion, bounce: 0.35 });
    }
    const center = new THREE.Vector3(s.site.x, s.site.level + L.height * 0.45, s.site.z);
    const facing = new THREE.Vector3(Math.sin(s.site.face), 0.5, Math.cos(s.site.face));
    const focus = { center, facing, dist: Math.max(13, L.radius * 3.4) };
    secObjs[s.id] = focus;
    const open = () => { ui.openSection(s.id); flyTo(focus.center, focus.dist, focus.facing); };
    clickable(g, { click: open, hint: tr(`${s.title} 열기`, `Open ${s.title}`), always: true });
    spots.push({ id: s.id, x: s.site.x, z: s.site.z, r: L.radius || s.site.r, label: tr(`${s.title} 보기`, `Read ${s.title}`), use: () => ui.openSection(s.id) });
    addLabel(s.title, g, L.height + 0.7, open, 'sec');
  }

  // ---- 13. 요소(toys) 만들기 ----
  const updates = [];
  const ctxBase = {
    refit: () => fit(),
    THREE, scene, camera, renderer, controls, lite, calm, store, ISLAND, SEA, MEADOW, SITE,
    terrain: { heightAt: terrain.heightAt, normalAt: terrain.normalAt, isWalkable: terrain.isWalkable, blocked: terrain.blocked, paint: terrain.paint, clearPaint: terrain.clearPaint, mesh: terrain.mesh, sites },
    physics,
    world: { ...bus, time: () => time.h, isNight, day: () => day, sunDir: () => sunDir, elapsed: () => T },
    tools: { add: addTool, select: selectTool, current: () => tool },
    clickable, rayToPlane, addSolid: o => solids.push(o), addLabel, pick, toast: ui.toast, flyTo,
    sound: { tone, noise, audio, panAt, volAt }, addGlow: m => glows.push(m), ui
  };
  for (const d of defs) {
    const site = d._site;
    const root = new THREE.Group();
    root.name = d.id;
    if (site) { root.position.set(site.x, site.level, site.z); root.rotation.y = site.face; }
    scene.add(root);
    root.updateMatrixWorld(true);
    try {
      const api = (await d.create({ ...ctxBase, root, site })) || {};
      if (api.update) updates.push(api);
      if (api.use && site) spots.push({ id: d.id, x: site.x, z: site.z, r: api.useRadius ?? site.r, label: api.useLabel || d.name, use: api.use });
      if (d.label !== false && site) addLabel(d.name, root, d.labelY ?? 2.6, () => { api.activate ? api.activate() : ui.toast(d.hint || d.name); }, 'toy');
    } catch (err) { console.warn(`요소 "${d.id}" 만들기 실패`, err); }
  }
  selectTool('look');

  // ---- 14. 크기 ----
  let W = 1, H = 1, inset = 0;
  function fit() {
    W = stage.clientWidth || 1; H = stage.clientHeight || 1;
    renderer.setSize(W, H, false);
    camera.aspect = W / H;
    camera.fov = camera.userData.fpFov ?? (camera.aspect < 0.75 ? 56 : camera.aspect < 1.2 ? 46 : 38);
    if (inset) camera.setViewOffset(W, H, -inset / 2, 0, W, H); else camera.clearViewOffset();
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(fit).observe(stage); fit();

  // ---- 15. 매 프레임 ----
  // 화면이 버거우면 해상도를 조금씩 낮추고, 여유가 생기면 다시 올려요.
  const maxPR = Math.min(window.devicePixelRatio || 1, lite ? 1 : 1.6), minPR = Math.min(maxPR, 0.6);
  let pr = maxPR, frameAvg = 1 / 60, adaptT = 0, warm = 0;
  function adapt(rawDt) {
    if (rawDt > 0.5) return; // 탭 전환 등은 빼고
    warm += rawDt; if (warm < 3) return; // 처음 몇 초는 불러오기 중이라 빼요
    frameAvg += (rawDt - frameAvg) * 0.05;
    adaptT += rawDt;
    if (adaptT < 1.5) return;
    let next = pr;
    if (frameAvg > 1 / 38 && pr > minPR) next = Math.max(minPR, pr - 0.15);
    else if (frameAvg < 1 / 57 && pr < maxPR) next = Math.min(maxPR, pr + 0.1);
    adaptT = 0;
    if (Math.abs(next - pr) > 0.01) { pr = next; renderer.setPixelRatio(pr); fit(); }
  }

  let running = false, visible = true;
  function frame() {
    if (document.hidden || !visible) { running = false; clock.stop(); return; }
    const rawDt = clock.getDelta(), dt = Math.min(rawDt, 0.05);
    T += dt; const t = T;
    wind.value += dt * (calm ? 0.35 : 1);
    if (time.playing) {
      // 시간은 화면이 느려도 실제 시간대로 흘러요 (시계 바늘은 매 프레임 움직여요)
      const tdt = Math.min(rawDt, 5);
      time.h = (time.h + tdt * time.speed) % 24;
      skyDirty = true; // 해·하늘·빛은 매 프레임 이어서 움직여요
    }
    if (skyDirty) { skyDirty = false; updateSky(); }
    adapt(rawDt);
    if (fly) {
      fly.k = Math.min(1, fly.k + Math.min(rawDt, 0.25) / 1.4);
      const e = fly.k < 0.5 ? 4 * fly.k ** 3 : 1 - (-2 * fly.k + 2) ** 3 / 2;
      controls.target.lerpVectors(fly.from.t, fly.to.t, e);
      camera.position.lerpVectors(fly.from.p, fly.to.p, e);
      if (fly.k >= 1) fly = null;
    }
    controls.update();
    // 옮기다 섬 밖으로 너무 멀리 나가지 않게 (화면 중심을 섬 근처에 묶어요)
    if (controls.enabled) {
      const tg = controls.target, rr = Math.hypot(tg.x, tg.z), lim = ISLAND * 1.15;
      if (rr > lim) { const k = lim / rr; _pv.set(tg.x * k - tg.x, 0, tg.z * k - tg.z); tg.add(_pv); camera.position.add(_pv); }
    }
    physics.step(dt);
    for (const u of updates) { try { u.update(dt, t); } catch (e) { console.warn(e); u.update = () => {}; } }
    // 그림자 상자는 보는 곳을 따라가되 그림자 칸 크기 단위로만 움직여요 (그림자 테두리 떨림 방지)
    {
      const texel = (2 * S) / sun.shadow.mapSize.x, tp = controls.target;
      _sr.crossVectors(Math.abs(lightDir.y) > 0.999 ? _upZ : _upY, lightDir).normalize(); _su.crossVectors(lightDir, _sr);
      const qa = Math.round(tp.dot(_sr) / texel) * texel, qb = Math.round(tp.dot(_su) / texel) * texel;
      sun.target.position.copy(_sr).multiplyScalar(qa).addScaledVector(_su, qb).addScaledVector(lightDir, tp.dot(lightDir));
    }
    sun.position.copy(sun.target.position).addScaledVector(lightDir, 110);
    for (const k of ticks) k(t);
    const g = isNight() ? 1.4 : 0;
    for (const m of glows) m.emissiveIntensity += (g - m.emissiveIntensity) * Math.min(1, dt * 2);
    oceanNormal.offset.set(t * 0.004, t * 0.006);
    if (hoverEv) doHover();
    terrain.flushPaint();
    renderer.render(scene, camera);
    placeLabels(W, H);
    requestAnimationFrame(frame);
  }
  function loop() { if (running) return; running = true; clock.start(); requestAnimationFrame(frame); }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) loop(); });
  new IntersectionObserver(es => { visible = es[0].isIntersecting; if (visible) loop(); }).observe(stage);
  loop();
  ui.loading(null);
  // 처음 온 사람에게 한 번만 조작법을 알려 줘요
  if (!store.get('navSeen', false)) { setTimeout(() => ui.toast(matchMedia('(pointer: coarse)').matches ? NAV_HINT_TOUCH : NAV_HINT), 1200); store.set('navSeen', true); }

  return {
    focus(id) { if (tool.exclusive?.()) return; const o = secObjs[id]; if (o) flyTo(o.center, o.dist, o.facing); },
    setInset(px) { inset = px; fit(); },
    home() { flyTo(HOME.target, HOME.dist, HOME.dir); },
    selectTool
  };
}
