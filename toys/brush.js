// 붓: 받침대의 붓을 들면 섬 어디에든 그릴 수 있어요. 땅과 풀에 물감이 묻고, 공은 색이 바뀌고, 물에 닿으면 물결이 일어요.
// 그린 것은 이 브라우저에 저장돼서 다시 와도 남아 있어요.
import { woodTexture } from '../js/textures.js';
import { L } from '../js/i18n.js';

const COLORS = ['#1f1f1f', '#f4f1ea', '#d9483b', '#f2b134', '#3e8e63', '#2f6f9f', '#8e5bd9', '#ff8fa3'];
const SIZES = [[L('가늘게', 'Thin'), 0.25], [L('보통', 'Medium'), 0.5], [L('굵게', 'Thick'), 1.0]];

export default {
  id: 'brush',
  name: L('붓', 'Brush'),
  hint: L('붓을 들어 섬에 직접 그려 보세요.', 'Pick up the brush and paint on the island.'),
  site: { x: 1.5, z: -2.5, r: 1.4, grass: false, blend: 1.5 },
  labelY: 1.9,

  create(ctx) {
    const { THREE, root, world, terrain, sound, camera, store } = ctx;
    let color = store.get('brush.color', COLORS[2]);
    let size = store.get('brush.size', 0.5);

    // ---- 받침대와 물감통 ----
    const stone = new THREE.MeshStandardMaterial({ color: 0xbdb8ae, roughness: 0.9 });
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.9, 0.8), stone);
    plinth.position.y = 0.45; plinth.castShadow = plinth.receiveShadow = true; root.add(plinth);
    const top = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.05, 0.9), new THREE.MeshStandardMaterial({ color: 0x2b2d30, roughness: 0.6, metalness: 0.3 }));
    top.position.y = 0.925; root.add(top);
    const pots = [];
    COLORS.forEach((c, i) => {
      const pot = new THREE.Group();
      const can = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.12, 20, 1, true), new THREE.MeshStandardMaterial({ color: 0xc9ccd0, metalness: 0.85, roughness: 0.3, side: THREE.DoubleSide }));
      const paint = new THREE.Mesh(new THREE.CircleGeometry(0.068, 20), new THREE.MeshStandardMaterial({ color: c, roughness: 0.25 }));
      paint.rotation.x = -Math.PI / 2; paint.position.y = 0.045;
      pot.add(can, paint);
      pot.position.set(-0.62 + (i % 4) * 0.17, 1.01, -0.22 + Math.floor(i / 4) * 0.17);
      root.add(pot);
      pots.push(pot);
      ctx.clickable(pot, { hint: L('이 색으로 그리기', 'Paint with this colour'), always: true, click: () => { setColor(c); pickUp(); } });
    });

    // ---- 붓 ----
    const brush = new THREE.Group();
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.035, 0.9, 16), new THREE.MeshStandardMaterial({ map: woodTexture(128, [60, 40, 28]), roughness: 0.45 }));
    handle.position.y = 0.62;
    const ferrule = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.036, 0.12, 16), new THREE.MeshStandardMaterial({ color: 0xb8bcc2, metalness: 0.95, roughness: 0.25 }));
    ferrule.position.y = 0.13;
    const bristleMat = new THREE.MeshStandardMaterial({ color: 0xd8c7a6, roughness: 0.9 });
    const bristle = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.14, 16), bristleMat);
    bristle.rotation.x = Math.PI; bristle.position.y = 0.0;
    const tipMat = new THREE.MeshStandardMaterial({ color, roughness: 0.3 });
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.06, 16), tipMat);
    tip.rotation.x = Math.PI; tip.position.y = -0.045;
    brush.add(handle, ferrule, bristle, tip);
    brush.traverse(o => { if (o.isMesh) o.castShadow = true; });
    const pickable = on => brush.traverse(o => { if (o.isMesh) o.userData.noPick = !on; });
    // 받침대 위에 비스듬히 누워 있어요
    const rest = { pos: new THREE.Vector3(0.38, 1.0, 0.1), rot: new THREE.Euler(0, 0.3, Math.PI / 2 - 0.12) };
    function putBack() { root.add(brush); brush.position.copy(rest.pos); brush.rotation.copy(rest.rot); brush.scale.setScalar(1); }
    putBack();
    ctx.clickable(brush, { hint: L('붓 들기', 'Pick up brush'), always: true, click: () => (held ? ctx.tools.select('look') : pickUp()) });
    ctx.clickable(plinth, { hint: L('붓 들기', 'Pick up brush'), always: true, click: () => (held ? ctx.tools.select('look') : pickUp()) });

    function setColor(c) {
      color = c; store.set('brush.color', c);
      tipMat.color.set(c || '#d8c7a6');
      panel.querySelectorAll('[data-color]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.color === String(c))));
    }

    // ---- 그린 것 저장 ----
    let strokes = [];
    try { strokes = store.get('brush.strokes', []) || []; } catch { strokes = []; }
    function replay() {
      terrain.clearPaint();
      for (const s of strokes) for (let k = 2; k < s.p.length; k += 2) terrain.paint(s.p[k - 2], s.p[k - 1], s.p[k], s.p[k + 1], s.c, s.w);
    }
    replay();
    let saveT = 0;
    function save() {
      clearTimeout(saveT);
      saveT = setTimeout(() => {
        let total = strokes.reduce((n, s) => n + s.p.length, 0);
        while (total > 16000 && strokes.length > 1) total -= strokes.shift().p.length;
        store.set('brush.strokes', strokes);
      }, 400);
    }

    // ---- 도구 패널 (색, 굵기, 되돌리기) ----
    const panel = document.createElement('div');
    panel.className = 'tool-options';
    panel.innerHTML = `
      <div class="swatches" role="group" aria-label="${L('색', 'Colour')}">${COLORS.map(c => `<button type="button" data-color="${c}" style="--c:${c}" aria-label="${L('색', 'Colour')} ${c}"></button>`).join('')}<button type="button" data-color="null" class="eraser" aria-label="${L('지우개', 'Eraser')}">${L('지우개', 'Eraser')}</button></div>
      <div class="seg" role="group" aria-label="${L('굵기', 'Size')}">${SIZES.map(([n, v]) => `<button type="button" data-size="${v}">${n}</button>`).join('')}</div>
      <div class="seg"><button type="button" data-act="undo">${L('되돌리기', 'Undo')}</button><button type="button" data-act="clear">${L('모두 지우기', 'Clear all')}</button></div>`;
    panel.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.color) setColor(b.dataset.color === 'null' ? null : b.dataset.color);
      if (b.dataset.size) { size = +b.dataset.size; store.set('brush.size', size); syncSize(); }
      if (b.dataset.act === 'undo') { strokes.pop(); replay(); save(); }
      if (b.dataset.act === 'clear') { strokes = []; replay(); save(); ctx.toast(L('그림을 모두 지웠어요.', 'Cleared all paint.')); }
    });
    function syncSize() { panel.querySelectorAll('[data-size]').forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.size === size))); }
    syncSize();
    setColor(color);

    // ---- 그리기 ----
    let held = false, drawing = null, last = null, lastPaintEmit = null, hoverPt = null, brushT = 0;
    const target = new THREE.Vector3(), tmp = new THREE.Vector3();
    function pickUp() { if (!held) ctx.tools.select('brush'); }
    function surface(p) {
      if (!p?.point) return null;
      const pond = world.get('pond');
      return { x: p.point.x, y: p.point.y, z: p.point.z, water: !!(pond && pond.contains(p.point.x, p.point.z) && Math.abs(p.point.y - pond.surface(p.point.x, p.point.z)) < 0.3), ground: p.object === terrain.mesh };
    }
    function dab(s) {
      if (!last) { last = s; }
      if (s.water) {
        const pond = world.get('pond');
        if (!lastPaintEmit || Math.hypot(s.x - lastPaintEmit.x, s.z - lastPaintEmit.z) > 0.35) pond.ripple(s.x, s.z, 0.03 + size * 0.04);
      } else if (s.ground) {
        terrain.paint(last.x, last.z, s.x, s.z, color, size);
        drawing.p.push(+s.x.toFixed(2), +s.z.toFixed(2));
      }
      if (!lastPaintEmit || Math.hypot(s.x - lastPaintEmit.x, s.z - lastPaintEmit.z) > 0.3) {
        lastPaintEmit = s;
        if (color) world.emit('paint', { x: s.x, y: s.y, z: s.z, color, radius: size });
        if (performance.now() - brushT > 90) { brushT = performance.now(); sound.noise({ dur: 0.09, gain: 0.025, freq: 3200, type: 'bandpass', q: 0.6, pan: sound.panAt(tmp.set(s.x, s.y, s.z)) }); }
      }
      last = s;
    }

    ctx.tools.add({
      id: 'brush', name: L('붓', 'Brush'), icon: 'brush', key: '3', panel, cursor: 'crosshair',
      hint: L('끌어서 그려요. 물감통을 누르면 색이 바뀌어요. Esc로 붓을 내려놓아요.', 'Drag to paint. Click a paint pot to change colour. Esc to put the brush down.'),
      onSelect() { held = true; pickable(false); ctx.scene.add(brush); brush.scale.setScalar(1.3); },
      onDeselect() { held = false; drawing = null; putBack(); pickable(true); },
      down(p) {
        const s = surface(p); if (!s) return;
        drawing = { c: color, w: size, p: [+s.x.toFixed(2), +s.z.toFixed(2)] };
        last = null; lastPaintEmit = null; hoverPt = s;
        dab(s);
      },
      move(p) { const s = surface(p); if (!s || !drawing) return; hoverPt = s; dab(s); },
      up() {
        if (drawing && drawing.p.length > 2) { strokes.push(drawing); save(); }
        else if (drawing && drawing.p.length === 2) { terrain.paint(drawing.p[0], drawing.p[1], drawing.p[0], drawing.p[1], drawing.c, drawing.w); strokes.push({ ...drawing, p: [...drawing.p, drawing.p[0] + 0.01, drawing.p[1]] }); save(); }
        drawing = null; last = null;
      },
      hover(p) { hoverPt = surface(p); }
    });

    world.provide('brush', { color: () => color });

    return {
      activate: pickUp,
      update(dt, t) {
        if (!held) return;
        if (hoverPt) {
          target.set(hoverPt.x, hoverPt.y + (drawing ? 0.02 : 0.35), hoverPt.z);
          brush.position.lerp(target, Math.min(1, dt * 18));
          brush.visible = true;
        }
        // 붓대는 카메라 쪽으로 기울여요
        tmp.copy(camera.position).sub(brush.position).setY(0).normalize();
        const tilt = drawing ? 0.55 : 0.35;
        brush.rotation.set(tmp.z * tilt, 0, -tmp.x * tilt);
      }
    };
  }
};
