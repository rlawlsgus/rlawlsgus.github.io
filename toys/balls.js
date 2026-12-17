import { L } from '../js/i18n.js';
// 공: 비탈 위 통에서 하나씩 굴러 내려와 실로폰을 지나 연못으로 가요. '공 던지기' 도구로 어디든 던질 수도 있어요.
// 다른 요소는 world.get('balls') 로 list(), spawn(위치, 속도) 를 쓸 수 있어요.
export default {
  id: 'balls',
  name: L('공 비탈', 'Ball ramp'),
  hint: L('통을 누르면 공이 굴러 내려가요. 공은 끌어서 옮길 수 있어요.', 'Press the hopper to roll a ball. Drag balls to carry them.'),
  site: { x: -4.5, z: 6, r: 3, group: 'play', grass: false, blend: 2 },
  labelY: 4.2,

  create(ctx) {
    const { THREE, root, physics, world, sound, camera, lite } = ctx;
    const MAX = lite ? 12 : 22, R = 0.3;
    const COLORS = [0xd9483b, 0xf2b134, 0x2f6f9f, 0x3e8e63, 0xefeae0, 0x23272d, 0xe0703a];
    const steel = new THREE.MeshStandardMaterial({ color: 0x8d9298, metalness: 0.9, roughness: 0.3 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x2a2d31, metalness: 0.5, roughness: 0.5 });
    const ballGeo = new THREE.SphereGeometry(R, 32, 20);

    // ---- 비탈 ----
    const A = new THREE.Vector2(-2.9, 2.4), B = new THREE.Vector2(4.15, 0.32);
    const len = A.distanceTo(B), ang = Math.atan2(B.y - A.y, B.x - A.x);
    const nx = -Math.sin(ang), ny = Math.cos(ang);
    const rampMat = new THREE.MeshStandardMaterial({ color: 0xb9b6ae, metalness: 0.75, roughness: 0.35 });
    const ramp = new THREE.Mesh(new THREE.BoxGeometry(len, 0.05, 1.2), rampMat);
    ramp.position.set((A.x + B.x) / 2 - nx * 0.025, (A.y + B.y) / 2 - ny * 0.025, 0);
    ramp.rotation.z = ang;
    ramp.castShadow = ramp.receiveShadow = true;
    root.add(ramp);
    ramp.updateMatrixWorld(true);
    const rq = ramp.getWorldQuaternion(new THREE.Quaternion());
    physics.addBox({ center: ramp.getWorldPosition(new THREE.Vector3()), half: new THREE.Vector3(len / 2, 0.025, 0.6), quat: rq, bounce: 0.15, friction: 0.15 });
    // 난간
    for (const z of [-0.62, 0.62]) {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(len, 0.28, 0.04), dark);
      wall.position.set(ramp.position.x + nx * 0.14, ramp.position.y + ny * 0.14, z);
      wall.rotation.z = ang;
      wall.castShadow = true;
      root.add(wall);
      wall.updateMatrixWorld(true);
      physics.addBox({ center: wall.getWorldPosition(new THREE.Vector3()), half: new THREE.Vector3(len / 2, 0.14, 0.02), quat: rq, bounce: 0.3 });
    }
    // 다리
    for (let k = 0; k < 4; k++) {
      const t = k / 3, x = A.x + (B.x - A.x) * t * 0.92 + 0.2, y = A.y + (B.y - A.y) * t * 0.92;
      for (const z of [-0.5, 0.5]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, y, 8), steel);
        leg.position.set(x, y / 2 - 0.05, z);
        leg.castShadow = true;
        root.add(leg);
      }
    }

    // ---- 통 ----
    const hopper = new THREE.Group();
    hopper.position.set(-3.25, 2.4, 0);
    root.add(hopper);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.08, 1.2), dark); frame.position.y = 0.02; hopper.add(frame);
    const glass = new THREE.Mesh(new THREE.BoxGeometry(0.86, 1.1, 1.16), new THREE.MeshPhysicalMaterial({ color: 0xdfe8ea, roughness: 0.04, metalness: 0, transparent: true, opacity: 0.22, clearcoat: 1, depthWrite: false }));
    glass.position.y = 0.62; hopper.add(glass);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.05, 1.22), dark); cap.position.y = 1.2; hopper.add(cap);
    const stand = new THREE.Mesh(new THREE.BoxGeometry(0.5, 2.4, 0.5), new THREE.MeshStandardMaterial({ color: 0xb8b4ab, roughness: 0.9 }));
    stand.position.y = -1.2; stand.castShadow = true; hopper.add(stand);
    // 통 안의 공 (장식)
    const mats = COLORS.map(c => new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.32, clearcoat: 0.6, clearcoatRoughness: 0.2 }));
    for (let k = 0; k < 7; k++) {
      const b = new THREE.Mesh(ballGeo, mats[k % mats.length]);
      b.scale.setScalar(0.62);
      b.position.set((k % 2 - 0.5) * 0.4, 0.25 + Math.floor(k / 2) * 0.24, ((k * 7) % 3 - 1) * 0.3);
      hopper.add(b);
    }
    const lever = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.12, 16), new THREE.MeshStandardMaterial({ color: 0xd9483b, roughness: 0.4 }));
    lever.rotation.x = Math.PI / 2; lever.position.set(0.2, 0.3, 0.64); hopper.add(lever);
    hopper.traverse(o => { if (o.isMesh) o.castShadow = true; });
    ctx.clickable(hopper, { hint: L('공 내려보내기', 'Release a ball'), click: release, always: true });

    // ---- 공 ----
    const balls = [];
    let ci = 0;
    function spawn(pos, vel, color) {
      const mat = new THREE.MeshPhysicalMaterial({ color: color ?? COLORS[ci++ % COLORS.length], roughness: 0.32, clearcoat: 0.6, clearcoatRoughness: 0.2 });
      const m = new THREE.Mesh(ballGeo, mat);
      m.position.copy(pos);
      m.castShadow = true; m.receiveShadow = true;
      ctx.scene.add(m);
      const b = physics.addBody(m, { r: R, vel, bounce: 0.55, buoy: 2.4, data: { kind: 'ball' } });
      b.mat = mat;
      const off = ctx.clickable(m, { hint: L('공 차기 · 끌어서 옮기기', 'Kick · drag to carry'), always: true, click: () => kick(b), drag: grabber(b) });
      balls.push({ b, off });
      while (balls.length > MAX) remove(balls[0]);
      return b;
    }
    function remove(e) {
      physics.removeBody(e.b); e.off(); ctx.scene.remove(e.b.mesh); e.b.mat.dispose();
      balls.splice(balls.indexOf(e), 1);
    }
    // 끌기: 공을 들어 옮기고, 놓을 때 움직이던 방향으로 던져요.
    const gp = new THREE.Vector3();
    function grabber(b) {
      return {
        start() { b.held = true; b.vel.set(0, 0, 0); b.hy = b.pos.y + 0.9; b.last = b.pos.clone(); b.lt = performance.now(); b.tv = new THREE.Vector3(); },
        move(p) {
          if (!p?.ray || !ctx.rayToPlane(p.ray, b.hy, gp)) return;
          if (gp.distanceTo(camera.position) > 60) return;
          const g = ctx.terrain.heightAt(gp.x, gp.z) + R + 0.6;
          if (gp.y < g) gp.y = g;
          b.pos.copy(gp);
          const now = performance.now(), dtm = Math.max(0.016, (now - b.lt) / 1000);
          b.tv.lerp(gp.clone().sub(b.last).divideScalar(dtm), 0.5);
          b.last.copy(gp); b.lt = now;
        },
        end() {
          b.held = false;
          if (b.tv) { b.vel.copy(b.tv); if (b.vel.length() > 16) b.vel.setLength(16); b.vel.y += 1.2; }
          sound.noise({ dur: 0.1, gain: 0.04, freq: 700, pan: sound.panAt(b.pos) });
        }
      };
    }
    const tmp = new THREE.Vector3();
    function kick(b) {
      tmp.copy(b.pos).sub(camera.position).setY(0).normalize();
      b.vel.addScaledVector(tmp, 4.5); b.vel.y += 3.2;
      sound.tone(320, { dur: 0.08, gain: 0.08, type: 'triangle', pan: sound.panAt(b.pos) });
    }
    const start = new THREE.Vector3();
    function release() {
      root.localToWorld(start.set(-2.75, 2.75, (Math.random() - 0.5) * 0.3));
      spawn(start, new THREE.Vector3(1.2, 0, 0).applyQuaternion(root.quaternion));
      lever.position.z = 0.6; setTimeout(() => { lever.position.z = 0.64; }, 150);
      sound.noise({ dur: 0.12, gain: 0.08, freq: 600, pan: sound.panAt(start) });
    }

    // 붓으로 칠하면 공 색이 바뀌어요
    world.on('paint', e => {
      for (const { b } of balls) if (Math.hypot(b.pos.x - e.x, b.pos.z - e.z) < e.radius + R && Math.abs(b.pos.y - e.y) < 1.2) b.mat.color.set(e.color);
    });
    // 불꽃이 터지면 공도 살짝 들썩여요
    world.on('boom', e => { for (const { b } of balls) if (b.pos.distanceTo(e.pos) < 30) b.vel.y += 0.6; });

    // ---- 공 던지기 도구 ----
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.25, 0.32, 40), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2; ring.visible = false; ring.userData.noPick = true; ring.renderOrder = 5;
    ctx.scene.add(ring);
    const G = 9.8;
    function throwAt(point) {
      const from = camera.position.clone();
      const dir = point.clone().sub(from).normalize();
      from.addScaledVector(dir, 2.5).y -= 0.6;
      const d = from.distanceTo(point), T = Math.min(1.8, Math.max(0.45, d / 16));
      const v = point.clone().sub(from).divideScalar(T); v.y += 0.5 * G * T;
      spawn(from, v);
      sound.noise({ dur: 0.18, gain: 0.05, freq: 900, type: 'bandpass', sweep: 0.5 });
    }
    ctx.tools.add({
      id: 'ball', name: L('공 던지기', 'Throw'), icon: 'ball', key: '2', hint: L('누른 곳으로 공을 던져요. Esc로 그만둬요.', 'Click anywhere to throw a ball. Esc to stop.'),
      click(p) { if (p?.point) throwAt(p.point); },
      hover(p) {
        ring.visible = !!p?.point;
        if (p?.point) { ring.position.copy(p.point); ring.position.y += 0.03; }
      },
      onDeselect() { ring.visible = false; }
    });

    world.provide('balls', { list: () => balls.map(e => e.b), spawn, release });

    let t0 = 0;
    // 처음에 공 세 개를 굴려서 길을 보여줘요
    if (!ctx.calm) [1.5, 3.2, 5].forEach(s => setTimeout(release, s * 1000));
    return {
      activate: release,
      use: release, useLabel: L('공 내보내기', 'Release a ball'),
      update(dt) {
        t0 += dt;
        for (let k = balls.length - 1; k >= 0; k--) {
          const b = balls[k].b;
          if (Math.hypot(b.pos.x, b.pos.z) > ctx.ISLAND * 1.6 || b.pos.y < -20) remove(balls[k]);
        }
      }
    };
  }
};
