// 사람들: 섬에 사는 사람 몇 명이 건물 사이를 걸어 다니고, 연못가에서 쉬고, 굴러오는 공을 차요.
// 끌어서 다른 곳에 옮길 수 있고, '들어가기' 도구로 사람의 눈으로 걸어 다닐 수 있어요.
// 다른 요소는 world.get('people') 로 list(), fromHit(hit) 를 쓸 수 있어요.
import { L } from '../js/i18n.js';

export default {
  id: 'people',
  name: L('사람들', 'People'),
  label: false,

  create(ctx) {
    const { THREE, scene, world, terrain, sound, lite, calm, MEADOW, physics } = ctx;
    const N = lite ? 4 : 7;
    const rnd = (a, b) => a + Math.random() * (b - a);
    const pond = () => world.get('pond');
    const okLand = (x, z) => terrain.isWalkable(x, z) && !(pond()?.contains(x, z)) && !treeAt(x, z, 0.3);
    // 나무 기둥을 4m 칸으로 나눠 두고 근처 칸만 봐요 (매 프레임 수백 번 불려서)
    let grid = null, gridN = -1;
    const cell = (x, z) => Math.floor(x / 4) + ',' + Math.floor(z / 4);
    function treeAt(x, z, r) {
      if (gridN !== physics.colliders.length) {
        grid = new Map(); gridN = physics.colliders.length;
        for (const c of physics.colliders) if (c.type === 'cyl' && c.y1 > terrain.heightAt(c.x, c.z) + 0.6) {
          const k = cell(c.x, c.z); (grid.get(k) || grid.set(k, []).get(k)).push(c);
        }
      }
      const cx = Math.floor(x / 4), cz = Math.floor(z / 4);
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
        const l = grid.get((cx + i) + ',' + (cz + j)); if (!l) continue;
        for (const c of l) if (Math.hypot(x - c.x, z - c.z) < c.r + r) return c;
      }
      return null;
    }

    // ---- 모양 ----
    const SKIN = ['#e9c4a3', '#d9a77f', '#b97f57', '#f1d2b6', '#8d5a3b'];
    const TOPS = ['#2f5d8a', '#c8553d', '#e8e2d4', '#3e7d5a', '#d8a13a', '#5b4b8a', '#26292e', '#8a3b4b'];
    const BOTTOMS = ['#2b3442', '#4a4038', '#6b6f75', '#1f2329', '#3c4f6b'];
    const HAIR = ['#2a1f19', '#4a3324', '#1a1a1a', '#7a5a3a', '#b08a5a'];
    const pick = a => a[Math.floor(Math.random() * a.length)];
    const mat = c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.85 });
    const geo = {
      torso: new THREE.CapsuleGeometry(0.17, 0.36, 6, 14),
      head: new THREE.SphereGeometry(0.115, 20, 16),
      hair: new THREE.SphereGeometry(0.122, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.55),
      leg: new THREE.CapsuleGeometry(0.068, 0.7, 4, 10).translate(0, -0.42, 0),
      arm: new THREE.CapsuleGeometry(0.05, 0.5, 4, 10).translate(0, -0.3, 0),
      shoe: new THREE.BoxGeometry(0.1, 0.07, 0.22).translate(0, -0.82, 0.04),
      neck: new THREE.CylinderGeometry(0.05, 0.06, 0.1, 10)
    };
    function makePerson() {
      const g = new THREE.Group();
      const skin = mat(pick(SKIN)), top = mat(pick(TOPS)), bottom = mat(pick(BOTTOMS)), hair = mat(pick(HAIR)), shoe = mat('#2a2622');
      const body = new THREE.Group(); body.position.y = 0.92; g.add(body);
      const torso = new THREE.Mesh(geo.torso, top); torso.position.y = 0.33; torso.scale.set(1.15, 1, 0.72); body.add(torso);
      const neck = new THREE.Mesh(geo.neck, skin); neck.position.y = 0.7; body.add(neck);
      const head = new THREE.Mesh(geo.head, skin); head.position.y = 0.82; body.add(head);
      const hr = new THREE.Mesh(geo.hair, hair); hr.position.y = 0.835; hr.rotation.x = -0.25; body.add(hr);
      const legs = [], arms = [];
      for (const s of [-1, 1]) {
        const lp = new THREE.Group(); lp.position.set(s * 0.09, 0.02, 0); body.add(lp);
        lp.add(new THREE.Mesh(geo.leg, bottom)); lp.add(new THREE.Mesh(geo.shoe, shoe)); legs.push(lp);
        const ap = new THREE.Group(); ap.position.set(s * 0.235, 0.58, 0); ap.rotation.z = s * 0.08; body.add(ap);
        const sleeve = new THREE.Mesh(geo.arm, top); sleeve.scale.set(1.15, 0.5, 1.15); ap.add(sleeve);
        const arm = new THREE.Mesh(geo.arm, skin); ap.add(arm); arms.push(ap);
      }
      g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
      g.userData.parts = { body, legs, arms, head };
      return g;
    }

    // ---- 사람들 ----
    const people = [];
    function landNear(cx, cz, spread) {
      for (let k = 0; k < 60; k++) {
        const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * spread;
        const x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r;
        if (okLand(x, z) && Math.hypot(x, z) < MEADOW * 1.15) return [x, z];
      }
      return null;
    }
    // 가고 싶은 곳: 건물 앞, 연못가, 실로폰 옆, 아무 풀밭
    function goalFor() {
      const sites = terrain.sites.filter(s => s.r > 1.5);
      if (Math.random() < 0.6 && sites.length) {
        const s = pick(sites), a = (s.face ?? 0) + rnd(-0.6, 0.6);
        const d = s.r + rnd(1.2, 2.8);
        const x = s.x + Math.sin(a) * d, z = s.z + Math.cos(a) * d;
        if (okLand(x, z)) return [x, z];
      }
      return landNear(0, 0, MEADOW * 1.05);
    }
    for (let i = 0; i < N; i++) {
      const p0 = landNear(0, 0, MEADOW * 0.9);
      if (!p0) continue;
      const mesh = makePerson();
      const h = rnd(0.92, 1.06);
      mesh.scale.setScalar(h);
      scene.add(mesh);
      const a = { kind: 'person', mesh, x: p0[0], z: p0[1], a: rnd(0, 6.28), sp: 0, phase: rnd(0, 6), mode: 'idle', t: rnd(1, 5), goal: null, jy: 0, held: false, ctrl: null, h, wave: 0 };
      people.push(a);
      ctx.clickable(mesh, { hint: L('사람 · 끌어서 옮기기', 'Person · drag to move'), drag: grabber(a) });
    }

    // ---- 끌기: 들어 올려 옮기고 내려놓아요 ----
    const gp = new THREE.Vector3();
    function grabber(a) {
      return {
        start() { if (a.ctrl) return false; a.held = true; a.hy = terrain.heightAt(a.x, a.z) + 1.4; a.mode = 'idle'; sound.tone(520, { dur: 0.09, gain: 0.05, type: 'sine', pan: sound.panAt(a.mesh.position) }); },
        move(p) {
          if (!p?.ray || !ctx.rayToPlane(p.ray, a.hy, gp)) return;
          if (Math.hypot(gp.x, gp.z) > ctx.ISLAND * 0.95 || gp.distanceTo(ctx.camera.position) > 70) return;
          a.x = gp.x; a.z = gp.z;
        },
        end() {
          a.held = false;
          if (!okLand(a.x, a.z)) { const q = landNear(a.x, a.z, 4) || landNear(0, 0, MEADOW * 0.8); if (q) { a.x = q[0]; a.z = q[1]; } }
          a.drop = 0.35; a.t = rnd(1.5, 3); a.mode = 'idle';
          sound.noise({ dur: 0.1, gain: 0.05, freq: 300, pan: sound.panAt(a.mesh.position) });
        }
      };
    }

    // ---- 움직임 ----
    const balls = () => world.get('balls')?.list() || [];
    function steer(a, want, rate, dt) {
      const da = ((want - a.a + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
      a.a += Math.max(-rate * dt, Math.min(rate * dt, da));
    }
    function think(a, dt, night) {
      a.t -= dt;
      if (a.mode === 'idle' || a.mode === 'watch') {
        a.sp += (0 - a.sp) * Math.min(1, dt * 5);
        if (a.look != null) steer(a, a.look, 1.5, dt);
        if (a.t <= 0) { a.goal = goalFor(); a.mode = a.goal ? 'walk' : 'idle'; a.t = rnd(8, 20); a.look = null; }
      } else if (a.mode === 'walk') {
        if (!a.goal) { a.mode = 'idle'; a.t = 2; return; }
        const dx = a.goal[0] - a.x, dz = a.goal[1] - a.z, d = Math.hypot(dx, dz);
        steer(a, Math.atan2(dz, dx), 2.4, dt);
        const want = night ? 0.9 : 1.3;
        a.sp += (want - a.sp) * Math.min(1, dt * 3);
        if (d < 0.6 || a.t <= 0) { a.mode = 'idle'; a.t = rnd(3, 9); a.look = a.a + rnd(-1.2, 1.2); }
      }
      // 굴러오는 공은 차 줘요
      for (const b of balls()) {
        if (b.held) continue;
        const dx = b.pos.x - a.x, dz = b.pos.z - a.z, d = Math.hypot(dx, dz);
        if (d < 0.55 && b.pos.y < terrain.heightAt(a.x, a.z) + 0.6) {
          const dir = Math.atan2(dz, dx) + rnd(-0.4, 0.4);
          b.vel.x += Math.cos(dir) * 4.5; b.vel.z += Math.sin(dir) * 4.5; b.vel.y += 2.2;
          sound.tone(300, { dur: 0.07, gain: 0.07, type: 'triangle', pan: sound.panAt(b.pos) });
        } else if (d < 5 && b.vel.length() > 1 && a.mode !== 'walk') { a.look = Math.atan2(dz, dx); }
      }
    }
    function move(a, dt) {
      if (a.sp < 0.02) return;
      const nx = a.x + Math.cos(a.a) * a.sp * dt, nz = a.z + Math.sin(a.a) * a.sp * dt;
      if (okLand(nx, nz)) { a.x = nx; a.z = nz; }
      else if (!a.ctrl) { a.a += rnd(0.8, 2.2) * (Math.random() < 0.5 ? 1 : -1); }
    }
    function draw(a, dt, t) {
      const { body, legs, arms, head } = a.mesh.userData.parts;
      const ground = terrain.heightAt(a.x, a.z);
      a.phase += dt * a.sp * 5.2;
      const sw = Math.sin(a.phase) * Math.min(0.75, a.sp * 0.45);
      let y = ground + a.jy;
      if (a.held) {
        y = terrain.heightAt(a.x, a.z) + 1.1 + Math.sin(t * 9) * 0.04;
        legs[0].rotation.x = Math.sin(t * 7) * 0.35; legs[1].rotation.x = -legs[0].rotation.x;
        arms[0].rotation.x = arms[1].rotation.x = -2.6; arms[0].rotation.z = -0.3; arms[1].rotation.z = 0.3;
      } else {
        if (a.drop > 0) { a.drop -= dt; }
        legs[0].rotation.x = sw; legs[1].rotation.x = -sw;
        if (a.wave > 0) { a.wave -= dt; arms[1].rotation.x = -2.7; arms[1].rotation.z = 0.25 + Math.sin(t * 12) * 0.35; arms[0].rotation.x = 0; arms[0].rotation.z = -0.08; }
        else if (a.carry) { arms[0].rotation.x = arms[1].rotation.x = -1.2; arms[0].rotation.z = -0.15; arms[1].rotation.z = 0.15; }
        else { arms[0].rotation.x = -sw * 0.8; arms[1].rotation.x = sw * 0.8; arms[0].rotation.z = -0.08; arms[1].rotation.z = 0.08; }
        if (a.onGround === false || (a.jy > 0 && a.onGround == null)) { legs[0].rotation.x = 0.5; legs[1].rotation.x = -0.2; }
      }
      body.position.y = 0.92 + Math.abs(Math.cos(a.phase)) * 0.03 * Math.min(1, a.sp);
      head.rotation.y = a.look != null && a.sp < 0.2 ? Math.max(-0.8, Math.min(0.8, ((a.look - a.a + Math.PI * 3) % (Math.PI * 2)) - Math.PI)) * -0.6 : 0;
      a.mesh.position.set(a.x, y, a.z);
      a.mesh.rotation.y = Math.PI / 2 - a.a;
      a.mesh.visible = !a.hidden;
    }

    // 불꽃이 터지면 고개를 돌려 구경해요
    world.on('boom', e => { for (const a of people) if (!a.ctrl && !a.held && Math.hypot(e.pos.x - a.x, e.pos.z - a.z) < 70) { a.mode = 'watch'; a.t = rnd(3, 6); a.look = Math.atan2(e.pos.z - a.z, e.pos.x - a.x); a.sp = 0; } });

    world.provide('people', {
      list: () => people,
      fromHit: hit => { let o = hit?.object; while (o) { const p = people.find(q => q.mesh === o); if (p) return p; o = o.parent; } return null; },
      okLand, treeAt, landNear
    });

    return {
      update(dt, t) {
        const night = world.isNight();
        for (const a of people) {
          if (a.held) { draw(a, dt, t); continue; }
          if (a.ctrl) a.ctrl(a, dt); else { think(a, dt, night); move(a, dt); }
          draw(a, dt, t);
        }
      }
    };
  }
};
