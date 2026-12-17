// 연못: 물결 방정식으로 움직이는 수면. 무엇이든 떨어지면 크기에 맞는 물결이 퍼지고, 공은 떠다녀요.
// 다른 요소는 world.get('pond') 로 ripple(x, z, 세기), feed(x, z), contains(x, z) 를 쓸 수 있어요.
import { L } from '../js/i18n.js';

export default {
  id: 'pond',
  name: L('연못', 'Pond'),
  hint: L('물을 누르거나 끌면 물결이 퍼져요. 공을 던져 넣어 보세요.', 'Tap or drag across the water to make ripples. Try throwing a ball in.'),
  site: { x: 12.5, z: 8, r: 5.6, carve: 1.9, group: 'play', grass: false, blend: 3 },
  labelY: 1.4,

  create(ctx) {
    const { THREE, root, site, world, physics, terrain, sound, lite, calm } = ctx;
    const R = site.r, N = lite ? 48 : 72, D = (2 * R) / (N - 1);
    const LEVEL = site.level - 0.3;               // 수면 높이 (월드 좌표)
    const cx = site.x, cz = site.z;
    const SHORE = R * 0.9;
    const VIS = 0.28, SLOPE = 0.8;               // 보이는 출렁임 크기, 물결 빛 반사 세기

    // ---- 물결 격자 ----
    let h = new Float32Array(N * N), p = new Float32Array(N * N);
    const mask = new Uint8Array(N * N);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const x = -R + i * D, z = -R + j * D;
      mask[j * N + i] = Math.hypot(x, z) < SHORE && terrain.heightAt(cx + x, cz + z) < LEVEL + 0.05 ? 1 : 0;
    }
    function step() {
      const c2 = 0.22, damp = 0.993;
      for (let j = 1; j < N - 1; j++) for (let i = 1; i < N - 1; i++) {
        const k = j * N + i;
        if (!mask[k]) { p[k] = 0; continue; }
        const lap = h[k - 1] + h[k + 1] + h[k - N] + h[k + N] - 4 * h[k];
        p[k] = (2 * h[k] - p[k] + c2 * lap) * damp;
      }
      const t = h; h = p; p = t;
    }
    function toGrid(x, z) { return [(x - cx + R) / D, (z - cz + R) / D]; }
    function sample(x, z) {
      const [gx, gz] = toGrid(x, z);
      const i = Math.floor(gx), j = Math.floor(gz);
      if (i < 0 || j < 0 || i >= N - 1 || j >= N - 1) return 0;
      const fx = gx - i, fz = gz - j, k = j * N + i;
      return (h[k] * (1 - fx) + h[k + 1] * fx) * (1 - fz) + (h[k + N] * (1 - fx) + h[k + N + 1] * fx) * fz;
    }
    // 세기(amp)는 대략 물결 높이(m). 세기가 클수록 처음 패이는 자리도 넓어져요.
    function ripple(x, z, amp = 0.1) {
      const [gx, gz] = toGrid(x, z);
      const rad = Math.min(4, 1.2 + amp * 6);
      for (let j = Math.max(1, Math.floor(gz - rad)); j <= Math.min(N - 2, Math.ceil(gz + rad)); j++)
        for (let i = Math.max(1, Math.floor(gx - rad)); i <= Math.min(N - 2, Math.ceil(gx + rad)); i++) {
          const d = Math.hypot(i - gx, j - gz);
          if (d < rad && mask[j * N + i]) h[j * N + i] -= amp * 0.5 * (1 + Math.cos(Math.PI * d / rad));
        }
    }
    const contains = (x, z) => Math.hypot(x - cx, z - cz) < SHORE && terrain.heightAt(x, z) < LEVEL;

    // ---- 수면 ----
    const geo = new THREE.PlaneGeometry(2 * R, 2 * R, N - 1, N - 1);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    const order = new Uint32Array(pos.count);
    for (let v = 0; v < pos.count; v++) {
      const i = Math.round((pos.getX(v) + R) / D), j = Math.round((pos.getZ(v) + R) / D);
      order[v] = j * N + i;
    }
    // 깊이에 따라 색과 투명도가 달라요: 가장자리는 밝고 맑게, 가운데는 짙게
    const DEEP = new THREE.Color(0x0a2a2e), SHALLOW = new THREE.Color(0x5f8a6c), wc = new THREE.Color();
    const cols = new Float32Array(pos.count * 4);
    for (let v = 0; v < pos.count; v++) {
      const depth = LEVEL - terrain.heightAt(cx + pos.getX(v), cz + pos.getZ(v));
      const k = THREE.MathUtils.smoothstep(depth, 0.02, 1.1);
      wc.copy(SHALLOW).lerp(DEEP, k);
      cols[v * 4] = wc.r; cols[v * 4 + 1] = wc.g; cols[v * 4 + 2] = wc.b; cols[v * 4 + 3] = 0.25 + 0.6 * k;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(cols, 4));
    // 잔물결 노멀맵: 이어 붙여도 티 안 나는 사인파 합으로 만들어요
    const normalTex = (() => {
      const S = 256, hgt = new Float32Array(S * S), waves = [];
      for (let k = 0; k < 14; k++) {
        const fx = Math.round((Math.random() - 0.5) * 2 * (2 + k)), fz = Math.round((Math.random() - 0.5) * 2 * (2 + k)) || 1;
        waves.push([fx, fz, Math.random() * 6.28, 1 / (1 + Math.hypot(fx, fz) * 0.5)]);
      }
      for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
        let v = 0; for (const [fx, fz, ph, a] of waves) v += Math.sin((fx * i + fz * j) / S * 6.2832 + ph) * a;
        hgt[j * S + i] = v;
      }
      const data = new Uint8Array(S * S * 4);
      for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
        const dx = hgt[j * S + (i + 1) % S] - hgt[j * S + (i + S - 1) % S];
        const dz = hgt[((j + 1) % S) * S + i] - hgt[((j + S - 1) % S) * S + i];
        const n = new THREE.Vector3(-dx * 2.5, -dz * 2.5, 1).normalize(), o = (j * S + i) * 4;
        data[o] = (n.x * 0.5 + 0.5) * 255; data[o + 1] = (n.y * 0.5 + 0.5) * 255; data[o + 2] = (n.z * 0.5 + 0.5) * 255; data[o + 3] = 255;
      }
      const t = new THREE.DataTexture(data, S, S);
      t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = true;
      t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4;
      t.needsUpdate = true;
      return t;
    })();
    const n1 = normalTex, n2 = normalTex.clone();
    n1.repeat.set(R * 0.7, R * 0.7); n2.repeat.set(R * 0.45, R * 0.45); n2.rotation = 0.9;
    const water = new THREE.Mesh(geo, new THREE.MeshPhysicalMaterial({
      color: 0xffffff, vertexColors: true, roughness: 0.05, metalness: 0, transparent: true,
      ior: 1.333, specularIntensity: 1, envMapIntensity: 1,
      normalMap: n1, normalScale: new THREE.Vector2(0.22, 0.22),
      clearcoat: lite ? 0 : 0.5, clearcoatRoughness: 0.03,
      clearcoatNormalMap: lite ? null : n2, clearcoatNormalScale: new THREE.Vector2(0.35, 0.35)
    }));
    water.position.set(0, LEVEL - site.level, 0);
    water.receiveShadow = true;
    water.renderOrder = 2;
    root.add(water);
    ctx.addSolid(water);

    // 연못 바닥: 젖은 진흙과 바닥풀 색으로 덮어서 물 아래가 자연스럽게 보여요
    {
      const bed = new THREE.RingGeometry(0, SHORE * 1.02, 64, 20);
      bed.rotateX(-Math.PI / 2);
      const bp = bed.attributes.position, bc = new Float32Array(bp.count * 4);
      const MUD = new THREE.Color(0x6f6a48), SILT = new THREE.Color(0x26301f), bcol = new THREE.Color();
      for (let v = 0; v < bp.count; v++) {
        const x = bp.getX(v), z = bp.getZ(v), y = terrain.heightAt(cx + x, cz + z);
        bp.setY(v, y - site.level + 0.025);
        const k = THREE.MathUtils.smoothstep(LEVEL - y, 0.0, 0.9);
        bcol.copy(MUD).lerp(SILT, k).multiplyScalar(0.92 + Math.random() * 0.16);
        bc[v * 4] = bcol.r; bc[v * 4 + 1] = bcol.g; bc[v * 4 + 2] = bcol.b; bc[v * 4 + 3] = THREE.MathUtils.smoothstep(LEVEL - y, -0.02, 0.14);
      }
      bed.setAttribute('color', new THREE.BufferAttribute(bc, 4));
      bed.computeVertexNormals();
      const bedMesh = new THREE.Mesh(bed, new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
      bedMesh.receiveShadow = true; bedMesh.userData.noPick = true; bedMesh.renderOrder = 1;
      root.add(bedMesh);
    }

    // 갈대
    const reedGeo = new THREE.CylinderGeometry(0.012, 0.025, 1, 4, 1); reedGeo.translate(0, 0.5, 0);
    const reeds = new THREE.InstancedMesh(reedGeo, new THREE.MeshStandardMaterial({ color: 0x6f7a3a, roughness: 0.9 }), lite ? 60 : 140);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v3 = new THREE.Vector3(), s3 = new THREE.Vector3();
    let ri = 0;
    for (let tries = 0; tries < 2000 && ri < reeds.count; tries++) {
      const a = Math.random() * Math.PI * 2, r = R * (0.78 + Math.random() * 0.3);
      if (Math.sin(a * 3 + 1) < 0.1) continue; // 군데군데 모여 나게
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      const y = terrain.heightAt(cx + x, cz + z) - site.level;
      e.set((Math.random() - 0.5) * 0.25, Math.random() * 6, (Math.random() - 0.5) * 0.25);
      m4.compose(v3.set(x, y - 0.05, z), q.setFromEuler(e), s3.set(1, 0.6 + Math.random() * 0.9, 1));
      reeds.setMatrixAt(ri++, m4);
    }
    reeds.count = ri; reeds.castShadow = true; reeds.userData.noPick = true;
    root.add(reeds);

    // 연잎: 물결에 실려 떠다녀요
    const padGeo = new THREE.CircleGeometry(0.32, 20, 0.35, Math.PI * 2 - 0.35); padGeo.rotateX(-Math.PI / 2);
    const padMat = new THREE.MeshStandardMaterial({ color: 0x3f6a2c, roughness: 0.55, side: THREE.DoubleSide });
    const pads = [];
    for (let k = 0; k < 7; k++) {
      const a = k * 2.4 + 0.5, r = R * (0.35 + (k % 3) * 0.15);
      const pad = new THREE.Mesh(padGeo, padMat);
      pad.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
      pad.rotation.order = 'YXZ'; pad.rotation.y = a * 3; pad.scale.setScalar(0.7 + (k % 4) * 0.2);
      pad.userData.noPick = true; pad.receiveShadow = true;
      root.add(pad); pads.push({ m: pad, vx: 0, vz: 0 });
    }

    // ---- 물보라 ----
    const MAXD = lite ? 160 : 360;
    const dPos = new Float32Array(MAXD * 3).fill(-999), dVel = new Float32Array(MAXD * 3), dLife = new Float32Array(MAXD);
    const dGeo = new THREE.BufferGeometry(); dGeo.setAttribute('position', new THREE.BufferAttribute(dPos, 3));
    const drops = new THREE.Points(dGeo, new THREE.PointsMaterial({ color: 0xe8f4f6, size: 0.07, transparent: true, opacity: 0.85, depthWrite: false }));
    drops.frustumCulled = false; drops.userData.noPick = true;
    ctx.scene.add(drops);
    let dNext = 0;
    function spray(x, z, n, power) {
      for (let k = 0; k < n; k++) {
        const i = dNext++ % MAXD, a = Math.random() * Math.PI * 2, s = (0.3 + Math.random()) * power;
        dPos[i * 3] = x + Math.cos(a) * 0.15; dPos[i * 3 + 1] = LEVEL + 0.05; dPos[i * 3 + 2] = z + Math.sin(a) * 0.15;
        dVel[i * 3] = Math.cos(a) * s * 0.45; dVel[i * 3 + 1] = (1.5 + Math.random() * 2.5) * power; dVel[i * 3 + 2] = Math.sin(a) * s * 0.45;
        dLife[i] = 1;
      }
    }
    function splashSound(x, z, speed) {
      const at = v3.set(x, LEVEL, z), vol = sound.volAt(at), pan = sound.panAt(at);
      const g = Math.min(0.3, 0.05 + speed * 0.035) * vol;
      sound.noise({ dur: 0.25 + Math.min(0.4, speed * 0.05), gain: g, freq: 1400, type: 'bandpass', q: 0.8, sweep: 0.35, pan });
      sound.tone(180 + Math.random() * 120 + 200 / (1 + speed), { dur: 0.18, gain: g * 0.5, pan });
    }

    // ---- 물리: 공이 뜨고, 떨어지면 물결 ----
    physics.addWater({
      contains,
      level: (x, z) => LEVEL + sample(x, z) * VIS,
      drag: 2.2,
      onEnter(b, speed) {
        const amp = Math.min(0.55, 0.04 + speed * 0.05 * (b.r / 0.3));
        ripple(b.pos.x, b.pos.z, amp);
        spray(b.pos.x, b.pos.z, Math.min(70, 8 + speed * 8), Math.min(1.6, 0.4 + speed * 0.12));
        splashSound(b.pos.x, b.pos.z, speed);
        world.emit('splash', { x: b.pos.x, z: b.pos.z, speed, body: b, pond: true });
      },
      onInside(b, dt) {
        // 물결의 기울기를 따라 떠밀려요
        const gx = (sample(b.pos.x + 0.2, b.pos.z) - sample(b.pos.x - 0.2, b.pos.z)) / 0.4;
        const gz = (sample(b.pos.x, b.pos.z + 0.2) - sample(b.pos.x, b.pos.z - 0.2)) / 0.4;
        b.vel.x -= gx * 9 * dt; b.vel.z -= gz * 9 * dt;
        const dx = b.pos.x - cx, dz = b.pos.z - cz, d = Math.hypot(dx, dz) || 1;
        if (d > SHORE * 0.8) { b.vel.x -= dx / d * 0.6 * dt; b.vel.z -= dz / d * 0.6 * dt; }
        const sp = Math.hypot(b.vel.x, b.vel.z);
        b._wake = (b._wake || 0) + dt;
        if (sp > 0.25 && b._wake > 0.12) { b._wake = 0; ripple(b.pos.x, b.pos.z, Math.min(0.05, sp * 0.02)); }
      }
    });

    // ---- 물고기 ----
    const fishGeo = (() => {
      const body = new THREE.SphereGeometry(0.1, 10, 6); body.scale(0.85, 0.7, 2.2);
      const tail = new THREE.ConeGeometry(0.09, 0.2, 4); tail.rotateX(-Math.PI / 2); tail.scale(0.25, 1, 1); tail.translate(0, 0, -0.3);
      const arr = [body, tail].map(g => g.toNonIndexed().attributes.position.array);
      const pa = new Float32Array(arr.reduce((s, a) => s + a.length, 0)); let o = 0; for (const a of arr) { pa.set(a, o); o += a.length; }
      const merged = new THREE.BufferGeometry();
      merged.setAttribute('position', new THREE.BufferAttribute(pa, 3)); merged.computeVertexNormals();
      return merged;
    })();
    const MAXF = 24;
    const fishMesh = new THREE.InstancedMesh(fishGeo, new THREE.MeshStandardMaterial({ roughness: 0.4, metalness: 0.1 }), MAXF);
    fishMesh.userData.noPick = true; fishMesh.frustumCulled = false; fishMesh.count = 0;
    root.add(fishMesh);
    const koi = [0xe8692c, 0xf2efe6, 0xd9a13c, 0xc23b22, 0xf5f2ea].map(c => new THREE.Color(c));
    const fish = [];
    function addFish(x = 0, z = 0) {
      if (fish.length >= MAXF) return;
      fish.push({ x: x + (Math.random() - 0.5), z: z + (Math.random() - 0.5), a: Math.random() * 6.28, sp: 0.4, depth: 0.35 + Math.random() * 0.5, phase: Math.random() * 9, scare: 0, size: 0.8 + Math.random() * 0.5 });
      fishMesh.setColorAt(fish.length - 1, koi[(fish.length - 1) % koi.length]);
      fishMesh.instanceColor.needsUpdate = true;
    }
    const startFish = Math.max(3, Math.min(MAXF, ctx.store.get('pond.fish', lite ? 7 : 10)));
    for (let k = 0; k < startFish; k++) addFish((Math.random() - 0.5) * R * 0.8, (Math.random() - 0.5) * R * 0.8);

    // 먹이: 떠 있다가 물고기가 먹어요. 여섯 알을 먹을 때마다 물고기가 한 마리 늘어요.
    const food = [];
    const foodMat = new THREE.MeshStandardMaterial({ color: 0x9c6b3a, roughness: 0.8 });
    const foodGeo = new THREE.SphereGeometry(0.035, 6, 4);
    let eaten = 0;
    function feed(x, z, n = 8) {
      for (let k = 0; k < n && food.length < 40; k++) {
        const fx = x + (Math.random() - 0.5) * 1.2, fz = z + (Math.random() - 0.5) * 1.2;
        if (!contains(fx, fz)) continue;
        const m = new THREE.Mesh(foodGeo, foodMat);
        m.position.set(fx, LEVEL, fz); m.userData.noPick = true;
        ctx.scene.add(m); food.push(m);
        ripple(fx, fz, 0.012);
      }
    }

    // 근처에 큰 물보라나 소리가 나면 흩어져요
    const scare = (x, z, rad, s) => { for (const f of fish) if (Math.hypot(cx + f.x - x, cz + f.z - z) < rad) f.scare = Math.max(f.scare, s); };
    world.on('splash', ev => { if (ev.pond) scare(ev.x, ev.z, 2 + ev.speed * 0.5, 2); });
    world.on('boom', () => scare(cx, cz, 99, 3));

    // 끌면 손가락이 물을 가르듯 지나간 자리를 따라 물결이 생겨요
    let wake = null, wakeSnd = 0;
    const wp = new THREE.Vector3();
    function wakeTo(x, z, now) {
      if (!contains(x, z)) { wake = null; return; }
      if (!wake) { wake = { x, z, t: now }; ripple(x, z, 0.04); return; }
      const dx = x - wake.x, dz = z - wake.z, dist = Math.hypot(dx, dz);
      if (dist < 0.12) return;
      const speed = dist / Math.max(0.016, (now - wake.t) / 1000);
      const amp = Math.min(0.09, 0.025 + speed * 0.008), steps = Math.ceil(dist / 0.22);
      for (let k = 1; k <= steps; k++) ripple(wake.x + dx * k / steps, wake.z + dz * k / steps, amp * 0.8);
      if (speed > 5 && Math.random() < 0.5) spray(x, z, 3, 0.35);
      if (now - wakeSnd > 130) { wakeSnd = now; wp.set(x, LEVEL, z); sound.noise({ dur: 0.18, gain: Math.min(0.08, 0.015 + speed * 0.006) * sound.volAt(wp), freq: 900 + Math.random() * 600, type: 'bandpass', q: 1.2, pan: sound.panAt(wp) }); }
      scare(x, z, 1.6, 1);
      wake = { x, z, t: now };
    }
    ctx.clickable(water, {
      hint: L('물결 만들기 (끌어도 돼요)', 'Make ripples (drag works too)'),
      drag: {
        start(pk) { if (!pk.point) return false; wake = null; return true; },
        move(pk) { if (pk.ray && ctx.rayToPlane(pk.ray, LEVEL, wp)) wakeTo(wp.x, wp.z, performance.now()); },
        end() { wake = null; }
      },
      click: pk => {
        if (!pk.point) return;
        ripple(pk.point.x, pk.point.z, 0.14);
        spray(pk.point.x, pk.point.z, 10, 0.45);
        sound.tone(520 + Math.random() * 260, { dur: 0.35, gain: 0.06, pan: sound.panAt(pk.point) });
        scare(pk.point.x, pk.point.z, 2, 1.2);
      }
    });


    world.provide('pond', {
      ripple, contains, feed, level: LEVEL, center: new THREE.Vector3(cx, LEVEL, cz), radius: SHORE,
      surface: (x, z) => LEVEL + sample(x, z) * VIS,
      spray: (x, z, n = 6, power = 0.5) => spray(x, z, n, power),
      fishCount: () => fish.length
    });

    let acc = 0, ambT = 0;
    const dummy = new THREE.Object3D();
    return {
      activate() { ripple(cx, cz, 0.3); spray(cx, cz, 20, 0.7); splashSound(cx, cz, 3); },
      // 들어간 사람이 물가에서 물을 튀겨요
      use(a) {
        const d = Math.hypot(a.x - cx, a.z - cz) || 1, k = Math.max(0, Math.min(SHORE * 0.85, d - 0.9)) / d;
        const x = cx + (a.x - cx) * k, z = cz + (a.z - cz) * k;
        ripple(x, z, 0.18); spray(x, z, 12, 0.5); splashSound(x, z, 1.5);
      },
      useLabel: L('물 튀기기', 'Splash the water'), useRadius: SHORE,
      update(dt, t) {
        acc += dt;
        let n = 0;
        while (acc > 1 / 60 && n < 3) { step(); acc -= 1 / 60; n++; }
        if (n === 3) acc = 0;
        if (!calm && (ambT += dt) > 0.6) { ambT = 0; const a = Math.random() * 6.28, r = Math.random() * SHORE * 0.8; ripple(cx + Math.cos(a) * r, cz + Math.sin(a) * r, 0.006); }

        // 보이는 높이는 작게, 대신 노멀은 물결 기울기를 따라 그려서 물결은 또렷하고 출렁임은 적게
        const nrm = geo.attributes.normal;
        for (let v = 0; v < pos.count; v++) {
          const k = order[v];
          pos.setY(v, h[k] * VIS);
          const i = k % N, j = (k / N) | 0;
          const hx = (h[k + (i < N - 1 ? 1 : 0)] - h[k - (i > 0 ? 1 : 0)]) / (2 * D);
          const hz = (h[k + (j < N - 1 ? N : 0)] - h[k - (j > 0 ? N : 0)]) / (2 * D);
          const nx = -hx * SLOPE, nz = -hz * SLOPE, il = 1 / Math.sqrt(nx * nx + 1 + nz * nz);
          nrm.setXYZ(v, nx * il, il, nz * il);
        }
        pos.needsUpdate = true; nrm.needsUpdate = true;
        n1.offset.set(t * 0.011, t * 0.007); n2.offset.set(-t * 0.008, t * 0.012);

        for (const pd of pads) {
          const wx = cx + pd.m.position.x, wz = cz + pd.m.position.z;
          pd.m.position.y = LEVEL + sample(wx, wz) * VIS + 0.012 - site.level;
          const gx = sample(wx + 0.25, wz) - sample(wx - 0.25, wz), gz = sample(wx, wz + 0.25) - sample(wx, wz - 0.25);
          pd.vx = (pd.vx - gx * 4 * dt) * (1 - dt * 0.8); pd.vz = (pd.vz - gz * 4 * dt) * (1 - dt * 0.8);
          const nx = pd.m.position.x + pd.vx * dt, nz = pd.m.position.z + pd.vz * dt;
          if (Math.hypot(nx, nz) < SHORE * 0.8 && contains(cx + nx, cz + nz)) { pd.m.position.x = nx; pd.m.position.z = nz; } else { pd.vx *= -0.5; pd.vz *= -0.5; }
          pd.m.rotation.z = gx * 0.6; pd.m.rotation.x = -gz * 0.6;
        }

        // 물보라
        let alive = 0;
        for (let i = 0; i < MAXD; i++) {
          if (dLife[i] <= 0) continue;
          alive++;
          dVel[i * 3 + 1] -= 9.8 * dt;
          dPos[i * 3] += dVel[i * 3] * dt; dPos[i * 3 + 1] += dVel[i * 3 + 1] * dt; dPos[i * 3 + 2] += dVel[i * 3 + 2] * dt;
          if (dPos[i * 3 + 1] < LEVEL && dVel[i * 3 + 1] < 0) {
            dLife[i] = 0;
            if (Math.random() < 0.15) ripple(dPos[i * 3], dPos[i * 3 + 2], 0.01);
            dPos[i * 3 + 1] = -999;
          }
        }
        if (alive) dGeo.attributes.position.needsUpdate = true;
        drops.visible = alive > 0;

        // 먹이는 물결을 따라 오르내려요
        for (const m of food) m.position.y = LEVEL + sample(m.position.x, m.position.z) * VIS + 0.005;

        // 물고기
        for (let i = 0; i < fish.length; i++) {
          const f = fish[i];
          f.scare = Math.max(0, f.scare - dt);
          const tx = Math.cos(f.a), tz = Math.sin(f.a);
          let best = null, bd = 6;
          for (const m of food) { const d = Math.hypot(m.position.x - cx - f.x, m.position.z - cz - f.z); if (d < bd) { bd = d; best = m; } }
          let want;
          if (best && f.scare <= 0) {
            want = Math.atan2(best.position.z - cz - f.z, best.position.x - cx - f.x);
            if (bd < 0.15) {
              ctx.scene.remove(best); food.splice(food.indexOf(best), 1);
              ripple(best.position.x, best.position.z, 0.02);
              if (++eaten % 6 === 0 && fish.length < MAXF) { addFish(f.x, f.z); ctx.store.set('pond.fish', fish.length); world.emit('fish', { count: fish.length }); }
            }
          } else want = f.a + Math.sin(t * 0.7 + f.phase) * 0.8;
          for (let j = 0; j < fish.length; j++) if (j !== i) {
            const o = fish[j], d = Math.hypot(o.x - f.x, o.z - f.z);
            if (d < 0.45 && d > 0) want += ((o.x - f.x) * tz - (o.z - f.z) * tx > 0 ? -0.6 : 0.6);
          }
          const nx = f.x + tx * 0.8, nz = f.z + tz * 0.8;
          if (Math.hypot(nx, nz) > SHORE * 0.78 || terrain.heightAt(cx + nx, cz + nz) > LEVEL - 0.35) want = Math.atan2(-f.z, -f.x);
          const da = ((want - f.a + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
          const turn = (f.scare > 0 ? 5 : 2.2) * dt;
          f.a += Math.max(-turn, Math.min(turn, da));
          const spd = f.scare > 0 ? 1.8 : best ? 0.9 : 0.35 + Math.sin(t + f.phase) * 0.1;
          f.sp += (spd - f.sp) * Math.min(1, dt * 3);
          f.x += Math.cos(f.a) * f.sp * dt; f.z += Math.sin(f.a) * f.sp * dt;
          const floorY = terrain.heightAt(cx + f.x, cz + f.z) - site.level;
          const y = Math.max(floorY + 0.12, LEVEL - site.level - (best ? 0.1 : f.depth));
          dummy.position.set(f.x, y, f.z);
          dummy.rotation.set(0, Math.PI / 2 - f.a + Math.sin(t * 9 * (0.5 + f.sp) + f.phase) * 0.15, 0);
          dummy.scale.setScalar(f.size);
          dummy.updateMatrix();
          fishMesh.setMatrixAt(i, dummy.matrix);
        }
        fishMesh.count = fish.length;
        fishMesh.instanceMatrix.needsUpdate = true;
      }
    };
  }
};
