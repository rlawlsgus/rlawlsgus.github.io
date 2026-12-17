// 아주 작은 물리: 공(구) 몸체, 땅, 상자·원기둥 충돌체, 물(부력). 부딪힐 때마다 콜백을 불러요.
import * as THREE from 'three';

const G = -9.8;
const _v = new THREE.Vector3(), _n = new THREE.Vector3(), _q = new THREE.Quaternion(), _l = new THREE.Vector3(), _ax = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);

export function createPhysics({ heightAt, normalAt, emit }) {
  const bodies = [], colliders = [], waters = [];
  let nextId = 1;

  function addBody(mesh, { r = 0.3, vel = new THREE.Vector3(), bounce = 0.5, buoy = 2.1, data = {} } = {}) {
    const b = { id: nextId++, mesh, pos: mesh.position, vel: vel.clone(), r, bounce, buoy, data, wet: null, contacts: new Set(), age: 0, held: false };
    bodies.push(b);
    return b;
  }
  function removeBody(b) { const i = bodies.indexOf(b); if (i >= 0) bodies.splice(i, 1); }

  // 상자: center, half(크기의 절반), quat(회전). onHit(body, speed, point, normal) 은 닿기 시작할 때마다 불려요.
  function addBox({ center, half, quat = new THREE.Quaternion(), bounce = 0.4, onHit, friction = 0.6 }) {
    const c = { id: nextId++, type: 'box', center: center.clone(), half: half.clone(), quat: quat.clone(), inv: quat.clone().invert(), bounce, onHit, friction };
    colliders.push(c); return c;
  }
  // 세운 원기둥 (나무, 기둥, 바위 근사)
  function addCylinder({ x, z, r, y0 = -10, y1 = 3, bounce = 0.4, onHit }) {
    const c = { id: nextId++, type: 'cyl', x, z, r, y0, y1, bounce, onHit };
    colliders.push(c); return c;
  }
  // 물: contains(x,z), level(x,z) 를 가진 영역. onEnter(body, speed), onInside(body, dt)
  function addWater(w) { waters.push(w); return w; }

  function resolve(b, n, depth, bounce, friction = 0.4) {
    b.pos.addScaledVector(n, depth);
    const vn = b.vel.dot(n);
    if (vn < 0) {
      b.vel.addScaledVector(n, -(1 + bounce) * vn);
      // 미끄럼 마찰
      _v.copy(b.vel).addScaledVector(n, -b.vel.dot(n));
      b.vel.addScaledVector(_v, -Math.min(1, friction * 0.004)); // 구르는 공은 미끄럼보다 훨씬 덜 느려져요
    }
    return -vn;
  }

  function collideBox(b, c) {
    _l.copy(b.pos).sub(c.center).applyQuaternion(c.inv);
    const qx = Math.max(-c.half.x, Math.min(c.half.x, _l.x)), qy = Math.max(-c.half.y, Math.min(c.half.y, _l.y)), qz = Math.max(-c.half.z, Math.min(c.half.z, _l.z));
    let dx = _l.x - qx, dy = _l.y - qy, dz = _l.z - qz, d = Math.hypot(dx, dy, dz), depth;
    if (d > b.r) return false;
    if (d < 1e-5) { // 안쪽: 가장 가까운 면으로 밀어내기
      const ex = c.half.x - Math.abs(_l.x), ey = c.half.y - Math.abs(_l.y), ez = c.half.z - Math.abs(_l.z);
      if (ey <= ex && ey <= ez) { dx = 0; dy = Math.sign(_l.y) || 1; dz = 0; depth = ey + b.r; }
      else if (ex <= ez) { dx = Math.sign(_l.x) || 1; dy = 0; dz = 0; depth = ex + b.r; }
      else { dx = 0; dy = 0; dz = Math.sign(_l.z) || 1; depth = ez + b.r; }
      _n.set(dx, dy, dz);
    } else { _n.set(dx / d, dy / d, dz / d); depth = b.r - d; }
    _n.applyQuaternion(c.quat);
    const speed = resolve(b, _n, depth, c.bounce, c.friction);
    contact(b, c, speed);
    return true;
  }
  function collideCyl(b, c) {
    const p = b.pos;
    if (p.y < c.y0 - b.r || p.y > c.y1 + b.r) return false;
    const dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz);
    if (d > c.r + b.r) return false;
    if (p.y > c.y1 && d < c.r) { _n.set(0, 1, 0); const s = resolve(b, _n, c.y1 + b.r - p.y, c.bounce); contact(b, c, s); return true; }
    if (d < 1e-5) return false;
    _n.set(dx / d, 0, dz / d);
    const s = resolve(b, _n, c.r + b.r - d, c.bounce);
    contact(b, c, s);
    return true;
  }
  function contact(b, c, speed) {
    b.touching.add(c.id);
    if (!b.contacts.has(c.id)) c.onHit?.(b, Math.max(speed, b.vel.length() * 0.4), b.pos);
  }

  function step(dt) {
    const sub = 3, h = dt / sub;
    for (let s = 0; s < sub; s++) {
      for (const b of bodies) {
        if (b.held) continue;
        b.touching = new Set();
        b.vel.y += G * h;
        b.pos.addScaledVector(b.vel, h);

        // 물
        let inW = null;
        for (const w of waters) if (w.contains(b.pos.x, b.pos.z)) { inW = w; break; }
        if (inW) {
          const lv = inW.level(b.pos.x, b.pos.z), sub2 = lv - (b.pos.y - b.r);
          if (sub2 > 0) {
            const f = Math.min(1, sub2 / (2 * b.r));
            if (b.wet !== inW) { b.wet = inW; inW.onEnter?.(b, Math.max(0, -b.vel.y), b.pos); }
            b.vel.y += -G * f * b.buoy * h;
            const damp = 1 - Math.min(1, f * (inW.drag ?? 2.4) * h);
            b.vel.multiplyScalar(damp);
            inW.onInside?.(b, h, f);
          } else if (b.wet === inW && sub2 < -b.r) b.wet = null;
        } else b.wet = null;

        // 땅
        const gh = heightAt(b.pos.x, b.pos.z);
        if (b.pos.y - b.r < gh) {
          normalAt(b.pos.x, b.pos.z, _n);
          const pen = gh + b.r - b.pos.y;
          const sp = resolve(b, _n, pen * _n.y, b.bounce, 1.2);
          if (sp > 1.2 && !b.wet) emit('impact', { body: b, speed: sp, kind: 'ground', pos: b.pos });
          // 구름 마찰
          b.vel.x *= 1 - 0.35 * h; b.vel.z *= 1 - 0.35 * h;
          b.onGround = true;
        } else b.onGround = false;

        for (const c of colliders) (c.type === 'box' ? collideBox : collideCyl)(b, c);
      }
      // 공끼리
      for (let i = 0; i < bodies.length; i++) for (let j = i + 1; j < bodies.length; j++) {
        const a = bodies[i], b = bodies[j];
        if (a.held || b.held) continue;
        _v.subVectors(a.pos, b.pos);
        const d = _v.length(), min = a.r + b.r;
        if (d >= min || d < 1e-6) continue;
        _v.divideScalar(d);
        const push = (min - d) / 2;
        a.pos.addScaledVector(_v, push); b.pos.addScaledVector(_v, -push);
        const rel = a.vel.dot(_v) - b.vel.dot(_v);
        if (rel < 0) {
          const k = rel * 0.92;
          a.vel.addScaledVector(_v, -k); b.vel.addScaledVector(_v, k);
          if (-rel > 1.5) emit('impact', { body: a, other: b, speed: -rel, kind: 'ball', pos: a.pos });
        }
      }
      for (const b of bodies) if (b.touching) b.contacts = b.touching;
    }
    // 굴러가는 모습
    for (const b of bodies) {
      b.age += dt;
      const sp = Math.hypot(b.vel.x, b.vel.z);
      if (sp > 0.01 && !b.held) {
        _ax.set(b.vel.z, 0, -b.vel.x).normalize();
        _q.setFromAxisAngle(_ax, sp * dt / b.r);
        b.mesh.quaternion.premultiply(_q);
      }
    }
  }
  return { bodies, colliders, waters, addBody, removeBody, addBox, addCylinder, addWater, step };
}
