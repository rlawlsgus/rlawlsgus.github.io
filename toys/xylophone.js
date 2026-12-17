// 실로폰: 공이 건반 위를 굴러가면 건반마다 제 음이 나요. 건반을 직접 눌러도 돼요.
import { woodTexture } from '../js/textures.js';
import { L } from '../js/i18n.js';

const NOTES = [523.25, 587.33, 659.25, 698.46, 783.99, 880.0, 987.77, 1046.5]; // 도레미파솔라시도
const NAMES = L('도 레 미 파 솔 라 시 도', 'C D E F G A B C').split(' ');

export default {
  id: 'xylophone',
  name: L('실로폰', 'Xylophone'),
  hint: L('건반을 누르거나, 비탈에서 공을 굴려 보세요.', 'Press the bars, or roll a ball down the ramp.'),
  site: { x: 3, z: 6, r: 3.3, group: 'play', grass: false, ground: 'soil', blend: 1.5 },
  labelY: 1.4,

  create(ctx) {
    const { THREE, root, physics, sound, world } = ctx;
    const TOP = 0.32;            // 건반 윗면 높이 (공이 지나가는 길)
    const X0 = -2.6, STEP = 0.74, BW = 0.62, BT = 0.06;

    const rosewood = woodTexture(256, [112, 52, 34]);
    rosewood.repeat.set(1, 2);
    const steel = new THREE.MeshStandardMaterial({ color: 0x8d9298, metalness: 0.9, roughness: 0.32 });
    const frameWood = new THREE.MeshStandardMaterial({ map: woodTexture(256, [74, 60, 48]), roughness: 0.7 });
    const felt = new THREE.MeshStandardMaterial({ color: 0x2b2b2b, roughness: 1 });

    // 받침
    const frameLen = NOTES.length * STEP + 0.6;
    for (const z of [-0.74, 0.74]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(frameLen, 0.12, 0.16), frameWood);
      rail.position.set(X0 + (NOTES.length - 1) * STEP / 2, TOP - BT - 0.08, z * (1 - 0.0));
      rail.castShadow = rail.receiveShadow = true;
      root.add(rail);
      const pad = new THREE.Mesh(new THREE.BoxGeometry(frameLen - 0.1, 0.02, 0.1), felt);
      pad.position.set(rail.position.x, TOP - BT - 0.01, z);
      root.add(pad);
      for (const x of [X0 - 0.2, X0 + (NOTES.length - 1) * STEP + 0.2]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, TOP - 0.1, 0.1), frameWood);
        leg.position.set(x, (TOP - 0.1) / 2 - 0.02, z);
        leg.castShadow = true;
        root.add(leg);
      }
    }
    // 공이 떨어지지 않게 양옆 난간
    const guideLen = frameLen + 0.4;
    for (const z of [-0.95, 0.95]) {
      const g = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, guideLen, 10), steel);
      g.rotation.z = Math.PI / 2;
      g.position.set(X0 + (NOTES.length - 1) * STEP / 2, TOP + 0.22, z);
      g.castShadow = true;
      root.add(g);
      for (let k = 0; k <= 4; k++) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, TOP + 0.24, 8), steel);
        post.position.set(X0 - 0.4 + k * guideLen / 4, (TOP + 0.24) / 2 - 0.02, z);
        root.add(post);
      }
      const wc = new THREE.Vector3(g.position.x, TOP + 0.22, z).applyMatrix4(root.matrixWorld);
      physics.addBox({ center: wc, half: new THREE.Vector3(guideLen / 2, 0.15, 0.03), quat: root.quaternion, bounce: 0.3 });
    }

    // 건반
    const bars = [];
    NOTES.forEach((f, i) => {
      const len = 1.75 - i * 0.075;
      const mat = new THREE.MeshPhysicalMaterial({ map: rosewood, roughness: 0.38, clearcoat: 0.7, clearcoatRoughness: 0.25, emissive: 0xffc27a, emissiveIntensity: 0 });
      const bar = new THREE.Mesh(new THREE.BoxGeometry(BW, BT, len), mat);
      const x = X0 + i * STEP;
      bar.position.set(x, TOP - BT / 2, 0);
      bar.castShadow = bar.receiveShadow = true;
      root.add(bar);
      // 건반을 받치는 못
      for (const z of [-0.74, 0.74]) {
        const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.1, 6), steel);
        pin.position.set(x, TOP - BT, z);
        root.add(pin);
      }
      const b = { mesh: bar, mat, freq: f, glow: 0, wob: 0, last: 0, i };
      bars.push(b);
      const center = new THREE.Vector3(x, TOP - BT / 2, 0).applyMatrix4(root.matrixWorld);
      physics.addBox({
        center, half: new THREE.Vector3(BW / 2, BT / 2, len / 2), quat: root.quaternion, bounce: 0.25, friction: 0.2,
        onHit: (body, speed) => play(i, Math.min(1, 0.25 + speed * 0.22), body)
      });
      ctx.clickable(bar, { hint: L(`${NAMES[i]} 소리 내기`, `Play ${NAMES[i]}`), click: () => play(i, 0.8) });
    });

    // 처음과 끝을 잇는 판: 비탈에서 내려온 공이 건반에 올라타고, 끝에서는 연못 쪽으로 굴러가요
    const deckMat = new THREE.MeshStandardMaterial({ color: 0x9a9a95, roughness: 0.55, metalness: 0.6 });
    const deck = (x0, y0, x1, y1) => {
      const len = Math.hypot(x1 - x0, y1 - y0), ang = Math.atan2(y1 - y0, x1 - x0);
      const m = new THREE.Mesh(new THREE.BoxGeometry(len, 0.04, 1.2), deckMat);
      const nx = -Math.sin(ang), ny = Math.cos(ang);
      m.position.set((x0 + x1) / 2 - nx * 0.02, (y0 + y1) / 2 - ny * 0.02, 0);
      m.rotation.z = ang;
      m.castShadow = m.receiveShadow = true;
      root.add(m);
      m.updateMatrixWorld(true);
      physics.addBox({ center: m.getWorldPosition(new THREE.Vector3()), half: new THREE.Vector3(len / 2, 0.02, 0.6), quat: m.getWorldQuaternion(new THREE.Quaternion()), bounce: 0.2, friction: 0.2 });
    };
    deck(X0 - 0.75, TOP, X0 - BW / 2 - 0.02, TOP);
    const xEnd = X0 + (NOTES.length - 1) * STEP + BW / 2 + 0.02;
    deck(xEnd, TOP, xEnd + 1.4, 0.0);

    const tmpV = new THREE.Vector3();
    function play(i, vel = 0.7, body) {
      const b = bars[i];
      const now = performance.now();
      if (now - b.last < 60) return;
      b.last = now;
      b.glow = Math.min(1.5, b.glow + vel);
      b.wob = vel;
      b.mesh.getWorldPosition(tmpV);
      const g = 0.18 * vel * sound.volAt(tmpV);
      // 실로폰 건반은 기본음 위에 3배음이 또렷하게 울려요
      sound.tone(b.freq, { dur: 1.1, gain: g, partials: [[3, 0.28, 'sine'], [6.27, 0.06, 'sine'], [0.5, 0.05, 'sine']], pan: sound.panAt(tmpV) });
      world.emit('note', { i, freq: b.freq, pos: tmpV.clone(), velocity: vel, body });
    }
    world.provide('xylophone', { play, count: NOTES.length });

    return {
      activate() { NOTES.forEach((_, i) => setTimeout(() => play(i, 0.6), i * 110)); },
      // 들어간 사람이 치면 가장 가까운 건반이 울려요
      use(a) {
        let best = 0, bd = Infinity;
        for (const b of bars) { b.mesh.getWorldPosition(tmpV); const d = Math.hypot(tmpV.x - a.x, tmpV.z - a.z); if (d < bd) { bd = d; best = b.i; } }
        play(best, 0.85);
      },
      useLabel: L('실로폰 치기', 'Play the xylophone'),
      update(dt, t) {
        for (const b of bars) {
          b.glow = Math.max(0, b.glow - dt * 2.4);
          b.mat.emissiveIntensity = b.glow * 0.25;
          b.wob = Math.max(0, b.wob - dt * 3);
          b.mesh.rotation.x = Math.sin(t * 70) * b.wob * 0.02;
        }
      }
    };
  }
};
