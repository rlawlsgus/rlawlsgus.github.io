// 생태계: 꽃이 퍼지고, 토끼가 꽃을 먹고, 여우가 토끼를 쫓아요. 새 떼는 음악 소리에 모이고, 밤에는 반딧불이가 떠요.
// 직접 끼어들 수 있어요: 씨앗 뿌리기, 토끼·여우 놓기, 비 내리기, 붓으로 동물과 꽃 칠하기, 불꽃으로 놀래키기.
import { mergeGeometries } from 'three/addons/BufferGeometryUtils.js';
import { L } from '../js/i18n.js';

export default {
  id: 'ecosystem',
  name: L('생태계', 'Ecosystem'),
  label: false,

  create(ctx) {
    const { THREE, scene, world, terrain, sound, lite, calm, store, ISLAND } = ctx;
    const MAXFL = lite ? 220 : 420, MAXR = lite ? 40 : 70, MAXX = 8, NB = lite ? 8 : 14, NFF = lite ? 60 : 140;
    const rnd = (a, b) => a + Math.random() * (b - a);
    const dummy = new THREE.Object3D();
    const pond = () => world.get('pond');
    const okLand = (x, z) => terrain.isWalkable(x, z) && !(pond()?.contains(x, z)) && Math.hypot(x - (pond()?.center.x ?? 999), z - (pond()?.center.z ?? 999)) > (pond()?.radius ?? 0) + 0.4;
    function randomLand(cx = 0, cz = 0, spread = ctx.MEADOW * 1.25) {
      for (let k = 0; k < 60; k++) {
        const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * spread;
        const x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r;
        if (okLand(x, z)) return [x, z];
      }
      return null;
    }

    // ================= 꽃 =================
    const stemGeo = new THREE.CylinderGeometry(0.008, 0.012, 1, 4); stemGeo.translate(0, 0.5, 0);
    const headGeo = new THREE.IcosahedronGeometry(1, 1); headGeo.scale(1, 0.45, 1);
    const stems = new THREE.InstancedMesh(stemGeo, new THREE.MeshStandardMaterial({ color: 0x4f6e2a, roughness: 0.9 }), MAXFL);
    const heads = new THREE.InstancedMesh(headGeo, new THREE.MeshStandardMaterial({ roughness: 0.6 }), MAXFL);
    for (const m of [stems, heads]) { m.count = 0; m.userData.noPick = true; m.frustumCulled = false; scene.add(m); }
    heads.castShadow = false;
    for (let i = 0; i < MAXFL; i++) heads.setColorAt(i, new THREE.Color(1, 1, 1));
    const FCOL = ['#f4f1ea', '#f2c94c', '#e86a5a', '#b98ae0', '#f39fc0', '#ffffff', '#f6d365'];
    const flowers = [];
    function addFlower(x, z, color, grown = 0) {
      if (flowers.length >= MAXFL || !okLand(x, z)) return null;
      const f = { x, z, y: terrain.heightAt(x, z), c: new THREE.Color(color || FCOL[Math.floor(Math.random() * FCOL.length)]), g: grown, h: rnd(0.22, 0.42), tilt: rnd(-0.2, 0.2), rot: rnd(0, 6.28) };
      flowers.push(f); flowersDirty = true;
      return f;
    }
    function removeFlower(f) { const i = flowers.indexOf(f); if (i >= 0) { flowers.splice(i, 1); flowersDirty = true; } }
    let flowersDirty = true;
    function drawFlowers() {
      for (let i = 0; i < flowers.length; i++) {
        const f = flowers[i], s = 0.2 + f.g * 0.8;
        dummy.position.set(f.x, f.y - 0.02, f.z); dummy.rotation.set(f.tilt, f.rot, 0); dummy.scale.set(1, f.h * s, 1); dummy.updateMatrix();
        stems.setMatrixAt(i, dummy.matrix);
        dummy.position.set(f.x + Math.sin(f.tilt) * 0, f.y - 0.02 + f.h * s, f.z); dummy.scale.setScalar(0.045 * s + 0.02 * f.g); dummy.updateMatrix();
        heads.setMatrixAt(i, dummy.matrix);
        heads.setColorAt(i, f.c);
      }
      stems.count = heads.count = flowers.length;
      stems.instanceMatrix.needsUpdate = heads.instanceMatrix.needsUpdate = true;
      heads.instanceColor.needsUpdate = true;
    }

    // ================= 동물 모양 =================
    function rabbitGeo() {
      const body = new THREE.SphereGeometry(0.17, 14, 10); body.scale(0.95, 0.9, 1.45); body.translate(0, 0.17, -0.02);
      const head = new THREE.SphereGeometry(0.1, 12, 8); head.scale(0.9, 0.95, 1.1); head.translate(0, 0.3, 0.22);
      const earL = new THREE.CapsuleGeometry(0.025, 0.14, 4, 8); earL.scale(1, 1, 0.5); earL.rotateX(-0.25); earL.rotateZ(0.15); earL.translate(-0.04, 0.45, 0.19);
      const earR = new THREE.CapsuleGeometry(0.025, 0.14, 4, 8); earR.scale(1, 1, 0.5); earR.rotateX(-0.25); earR.rotateZ(-0.15); earR.translate(0.04, 0.45, 0.19);
      const tail = new THREE.SphereGeometry(0.05, 8, 6); tail.translate(0, 0.2, -0.26);
      return mergeGeometries([body, head, earL, earR, tail].map(g => { g.deleteAttribute('uv'); return g.index ? g.toNonIndexed() : g; }));
    }
    function foxGeo() {
      const body = new THREE.CapsuleGeometry(0.13, 0.42, 4, 10); body.rotateX(Math.PI / 2); body.translate(0, 0.36, 0);
      const head = new THREE.SphereGeometry(0.12, 12, 8); head.translate(0, 0.46, 0.38);
      const snout = new THREE.ConeGeometry(0.05, 0.16, 8); snout.rotateX(Math.PI / 2); snout.translate(0, 0.43, 0.53);
      const earL = new THREE.ConeGeometry(0.04, 0.1, 6); earL.translate(-0.06, 0.59, 0.36);
      const earR = new THREE.ConeGeometry(0.04, 0.1, 6); earR.translate(0.06, 0.59, 0.36);
      const tail = new THREE.CapsuleGeometry(0.06, 0.32, 4, 8); tail.rotateX(-1.1); tail.translate(0, 0.34, -0.45);
      const legs = [[-0.08, 0.2], [0.08, 0.2], [-0.08, -0.18], [0.08, -0.18]].map(([x, z]) => { const l = new THREE.CylinderGeometry(0.025, 0.02, 0.26, 6); l.translate(x, 0.13, z); return l; });
      return mergeGeometries([body, head, snout, earL, earR, tail, ...legs].map(g => { g.deleteAttribute('uv'); return g.index ? g.toNonIndexed() : g; }));
    }
    const fur = new THREE.MeshStandardMaterial({ roughness: 0.95 });
    const rabbitMesh = new THREE.InstancedMesh(rabbitGeo(), fur, MAXR);
    const foxMesh = new THREE.InstancedMesh(foxGeo(), fur.clone(), MAXX);
    for (const m of [rabbitMesh, foxMesh]) { m.count = 0; m.castShadow = true; m.frustumCulled = false; scene.add(m); }
    for (let i = 0; i < MAXR; i++) rabbitMesh.setColorAt(i, new THREE.Color(1, 1, 1));
    for (let i = 0; i < MAXX; i++) foxMesh.setColorAt(i, new THREE.Color(1, 1, 1));
    const RCOL = ['#8a7b6a', '#a39079', '#6f6458', '#cbbfae', '#5d5249'];

    const rabbits = [], foxes = [];
    function addAnimal(list, max, x, z, kind, baby = false) {
      if (list.length >= max) return null;
      const a = { x, z, a: rnd(0, 6.28), e: baby ? 0.5 : rnd(0.55, 0.85), age: baby ? 0 : rnd(20, 60), cool: rnd(5, 20), mode: 'wander', t: 0, think: 0, phase: rnd(0, 6), hop: 0, sp: 0, size: baby ? 0.45 : rnd(0.9, 1.1), dead: 0, fear: null, fearT: 0, kind,
        c: new THREE.Color(kind === 'rabbit' ? RCOL[Math.floor(Math.random() * RCOL.length)] : '#c8642a') };
      list.push(a);
      return a;
    }
    function spawnNear(list, max, kind, cx, cz, n = 1, spread = 2.5) {
      let made = 0;
      for (let k = 0; k < n; k++) { const p = randomLand(cx, cz, spread); if (p && addAnimal(list, max, p[0], p[1], kind)) made++; }
      return made;
    }

    // ================= 처음 상태 =================
    const saved = store.get('eco', null);
    const startF = saved?.f ?? (lite ? 110 : 160), startR = saved?.r ?? 10, startX = saved?.x ?? 2;
    for (let c = 0; c < 14 && flowers.length < startF; c++) {
      const p = randomLand(); if (!p) continue;
      const col = FCOL[c % FCOL.length];
      for (let k = 0; k < startF / 14 + 2 && flowers.length < startF; k++) addFlower(p[0] + rnd(-3, 3), p[1] + rnd(-3, 3), col, rnd(0.5, 1));
    }
    for (let k = 0; k < Math.min(MAXR, startR); k++) { const p = randomLand(); if (p) addAnimal(rabbits, MAXR, p[0], p[1], 'rabbit'); }
    for (let k = 0; k < Math.min(MAXX, startX); k++) { const p = randomLand(); if (p) addAnimal(foxes, MAXX, p[0], p[1], 'fox'); }

    // ================= 새 =================
    const birdBody = new THREE.ConeGeometry(0.06, 0.32, 6); birdBody.rotateX(Math.PI / 2);
    const wingG = new THREE.BufferGeometry();
    wingG.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.08, 0.42, 0, -0.02, 0, 0, -0.1], 3)); wingG.computeVertexNormals();
    const birdMat = new THREE.MeshStandardMaterial({ color: 0x2b2b2e, roughness: 0.8, side: THREE.DoubleSide });
    const bodies = new THREE.InstancedMesh(birdBody, birdMat, NB), wingL = new THREE.InstancedMesh(wingG, birdMat, NB), wingR = new THREE.InstancedMesh(wingG, birdMat, NB);
    for (const m of [bodies, wingL, wingR]) { m.userData.noPick = true; m.frustumCulled = false; m.castShadow = true; scene.add(m); }
    const birds = [];
    for (let k = 0; k < NB; k++) birds.push({ p: new THREE.Vector3(rnd(-15, 15), rnd(10, 15), rnd(-15, 15)), v: new THREE.Vector3(rnd(-1, 1), 0, rnd(-1, 1)).setLength(4), ph: rnd(0, 6) });
    const flockGoal = new THREE.Vector3(0, 12, 0);
    let musicT = 0, scatterT = 0;

    // ================= 반딧불이 =================
    const ffPos = new Float32Array(NFF * 3), ff = [];
    for (let k = 0; k < NFF; k++) { const p = randomLand() || [0, 0]; ff.push({ x: p[0], z: p[1], y: rnd(0.3, 1.4), ph: rnd(0, 6), s: rnd(0.3, 0.8) }); }
    const ffGeo = new THREE.BufferGeometry(); ffGeo.setAttribute('position', new THREE.BufferAttribute(ffPos, 3));
    const ffMat = new THREE.PointsMaterial({ color: 0xd8ff7a, size: 0.12, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
    const ffPts = new THREE.Points(ffGeo, ffMat); ffPts.frustumCulled = false; ffPts.userData.noPick = true; scene.add(ffPts);

    // ================= 비 =================
    const NRAIN = lite ? 700 : 1800;
    const rainPos = new Float32Array(NRAIN * 6);
    const rainGeo = new THREE.BufferGeometry(); rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
    const rain = new THREE.LineSegments(rainGeo, new THREE.LineBasicMaterial({ color: 0xbfd2de, transparent: true, opacity: 0.45, depthWrite: false }));
    rain.frustumCulled = false; rain.visible = false; rain.userData.noPick = true; scene.add(rain);
    const drops = [];
    for (let k = 0; k < NRAIN; k++) drops.push({ x: rnd(-30, 30), y: rnd(0, 25), z: rnd(-30, 30), v: rnd(14, 18) });
    let raining = 0, rainSoundT = 0;
    function setRain(on) {
      raining = on ? 25 : 0;
      rain.visible = !!on;
      syncHud();
      if (on) ctx.toast(L('비가 와요. 꽃이 빨리 자라고 연못에 빗방울 물결이 생겨요.', 'Rain. Flowers grow faster and drops ripple the pond.'));
    }

    // ================= 끼어들기 =================
    const tmpV = new THREE.Vector3(), bA = new THREE.Vector3(), bB = new THREE.Vector3();
    world.on('paint', e => {
      const c = new THREE.Color(e.color);
      for (const f of flowers) if (Math.hypot(f.x - e.x, f.z - e.z) < e.radius + 0.1) { f.c.copy(c); flowersDirty = true; }
      for (const a of rabbits.concat(foxes)) if (Math.hypot(a.x - e.x, a.z - e.z) < e.radius + 0.25) a.c.lerp(c, 0.7);
    });
    world.on('boom', e => {
      for (const a of rabbits.concat(foxes)) if (Math.hypot(a.x - e.pos.x, a.z - e.pos.z) < 30) { a.fear = { x: e.pos.x, z: e.pos.z }; a.fearT = 3 + Math.random() * 2; a.mode = 'flee'; }
      scatterT = 4;
    });
    world.on('note', e => { musicT = 8; flockGoal.set(e.pos.x, 7 + Math.random() * 2, e.pos.z); });
    world.on('splash', e => { for (const a of rabbits) if (Math.hypot(a.x - e.x, a.z - e.z) < 3 + e.speed * 0.3) { a.fear = { x: e.x, z: e.z }; a.fearT = 1.5; a.mode = 'flee'; } });

    function plant(x, z) {
      const p = pond();
      if (p && p.contains(x, z)) { p.feed(x, z, 8); ctx.toast(L('물고기에게 먹이를 줬어요.', 'You fed the fish.')); return; }
      const col = world.get('brush')?.color() || FCOL[Math.floor(Math.random() * FCOL.length)];
      let n = 0;
      for (let k = 0; k < 8; k++) if (addFlower(x + rnd(-0.8, 0.8), z + rnd(-0.8, 0.8), Math.random() < 0.7 ? col : null)) n++;
      sound.noise({ dur: 0.15, gain: 0.05, freq: 2500, type: 'highpass', pan: sound.panAt(tmpV.set(x, 0, z)) });
      if (!n) ctx.toast(L('여기에는 꽃이 자랄 수 없어요.', 'Flowers can’t grow here.'));
    }
    ctx.tools.add({
      id: 'seed', name: L('씨앗', 'Seeds'), icon: 'seed', key: '4', hint: L('땅을 누르면 꽃씨를, 연못을 누르면 물고기 먹이를 뿌려요.', 'Click ground to sow flowers, or the pond to feed fish.'),
      click(p) { if (p?.point) plant(p.point.x, p.point.z); },
      down(p) { if (p?.point) plant(p.point.x, p.point.z); this._last = p?.point?.clone(); },
      move(p) { if (p?.point && (!this._last || p.point.distanceTo(this._last) > 1.4)) { plant(p.point.x, p.point.z); this._last = p.point.clone(); } }
    });
    function release(kind) {
      const t = ctx.controls.target;
      const made = kind === 'rabbit' ? spawnNear(rabbits, MAXR, 'rabbit', t.x, t.z, 2, 6) : spawnNear(foxes, MAXX, 'fox', t.x, t.z, 1, 6);
      if (!made) { const p = randomLand(); if (p) kind === 'rabbit' ? spawnNear(rabbits, MAXR, 'rabbit', p[0], p[1], 2) : spawnNear(foxes, MAXX, 'fox', p[0], p[1], 1); }
      ctx.toast(kind === 'rabbit' ? (rabbits.length >= MAXR ? L('섬에 토끼가 가득해요.', 'The island is full of rabbits.') : L('토끼를 풀어 줬어요.', 'A rabbit was released.')) : (foxes.length >= MAXX ? L('여우가 이미 많아요.', 'There are enough foxes.') : L('여우를 풀어 줬어요.', 'A fox was released.')));
      syncHud();
    }

    // ================= 화면 카드 =================
    const hud = document.createElement('section');
    hud.className = 'eco';
    hud.setAttribute('aria-label', L('섬의 생태계', 'Island ecosystem'));
    hud.innerHTML = `
      <header><h3>${L('생태계', 'Ecosystem')}</h3><button type="button" class="eco-fold" aria-expanded="true" aria-label="${L('접기', 'Collapse')}">−</button></header>
      <div class="eco-body">
        <dl class="eco-stats">
          <div><dt>${L('꽃', 'Flowers')}</dt><dd data-k="f">0</dd></div>
          <div><dt>${L('토끼', 'Rabbits')}</dt><dd data-k="r">0</dd></div>
          <div><dt>${L('여우', 'Foxes')}</dt><dd data-k="x">0</dd></div>
          <div><dt>${L('물고기', 'Fish')}</dt><dd data-k="fish">0</dd></div>
        </dl>
        <canvas class="eco-chart" width="480" height="96" aria-hidden="true"></canvas>
        <p class="eco-legend"><span class="lg-f">${L('꽃 ÷10', 'Flowers ÷10')}</span><span class="lg-r">${L('토끼', 'Rabbits')}</span><span class="lg-x">${L('여우', 'Foxes')}</span></p>
        <div class="eco-actions">
          <button type="button" data-act="rabbit">${L('토끼 놓기', 'Add rabbit')}</button>
          <button type="button" data-act="fox">${L('여우 놓기', 'Add fox')}</button>
          <button type="button" data-act="rain">${L('비 내리기', 'Make rain')}</button>
          <button type="button" data-act="seed">${L('씨앗 뿌리기', 'Sow seeds')}</button>
        </div>
      </div>`;
    ctx.ui.hud?.appendChild(hud);
    const fold = hud.querySelector('.eco-fold');
    const setFold = closed => { hud.classList.toggle('folded', closed); fold.setAttribute('aria-expanded', String(!closed)); fold.textContent = closed ? '+' : '−'; fold.setAttribute('aria-label', closed ? L('펼치기', 'Expand') : L('접기', 'Collapse')); store.set('eco.fold', closed); };
    setFold(store.get('eco.fold', true));
    fold.addEventListener('click', () => setFold(!hud.classList.contains('folded')));
    hud.addEventListener('click', e => {
      const a = e.target.closest('[data-act]')?.dataset.act;
      if (a === 'rabbit' || a === 'fox') release(a);
      if (a === 'rain') setRain(!raining);
      if (a === 'seed') ctx.tools.select('seed');
    });
    const chart = hud.querySelector('.eco-chart'), cg = chart.getContext('2d');
    const hist = [];
    function syncHud() {
      const set = (k, v) => { const el = hud.querySelector(`[data-k="${k}"]`); if (el && el.textContent !== String(v)) el.textContent = v; };
      set('f', flowers.length); set('r', rabbits.length); set('x', foxes.length); set('fish', pond()?.fishCount() ?? 0);
      const rb = hud.querySelector('[data-act="rain"]'); rb.textContent = raining ? L('비 그치기', 'Stop rain') : L('비 내리기', 'Make rain'); rb.setAttribute('aria-pressed', String(!!raining));
    }
    function drawChart() {
      const W = chart.width, H = chart.height;
      cg.clearRect(0, 0, W, H);
      const css = getComputedStyle(hud);
      const lines = [['f', css.getPropertyValue('--eco-f') || '#9aa36a', 0.1], ['r', css.getPropertyValue('--eco-r') || '#8a7b6a', 1], ['x', css.getPropertyValue('--eco-x') || '#c8642a', 1]];
      const max = Math.max(10, ...hist.map(h => Math.max(h.f * 0.1, h.r, h.x)));
      cg.lineWidth = 3;
      for (const [k, c, s] of lines) {
        cg.strokeStyle = c.trim(); cg.beginPath();
        hist.forEach((h, i) => { const x = (i / 119) * W, y = H - 4 - (h[k] * s / max) * (H - 8); i ? cg.lineTo(x, y) : cg.moveTo(x, y); });
        cg.stroke();
      }
    }

    // ================= 움직임 =================
    function steer(a, want, rate, dt) {
      const da = ((want - a.a + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
      a.a += Math.max(-rate * dt, Math.min(rate * dt, da));
    }
    function moveAgent(a, speed, dt) {
      const nx = a.x + Math.cos(a.a) * speed * dt, nz = a.z + Math.sin(a.a) * speed * dt;
      if (okLand(nx, nz)) { a.x = nx; a.z = nz; return true; }
      a.a += Math.PI * (0.5 + Math.random() * 0.5) * (Math.random() < 0.5 ? 1 : -1);
      return false;
    }
    const balls = () => world.get('balls')?.list() || [];

    function updateRabbit(a, dt, night) {
      a.age += dt; a.cool -= dt; a.think -= dt; a.fearT -= dt;
      if (a.size < 1) a.size = Math.min(1, a.size + dt * 0.02);
      if (a.think <= 0) {
        a.think = rnd(0.25, 0.45);
        // 위험: 여우, 빠른 공
        let threat = null, td = 6;
        for (const f of foxes) { const d = Math.hypot(f.x - a.x, f.z - a.z); if (d < td) { td = d; threat = f; } }
        for (const b of balls()) { const s = b.vel.length(), d = Math.hypot(b.pos.x - a.x, b.pos.z - a.z); if (s > 1.5 && d < 2.2) { threat = { x: b.pos.x, z: b.pos.z }; break; } }
        if (threat) { a.fear = { x: threat.x, z: threat.z }; a.fearT = Math.max(a.fearT, 1.2); }
        if (a.fearT > 0) a.mode = 'flee';
        else if (night && a.e > 0.25) a.mode = 'sleep';
        else if (a.e < 0.8) {
          let best = null, bd = 8;
          for (const f of flowers) { if (f.g < 0.6) continue; const d = Math.hypot(f.x - a.x, f.z - a.z); if (d < bd) { bd = d; best = f; } }
          a.mode = best ? 'seek' : 'wander'; a.target = best;
        } else a.mode = 'wander';
        if (a.e > 0.82 && a.age > 25 && a.cool <= 0 && rabbits.length < MAXR && a.mode !== 'flee') {
          const n = Math.random() < 0.4 ? 2 : 1;
          for (let k = 0; k < n; k++) { const b = addAnimal(rabbits, MAXR, a.x + rnd(-0.4, 0.4), a.z + rnd(-0.4, 0.4), 'rabbit', true); if (b) b.c.copy(a.c).lerp(new THREE.Color(RCOL[Math.floor(Math.random() * RCOL.length)]), 0.5); }
          a.e -= 0.35; a.cool = rnd(25, 45);
        }
      }
      let speed = 0;
      if (a.mode === 'flee' && a.fear) { steer(a, Math.atan2(a.z - a.fear.z, a.x - a.fear.x), 6, dt); speed = 3.1; }
      else if (a.mode === 'seek' && a.target && flowers.includes(a.target)) {
        steer(a, Math.atan2(a.target.z - a.z, a.target.x - a.x), 4, dt); speed = 1.6;
        if (Math.hypot(a.target.x - a.x, a.target.z - a.z) < 0.3) { removeFlower(a.target); a.e = Math.min(1, a.e + 0.28); a.target = null; a.think = 0.8; speed = 0; }
      } else if (a.mode === 'sleep') speed = 0;
      else { a.t -= dt; if (a.t <= 0) { a.t = rnd(1, 4); a.goal = a.a + rnd(-1.5, 1.5); a.pause = Math.random() < 0.4; } if (!a.pause) { steer(a, a.goal ?? a.a, 2, dt); speed = 0.9; } }
      a.sp += (speed - a.sp) * Math.min(1, dt * 6);
      if (a.sp > 0.05) { moveAgent(a, a.sp, dt); a.hop += dt * (5 + a.sp * 2.2); } else a.hop = 0;
      a.e -= dt * (0.009 + a.sp * 0.004) * (a.mode === 'sleep' ? 0.4 : 1);
      if (a.e <= 0) a.dead += dt;
    }
    function updateFox(a, dt, night) {
      a.age += dt; a.cool -= dt; a.think -= dt; a.fearT -= dt;
      if (a.think <= 0) {
        a.think = rnd(0.3, 0.5);
        if (a.fearT > 0) a.mode = 'flee';
        else if (a.e < 0.75) {
          let best = null, bd = night ? 14 : 10;
          for (const r of rabbits) { if (r.dead || r.held) continue; const d = Math.hypot(r.x - a.x, r.z - a.z); if (d < bd) { bd = d; best = r; } }
          a.mode = best ? 'hunt' : 'wander'; a.target = best;
        } else a.mode = !night && Math.random() < 0.5 ? 'rest' : 'wander';
        if (a.e > 0.85 && a.age > 50 && a.cool <= 0 && foxes.length < MAXX && rabbits.length > 6) { addAnimal(foxes, MAXX, a.x, a.z, 'fox', true); a.e -= 0.4; a.cool = rnd(60, 90); }
      }
      let speed = 0;
      if (a.mode === 'flee' && a.fear) { steer(a, Math.atan2(a.z - a.fear.z, a.x - a.fear.x), 5, dt); speed = 3; }
      else if (a.mode === 'hunt' && a.target && rabbits.includes(a.target)) {
        steer(a, Math.atan2(a.target.z - a.z, a.target.x - a.x), 5, dt); speed = night ? 3.4 : 3.1;
        if (Math.hypot(a.target.x - a.x, a.target.z - a.z) < 0.35) { a.target.dead = 0.01; a.target.e = 0; a.e = Math.min(1, a.e + 0.5); a.target = null; a.mode = 'rest'; a.think = 4; }
      } else if (a.mode === 'rest') speed = 0;
      else { a.t -= dt; if (a.t <= 0) { a.t = rnd(2, 5); a.goal = a.a + rnd(-1.2, 1.2); } steer(a, a.goal ?? a.a, 1.5, dt); speed = 1.2; }
      a.sp += (speed - a.sp) * Math.min(1, dt * 4);
      if (a.sp > 0.05) { moveAgent(a, a.sp, dt); a.hop += dt * (6 + a.sp * 3); }
      a.e -= dt * (0.0065 + a.sp * 0.0015);
      if (a.e <= 0) a.dead += dt;
    }
    function drawAnimals(list, mesh, kind) {
      let n = 0;
      for (const a of list) {
        const y = a.held ? terrain.heightAt(a.x, a.z) + 1.0 + Math.sin(performance.now() / 110) * 0.04 : terrain.heightAt(a.x, a.z) + (a.jy || 0);
        const hopY = kind === 'rabbit' ? Math.abs(Math.sin(a.hop)) * 0.14 * Math.min(1, a.sp) : Math.abs(Math.sin(a.hop)) * 0.03 * Math.min(1, a.sp);
        const sink = a.dead ? Math.min(1, a.dead) : 0;
        dummy.position.set(a.x, y + hopY - sink * 0.3, a.z);
        dummy.rotation.set(kind === 'rabbit' ? -Math.cos(a.hop) * 0.15 * Math.min(1, a.sp) : 0, Math.PI / 2 - a.a, 0);
        dummy.scale.setScalar(a.hidden ? 0.0001 : a.size * (1 - sink * 0.6) * (a.mode === 'sleep' ? 0.92 : 1));
        if (a.held) dummy.rotation.x = Math.sin(performance.now() / 90) * 0.35;
        if (a.mode === 'sleep') dummy.scale.y *= 0.8;
        dummy.updateMatrix();
        mesh.setMatrixAt(n, dummy.matrix);
        mesh.setColorAt(n, a.c);
        n++;
      }
      mesh.count = n;
      mesh.boundingSphere = null; // 움직이는 동물도 누를 수 있게
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }

    // ================= 끌어서 옮기기, 들어가기용 =================
    function heldTick(a, dt) { a.age += dt; a.fearT = 2.5; a.fear = { x: a.x + 0.01, z: a.z }; a.sp = 0; }
    const gp = new THREE.Vector3();
    function grab(list, kind) {
      let a = null;
      return {
        start(p) {
          a = list[p?.hit?.instanceId];
          if (!a || a.dead || a.ctrl) return false;
          a.held = true; a.hy = terrain.heightAt(a.x, a.z) + 1.0;
          sound.tone(kind === 'rabbit' ? 900 : 420, { dur: 0.08, gain: 0.05, type: 'sine', sweep: 1.3, pan: sound.panAt(p.point) });
        },
        move(p) {
          if (!a || !p?.ray || !ctx.rayToPlane(p.ray, a.hy, gp)) return;
          if (Math.hypot(gp.x, gp.z) > ISLAND * 0.95 || gp.distanceTo(ctx.camera.position) > 70) return;
          a.x = gp.x; a.z = gp.z;
        },
        end() {
          if (!a) return;
          a.held = false;
          const pd = pond();
          if (pd?.contains(a.x, a.z)) pd.ripple(a.x, a.z, 0.05);
          if (!okLand(a.x, a.z)) { const q = randomLand(a.x, a.z, 4) || randomLand(); if (q) { a.x = q[0]; a.z = q[1]; } }
          a.fearT = 1.5; a.fear = { x: a.x + Math.cos(a.a), z: a.z + Math.sin(a.a) }; a.think = 0;
          a = null;
        }
      };
    }
    ctx.clickable(rabbitMesh, { hint: L('토끼 · 끌어서 옮기기', 'Rabbit · drag to move'), drag: grab(rabbits, 'rabbit') });
    ctx.clickable(foxMesh, { hint: L('여우 · 끌어서 옮기기', 'Fox · drag to move'), drag: grab(foxes, 'fox') });
    // 들어가기(1인칭)에서 쓰는 기능
    world.provide('creatures', {
      rabbits, foxes, okLand, randomLand,
      fromHit(hit) {
        if (hit?.object === rabbitMesh) return rabbits[hit.instanceId] || null;
        if (hit?.object === foxMesh) return foxes[hit.instanceId] || null;
        return null;
      },
      // 가까운 꽃 먹기 → 먹었으면 true
      eat(a, r = 1.1) {
        let best = null, bd = r;
        for (const f of flowers) { const d = Math.hypot(f.x - a.x, f.z - a.z); if (d < bd && f.g > 0.3) { bd = d; best = f; } }
        if (!best) return false;
        removeFlower(best); a.e = Math.min(1, a.e + 0.28); return true;
      },
      // 가까운 토끼 잡기 → 잡았으면 true
      catchNear(a, r = 1.1) {
        for (const q of rabbits) if (!q.dead && !q.ctrl && Math.hypot(q.x - a.x, q.z - a.z) < r) { q.dead = 0.01; q.e = 0; a.e = Math.min(1, a.e + 0.5); return true; }
        return false;
      },
      // 소리로 겁주기: 주변 토끼가 달아나요
      scare(x, z, r = 16) {
        let n = 0;
        for (const q of rabbits) if (!q.ctrl && Math.hypot(q.x - x, q.z - z) < r) { q.fear = { x, z }; q.fearT = 3; q.think = 0; n++; }
        return n;
      }
    });

    // ================= 매 프레임 =================
    let spreadT = 0, histT = 0, noRabbitT = 0, noFoxT = 0, saveT = 0, flowerAnimT = 0;
    syncHud();
    return {
      update(dt, t) {
        const night = world.isNight(), day = world.day();
        const simDt = Math.min(dt, 0.05);

        // 꽃: 자라고 퍼져요. 비가 오면 빨리, 밤에는 느리게.
        spreadT += simDt;
        flowerAnimT += simDt;
        const boost = (raining ? 4 : 1) * (night ? 0.3 : 1);
        if (flowerAnimT > 0.25) {
          for (const f of flowers) if (f.g < 1) { f.g = Math.min(1, f.g + flowerAnimT * 0.05 * boost); flowersDirty = true; }
          flowerAnimT = 0;
        }
        if (spreadT > 1) {
          spreadT = 0;
          const p = 0.012 * boost * (1 - flowers.length / MAXFL);
          const n = flowers.length;
          for (let i = 0; i < n; i++) if (flowers[i].g >= 1 && Math.random() < p) {
            const f = flowers[i], a = rnd(0, 6.28), r = rnd(0.5, 2.5);
            addFlower(f.x + Math.cos(a) * r, f.z + Math.sin(a) * r, Math.random() < 0.85 ? '#' + f.c.getHexString() : null);
          }
          if (flowers.length < 6) { const q = randomLand(); if (q) addFlower(q[0], q[1]); }
        }

        for (const a of rabbits) a.held ? heldTick(a, simDt) : a.ctrl ? a.ctrl(a, simDt) : updateRabbit(a, simDt, night);
        for (const a of foxes) a.held ? heldTick(a, simDt) : a.ctrl ? a.ctrl(a, simDt) : updateFox(a, simDt, night);
        for (let i = rabbits.length - 1; i >= 0; i--) if (rabbits[i].dead > 1.2) rabbits.splice(i, 1);
        for (let i = foxes.length - 1; i >= 0; i--) if (foxes[i].dead > 1.2) foxes.splice(i, 1);

        // 다 사라지면 바다 건너 새로 들어와요
        noRabbitT = rabbits.length ? 0 : noRabbitT + simDt;
        noFoxT = foxes.length ? 0 : noFoxT + simDt;
        if (noRabbitT > 40 && flowers.length > 30) { noRabbitT = 0; const p = randomLand(); if (p) { spawnNear(rabbits, MAXR, 'rabbit', p[0], p[1], 2); ctx.toast(L('토끼 두 마리가 섬에 새로 들어왔어요.', 'Two rabbits arrived on the island.')); } }
        if (noFoxT > 120 && rabbits.length > 25) { noFoxT = 0; const p = randomLand(); if (p) { spawnNear(foxes, MAXX, 'fox', p[0], p[1], 1); ctx.toast(L('여우 한 마리가 섬에 들어왔어요.', 'A fox arrived on the island.')); } }

        if (flowersDirty) { drawFlowers(); flowersDirty = false; }
        drawAnimals(rabbits, rabbitMesh, 'rabbit');
        drawAnimals(foxes, foxMesh, 'fox');

        // 새 떼
        const _bA = bA, _bB = bB;
        musicT -= dt; scatterT -= dt;
        if (musicT <= 0) flockGoal.set(Math.cos(t * 0.05) * 14, 12 + Math.sin(t * 0.13) * 2, Math.sin(t * 0.05) * 14);
        const center = tmpV.set(0, 0, 0);
        for (const b of birds) center.add(b.p);
        center.divideScalar(birds.length);
        for (let i = 0; i < birds.length; i++) {
          const b = birds[i];
          const acc = _bA.subVectors(flockGoal, b.p).multiplyScalar(musicT > 0 ? 0.35 : 0.12);
          acc.addScaledVector(_bB.subVectors(center, b.p), 0.15);
          for (const o of birds) if (o !== b) { const d = b.p.distanceTo(o.p); if (d < 1.4 && d > 0) acc.addScaledVector(_bB.subVectors(b.p, o.p), 1.5 / d); }
          if (scatterT > 0) acc.add(_bB.subVectors(b.p, center).setY(1).setLength(6));
          b.v.addScaledVector(acc, dt);
          const maxS = scatterT > 0 ? 9 : musicT > 0 ? 4 : 5.5;
          if (b.v.length() > maxS) b.v.setLength(maxS);
          if (b.v.length() < 2.5) b.v.setLength(2.5);
          b.p.addScaledVector(b.v, dt);
          b.p.y = Math.max(b.p.y, terrain.heightAt(b.p.x, b.p.z) + 3);
          const flap = Math.sin(t * (scatterT > 0 ? 22 : 12) + b.ph) * (b.v.y > 0 || scatterT > 0 ? 0.9 : 0.45) + 0.15;
          dummy.position.copy(b.p);
          dummy.lookAt(tmpV.copy(b.p).add(b.v));
          dummy.scale.setScalar(1);
          dummy.updateMatrix(); bodies.setMatrixAt(i, dummy.matrix);
          dummy.rotateZ(flap); dummy.updateMatrix(); wingL.setMatrixAt(i, dummy.matrix);
          dummy.rotateZ(-2 * flap); dummy.scale.set(-1, 1, 1); dummy.updateMatrix(); wingR.setMatrixAt(i, dummy.matrix);
        }
        bodies.instanceMatrix.needsUpdate = wingL.instanceMatrix.needsUpdate = wingR.instanceMatrix.needsUpdate = true;

        // 반딧불이 (밤)
        const glow = Math.max(0, 1 - day * 3);
        ffMat.opacity += ((raining ? 0 : glow) * 0.9 - ffMat.opacity) * Math.min(1, dt);
        ffPts.visible = ffMat.opacity > 0.02;
        if (ffPts.visible) {
          for (let k = 0; k < ff.length; k++) {
            const f = ff[k];
            f.x += Math.sin(t * f.s + f.ph) * dt * 0.4; f.z += Math.cos(t * f.s * 0.8 + f.ph) * dt * 0.4;
            const blink = Math.sin(t * 2.2 + f.ph * 3) > 0.2 ? 1 : 0;
            ffPos[k * 3] = f.x; ffPos[k * 3 + 1] = blink ? terrain.heightAt(f.x, f.z) + f.y + Math.sin(t + f.ph) * 0.2 : -999; ffPos[k * 3 + 2] = f.z;
          }
          ffGeo.attributes.position.needsUpdate = true;
        }

        // 비
        if (raining > 0) {
          raining -= dt;
          const c = ctx.controls.target, p = pond();
          for (let k = 0; k < drops.length; k++) {
            const d = drops[k];
            d.y -= d.v * dt;
            const gx = c.x + d.x, gz = c.z + d.z;
            if (d.y < 0) {
              if (p && Math.random() < 0.08 && p.contains(gx, gz)) p.ripple(gx, gz, 0.01);
              d.y = 22 + Math.random() * 4; d.x = rnd(-30, 30); d.z = rnd(-30, 30);
            }
            const y = d.y + (p && p.contains(gx, gz) ? p.level : 0);
            rainPos.set([gx, y, gz, gx + 0.04, y + 0.5, gz], k * 6);
          }
          rainGeo.attributes.position.needsUpdate = true;
          if ((rainSoundT -= dt) <= 0) { rainSoundT = 0.35; sound.noise({ dur: 0.6, gain: 0.03, freq: 5000, type: 'highpass' }); }
          if (raining <= 0) setRain(false);
        }

        histT += dt;
        if (histT > 2) {
          histT = 0;
          hist.push({ f: flowers.length, r: rabbits.length, x: foxes.length });
          if (hist.length > 120) hist.shift();
          syncHud(); drawChart();
        }
        saveT += dt;
        if (saveT > 10) { saveT = 0; store.set('eco', { f: flowers.length, r: rabbits.length, x: foxes.length }); }
      }
    };
  }
};
