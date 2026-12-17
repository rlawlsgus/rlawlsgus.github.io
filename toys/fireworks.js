// 불꽃 발사대: 누르면 여러 발이 하늘 높이 올라가 크게 터져요. 터지는 소리에 동물과 새가 놀라고, 연못에 떨어진 불티는 물결을 만들어요.
import { L } from '../js/i18n.js';

export default {
  id: 'fireworks',
  name: L('불꽃 발사대', 'Fireworks'),
  hint: L('버튼을 누르면 불꽃이 여러 발 올라가요. 밤에 더 잘 보여요.', 'Press the button to launch a volley. Best at night.'),
  site: { x: -6, z: 18, r: 2.4, grass: false, blend: 2 },
  labelY: 2.2,

  create(ctx) {
    const { THREE, root, world, sound, lite, renderer, camera } = ctx;
    const concrete = new THREE.MeshStandardMaterial({ color: 0xa8a59e, roughness: 0.92 });
    const tubeMat = new THREE.MeshStandardMaterial({ color: 0x2b2f33, metalness: 0.7, roughness: 0.45 });

    const slab = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.18, 2.4), concrete);
    slab.position.y = 0.09; slab.receiveShadow = slab.castShadow = true; root.add(slab);
    const tubes = [];
    [[-1, -0.4, 0.08], [0, 0.35, 0], [1, -0.3, -0.1]].forEach(([x, z, tilt]) => {
      const t = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.9, 20, 1, true), tubeMat);
      t.position.set(x, 0.6, z); t.rotation.z = tilt; t.castShadow = true;
      const inner = new THREE.Mesh(new THREE.CircleGeometry(0.15, 20), new THREE.MeshStandardMaterial({ color: 0x111111 }));
      inner.rotation.x = -Math.PI / 2; inner.position.y = 0.3; t.add(inner);
      root.add(t); tubes.push(t);
    });
    // 발사 버튼
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.9, 0.3), new THREE.MeshStandardMaterial({ color: 0x3a3e43, metalness: 0.4, roughness: 0.5 }));
    post.position.set(1.4, 0.63, 0.9); post.castShadow = true; root.add(post);
    const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.06, 24), new THREE.MeshStandardMaterial({ color: 0xd9483b, roughness: 0.35, emissive: 0xd9483b, emissiveIntensity: 0.2 }));
    btn.position.set(1.4, 1.1, 0.9); root.add(btn);
    ctx.addGlow(btn.material);
    ctx.clickable(root, { hint: L('불꽃 쏘기', 'Launch fireworks'), click: () => volley(), always: true });

    // ---- 입자: 부드러운 둥근 빛 점 (크기는 m 단위, 멀수록 작게) ----
    const MAX = lite ? 2600 : 7000;
    const P = new Float32Array(MAX * 3).fill(-999), V = new Float32Array(MAX * 3);
    const BC = new Float32Array(MAX * 3), Cc = new Float32Array(MAX * 3);
    const S0 = new Float32Array(MAX), Sz = new Float32Array(MAX);
    const Lf = new Float32Array(MAX), L0 = new Float32Array(MAX);
    const K = new Uint8Array(MAX), G = new Float32Array(MAX), DR = new Float32Array(MAX), TT = new Float32Array(MAX);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(P, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(Cc, 3));
    geo.setAttribute('size', new THREE.BufferAttribute(Sz, 1));
    const mat = new THREE.ShaderMaterial({
      uniforms: { uScale: { value: 800 } },
      vertexShader: `
        attribute float size; attribute vec3 color; varying vec3 vC;
        uniform float uScale;
        void main() {
          vC = color;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = size <= 0.0 ? 0.0 : clamp(size * uScale / -mv.z, 2.0, 220.0);
        }`,
      fragmentShader: `
        varying vec3 vC;
        void main() {
          vec2 d = gl_PointCoord - 0.5; float r2 = dot(d, d) * 4.0;
          if (r2 > 1.0) discard;
          float glow = (1.0 - r2); glow *= glow * glow;
          float core = exp(-r2 * 14.0);
          gl_FragColor = vec4(vC * (glow * 0.35 + core * 1.8), 1.0);
        }`,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false
    });
    const pts = new THREE.Points(geo, mat);
    pts.frustumCulled = false; pts.userData.noPick = true; pts.renderOrder = 5;
    ctx.scene.add(pts);
    let next = 0;
    // kind: 0 별, 1 꼬리를 남기는 별(버드나무), 2 끝에 반짝이는 별, 3 꼬리 불티, 4 섬광
    function emit(x, y, z, vx, vy, vz, life, c, k, size, kind = 0, grav = 1, drag = 1.4) {
      const i = next++ % MAX;
      P[i * 3] = x; P[i * 3 + 1] = y; P[i * 3 + 2] = z;
      V[i * 3] = vx; V[i * 3 + 1] = vy; V[i * 3 + 2] = vz;
      Lf[i] = L0[i] = life;
      BC[i * 3] = c.r * k; BC[i * 3 + 1] = c.g * k; BC[i * 3 + 2] = c.b * k;
      S0[i] = size; K[i] = kind; G[i] = grav; DR[i] = drag; TT[i] = Math.random() * 0.05;
    }

    // 터질 때 주변을 비추는 빛 (하나를 계속 다시 써요)
    const flash = new THREE.PointLight(0xffd8a8, 0, 160, 1);
    ctx.scene.add(flash);

    const PALETTE = ['#ff5a3c', '#ffd166', '#6fd6ff', '#9dff7a', '#ff8ef5', '#ffffff', '#ff9f1c', '#b18cff'];
    const pickC = () => new THREE.Color(PALETTE[Math.floor(Math.random() * PALETTE.length)]);
    const tc = new THREE.Color(), GOLD = new THREE.Color('#ffb347'), WHITE = new THREE.Color(1, 1, 1), SPARK = new THREE.Color(1, 0.72, 0.4);
    const rockets = [];
    const v3 = new THREE.Vector3();
    function launch(delay = 0) {
      if (delay) return setTimeout(() => launch(0), delay);
      const tube = tubes[Math.floor(Math.random() * tubes.length)];
      tube.getWorldPosition(v3); v3.y += 0.45;
      // 처음 시점에서 잘 보이도록 화면 안쪽(+x, -z)으로 조금 기울여 쏴요
      const dir = new THREE.Vector3(0.22 - Math.sin(tube.rotation.z) * 0.6, 1, -0.16).normalize();
      const v = dir.multiplyScalar(19 + Math.random() * 3).add(new THREE.Vector3((Math.random() - 0.5) * 3, 0, (Math.random() - 0.5) * 3));
      rockets.push({ p: v3.clone(), v, fuse: 0.9 + Math.random() * 0.25, color: pickC(), kind: Math.floor(Math.random() * 4) });
      sound.noise({ dur: 1.4, gain: 0.09 * sound.volAt(v3), freq: 500, type: 'bandpass', q: 2, sweep: 4, pan: sound.panAt(v3) });
      btn.position.y = 1.08; setTimeout(() => { btn.position.y = 1.1; }, 140);
    }
    function volley() { const n = 3 + Math.floor(Math.random() * 3); for (let k = 0; k < n; k++) launch(k * (350 + Math.random() * 300)); }

    const big = lite ? 1 : 1.25;
    function burst(r) {
      const n = lite ? 350 : 900;
      const c1 = r.color, c2 = Math.random() < 0.5 ? pickC() : c1;
      const sp = 13 + Math.random() * 5;
      // 고리 모양이 놓일 기울어진 평면
      const ax = new THREE.Vector3(Math.random() - 0.5, Math.random() * 0.6 + 0.4, Math.random() - 0.5).normalize();
      const u1 = new THREE.Vector3(1, 0, 0).cross(ax).normalize(), u2 = ax.clone().cross(u1);
      for (let k = 0; k < n; k++) {
        let x, y, z, m = 1;
        if (r.kind === 1 && k < n * 0.7) { // 고리
          const a = (k / (n * 0.7)) * Math.PI * 2;
          x = u1.x * Math.cos(a) + u2.x * Math.sin(a); y = u1.y * Math.cos(a) + u2.y * Math.sin(a); z = u1.z * Math.cos(a) + u2.z * Math.sin(a);
          m = 0.95 + Math.random() * 0.1;
        } else {
          const u = Math.random() * 2 - 1, a = Math.random() * Math.PI * 2, s = Math.sqrt(1 - u * u);
          x = Math.cos(a) * s; y = u; z = Math.sin(a) * s;
          m = r.kind === 1 ? 0.35 + Math.random() * 0.2 : 0.8 + Math.random() * 0.2;
        }
        if (r.kind === 2) { // 버드나무: 금빛, 느리고 오래, 늘어지는 꼬리
          emit(r.p.x, r.p.y, r.p.z, x * sp * 0.75 * m, y * sp * 0.75 * m + 2, z * sp * 0.75 * m, 3.2 + Math.random() * 1.2, GOLD, 1.5, 0.65 * big, 1, 1.3, 1.9);
        } else if (r.kind === 3) { // 국화 + 끝에서 반짝임
          emit(r.p.x, r.p.y, r.p.z, x * sp * m, y * sp * m, z * sp * m, 2.4 + Math.random() * 0.9, k % 2 ? c2 : c1, 1.7, 0.75 * big, 2, 1, 1.5);
        } else { // 모란 / 고리
          emit(r.p.x, r.p.y, r.p.z, x * sp * m, y * sp * m, z * sp * m, 2.3 + Math.random() * 1.1, k % 3 === 0 ? c2 : c1, 1.8, 0.8 * big, !lite && k % 3 === 1 ? 1 : 0, 1, 1.5);
        }
      }
      // 섬광 (가운데 커다란 빛)
      emit(r.p.x, r.p.y, r.p.z, 0, 0, 0, 0.35, WHITE, 3, 16 * big, 4, 0, 0);
      emit(r.p.x, r.p.y, r.p.z, 0, 0, 0, 0.6, c1, 2, 26 * big, 4, 0, 0);
      flash.position.copy(r.p); flash.color.copy(c1).lerp(WHITE, 0.4); flash.intensity = 420;
      const vol = sound.volAt(r.p), pan = sound.panAt(r.p);
      const dist = r.p.distanceTo(camera.position);
      setTimeout(() => {
        sound.noise({ dur: 1.8, gain: 0.4 * vol, freq: 150, q: 0.5, sweep: 0.35, pan });
        sound.noise({ dur: 0.3, gain: 0.22 * vol, freq: 2400, type: 'highpass', pan });
        const crackles = r.kind === 3 ? 16 : 6;
        for (let k = 0; k < crackles; k++) setTimeout(() => sound.noise({ dur: 0.05, gain: 0.05 * vol, freq: 3000 + Math.random() * 2500, type: 'highpass', pan }), 900 + Math.random() * 1400);
      }, Math.min(500, dist * 3));
      world.emit('boom', { pos: r.p.clone(), power: 1.4, color: '#' + c1.getHexString() });
    }

    const sz = new THREE.Vector2();
    const api = {
      activate() { volley(); },
      use: () => volley(), useLabel: L('불꽃 쏘기', 'Launch fireworks'),
      update(dt) {
        renderer.getDrawingBufferSize(sz);
        mat.uniforms.uScale.value = sz.y / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2));
        const nightK = world.isNight() ? 1 : 1.35; // 낮에는 조금 더 밝게
        for (let k = rockets.length - 1; k >= 0; k--) {
          const r = rockets[k];
          r.v.y -= 9.8 * dt * 0.6;
          r.p.addScaledVector(r.v, dt);
          r.fuse -= dt;
          for (let j = 0; j < 3; j++) emit(r.p.x, r.p.y, r.p.z, (Math.random() - 0.5) * 1.2, -2 - Math.random() * 2, (Math.random() - 0.5) * 1.2, 0.5 + Math.random() * 0.4, SPARK, 1.3, 0.55 * big, 3, 0.3, 2);
          if (r.fuse <= 0) { burst(r); rockets.splice(k, 1); }
        }
        flash.intensity *= Math.max(0, 1 - dt * 4);
        if (flash.intensity < 1) flash.intensity = 0;
        const pond = world.get('pond');
        let alive = 0;
        for (let i = 0; i < MAX; i++) {
          if (Lf[i] <= 0) continue;
          alive++;
          Lf[i] -= dt;
          const drag = Math.max(0, 1 - dt * DR[i]);
          V[i * 3] *= drag; V[i * 3 + 1] = V[i * 3 + 1] * drag - 9.8 * dt * 0.32 * G[i]; V[i * 3 + 2] *= drag;
          P[i * 3] += V[i * 3] * dt; P[i * 3 + 1] += V[i * 3 + 1] * dt; P[i * 3 + 2] += V[i * 3 + 2] * dt;
          const f = Math.max(0, Lf[i] / L0[i]);
          let b, s = 1;
          if (K[i] === 4) { b = f * f; s = 0.6 + f * 0.4; }
          else {
            b = f > 0.25 ? 1 : f / 0.25;
            if (K[i] === 2 && f < 0.45) { b *= Math.random() < 0.45 ? 0.15 : 1.6; } // 반짝반짝
            s = 0.45 + 0.55 * Math.min(1, f * 1.6);
            b *= 0.55 + 0.45 * Math.min(1, f * 2.5);
            // 버드나무 별은 꼬리 불티를 흘려요
            if (K[i] === 1 && (TT[i] -= dt) <= 0) {
              TT[i] = lite ? 0.12 : 0.06;
              const j = next % MAX;
              if (Lf[j] <= 0 || K[j] === 3) { tc.setRGB(BC[i * 3], BC[i * 3 + 1], BC[i * 3 + 2]); emit(P[i * 3], P[i * 3 + 1], P[i * 3 + 2], 0, -0.3, 0, 0.7, tc, 0.45 * f + 0.15, 0.5 * big, 3, 0.15, 1); }
            }
          }
          b *= nightK;
          Cc[i * 3] = BC[i * 3] * b; Cc[i * 3 + 1] = BC[i * 3 + 1] * b * (0.85 + 0.15 * f); Cc[i * 3 + 2] = BC[i * 3 + 2] * b * (0.7 + 0.3 * f);
          Sz[i] = S0[i] * s;
          // 연못에 떨어진 불티는 작은 물결을 남겨요
          if (pond && P[i * 3 + 1] < pond.level + 0.05 && pond.contains(P[i * 3], P[i * 3 + 2])) {
            pond.ripple(P[i * 3], P[i * 3 + 2], 0.012); Lf[i] = 0;
          } else if (P[i * 3 + 1] < 12 && P[i * 3 + 1] < ctx.terrain.heightAt(P[i * 3], P[i * 3 + 2])) Lf[i] = 0;
          if (Lf[i] <= 0) { P[i * 3 + 1] = -999; Sz[i] = 0; }
        }
        pts.visible = alive > 0;
        if (alive) { geo.attributes.position.needsUpdate = true; geo.attributes.color.needsUpdate = true; geo.attributes.size.needsUpdate = true; }
      }
    };
    return api;
  }
};
