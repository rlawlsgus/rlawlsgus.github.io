// 들어가기: 토끼, 여우, 사람을 누르면 그 눈으로 세계 안을 돌아다녀요.
// 키보드: WASD·화살표 이동, 끌어서 둘러보기, Space·E·Q·Shift 행동, Esc 나가기. 휴대폰: 왼쪽 막대, 오른쪽 단추.
import { L } from '../js/i18n.js';

export default {
  id: 'possess',
  name: L('들어가기', 'Become'),
  label: false,

  create(ctx) {
    const { THREE, camera, controls, world, terrain, sound, physics } = ctx;
    const creatures = () => world.get('creatures');
    const people = () => world.get('people');
    const balls = () => world.get('balls')?.list() || [];

    // ---- 생명체마다 다른 몸 ----
    const KINDS = {
      rabbit: {
        name: L('토끼', 'Rabbit'), eye: 0.3, walk: 1.7, run: 3.4, bob: 0.07,
        actions: [
          { id: 'jump', key: ' ', keyLabel: 'Space', label: L('깡충', 'Hop') },
          { id: 'eat', key: 'e', keyLabel: 'E', label: L('꽃 먹기', 'Eat flower') }
        ]
      },
      fox: {
        name: L('여우', 'Fox'), eye: 0.46, walk: 2.3, run: 5.6, bob: 0.025,
        actions: [
          { id: 'pounce', key: ' ', keyLabel: 'Space', label: L('덮치기', 'Pounce') },
          { id: 'howl', key: 'e', keyLabel: 'E', label: L('울기', 'Howl') }
        ]
      },
      person: {
        name: L('사람', 'Person'), eye: 1.6, walk: 1.9, run: 4.6, bob: 0.035,
        actions: [
          { id: 'jump', key: ' ', keyLabel: 'Space', label: L('점프', 'Jump') },
          { id: 'ball', key: 'e', keyLabel: 'E', label: L('공 줍기·던지기', 'Pick up / throw ball') },
          { id: 'wave', key: 'q', keyLabel: 'Q', label: L('손 흔들기', 'Wave') },
          { id: 'use', key: 'f', keyLabel: 'F', label: L('쓰기', 'Use'), ctx: true }
        ]
      }
    };

    // ---- 화면 단추 ----
    const hud = document.createElement('div');
    hud.className = 'pj'; hud.hidden = true;
    hud.innerHTML = `
      <div class="pj-top"><span class="pj-who"></span><button type="button" class="pj-exit">${L('나가기', 'Exit')} <kbd>Esc</kbd></button></div>
      <p class="pj-help">${L('WASD·화살표로 움직이고, 끌어서 둘러봐요. Shift는 달리기.', 'Move with WASD or arrows, drag to look around. Shift to run.')}</p>
      <div class="pj-stick" aria-hidden="true"><div class="pj-knob"></div></div>
      <div class="pj-acts"></div>`;
    document.body.appendChild(hud);
    const who = hud.querySelector('.pj-who'), acts = hud.querySelector('.pj-acts');
    hud.querySelector('.pj-exit').addEventListener('click', () => ctx.tools.select('look'));

    // 휴대폰 막대
    const stick = hud.querySelector('.pj-stick'), knob = hud.querySelector('.pj-knob');
    const joy = { x: 0, y: 0, id: null };
    stick.addEventListener('pointerdown', e => { joy.id = e.pointerId; stick.setPointerCapture(e.pointerId); joyMove(e); e.preventDefault(); });
    stick.addEventListener('pointermove', e => { if (e.pointerId === joy.id) joyMove(e); });
    const joyEnd = e => { if (e.pointerId !== joy.id) return; joy.id = null; joy.x = joy.y = 0; knob.style.transform = ''; };
    stick.addEventListener('pointerup', joyEnd); stick.addEventListener('pointercancel', joyEnd);
    function joyMove(e) {
      const r = stick.getBoundingClientRect(), R = r.width / 2;
      let dx = (e.clientX - r.left - R) / R, dy = (e.clientY - r.top - R) / R;
      const m = Math.hypot(dx, dy); if (m > 1) { dx /= m; dy /= m; }
      joy.x = dx; joy.y = -dy;
      knob.style.transform = `translate(${dx * R * 0.6}px, ${dy * R * 0.6}px)`;
    }

    // ---- 상태 ----
    let cur = null, K = null, yaw = 0, pitch = 0, saved = null, carry = null, look = null;
    const keys = new Set();
    const eye = new THREE.Vector3(), fwd = new THREE.Vector3(), tgt = new THREE.Vector3();

    function findAgent(p) {
      if (!p?.hit) return null;
      const a = creatures()?.fromHit(p.hit) || people()?.fromHit(p.hit);
      if (a) return a;
      // 움직이는 동물은 맞히기 어려우니, 누른 자리 가까이(1.6m)에 있으면 그 생명체로
      let best = null, bd = 1.6;
      const all = [...(creatures()?.rabbits || []), ...(creatures()?.foxes || []), ...(people()?.list() || [])];
      for (const q of all) { if (q.dead) continue; const d = Math.hypot(q.x - p.point.x, q.z - p.point.z); if (d < bd) { bd = d; best = q; } }
      return best;
    }
    function enter(a) {
      if (!a || a.dead) return false;
      if (cur) leave(false);
      cur = a; K = KINDS[a.kind] || KINDS.person; spot = null; useBtn = null; spotT = 0;
      a.ctrl = control; a.hidden = true; a.held = false; a.jy = 0; a.vy = 0; a.sp = 0;
      yaw = a.a; pitch = -0.05;
      saved = { near: camera.near };
      camera.userData.fpFov = 66; camera.near = 0.04; ctx.refit();
      controls.enabled = false; controls.autoRotate = false;
      who.textContent = L(`${K.name}의 눈으로 보는 중`, `You are a ${K.name.toLowerCase()}`);
      acts.replaceChildren(...K.actions.map(ac => {
        const b = document.createElement('button');
        b.type = 'button'; b.dataset.act = ac.id;
        b.innerHTML = `<kbd>${ac.keyLabel}</kbd><span>${ac.label}</span>`;
        if (ac.ctx) { b.hidden = true; b.classList.add('pj-use'); useBtn = b; }
        b.addEventListener('pointerdown', e => { e.stopPropagation(); act(ac.id); });
        b.addEventListener('click', e => { if (e.detail === 0) act(ac.id); }); // 키보드(Tab → Enter)로도
        return b;
      }));
      hud.hidden = false; document.body.classList.add('pj-on');
      sound.tone(a.kind === 'rabbit' ? 880 : a.kind === 'fox' ? 440 : 520, { dur: 0.25, gain: 0.06, type: 'sine' });
      return true;
    }
    function leave(fly = true, msg) {
      if (!cur) return;
      const a = cur;
      if (carry) { carry.held = false; carry.vel.set(0, -1, 0); carry = null; a.carry = false; }
      a.ctrl = null; a.hidden = false; a.jy = 0; a.vy = 0; delete a.onGround;
      // AI 가 다시 움직일 수 있는 땅으로 살짝 옮겨 줘요 (건물 바로 옆에서 나왔을 때)
      const svc = a.kind === 'person' ? people() : creatures();
      if (svc && !svc.okLand(a.x, a.z)) { const q = (svc.landNear || svc.randomLand)?.(a.x, a.z, 3); if (q) { a.x = q[0]; a.z = q[1]; } }
      spot = null; useBtn = null;
      cur = null; keys.clear(); joy.x = joy.y = 0; knob.style.transform = '';
      hud.hidden = true; document.body.classList.remove('pj-on');
      delete camera.userData.fpFov;
      if (saved) camera.near = saved.near;
      ctx.refit();
      controls.enabled = true;
      if (fly) {
        const g = terrain.heightAt(a.x, a.z) + 0.5;
        ctx.flyTo(new THREE.Vector3(a.x, g, a.z), 11, new THREE.Vector3(-Math.cos(yaw), 0.6, -Math.sin(yaw)));
      }
      if (msg) ctx.toast(msg);
    }

    // ---- 움직이기 (생명체의 AI 대신 매 프레임 불려요) ----
    // 들어간 몸은 건물·발사대 같은 실제 물체에만 막혀요 (멀리서 막던 둥근 울타리 대신)
    const BODY = { person: [0.28, 1.7], rabbit: [0.14, 0.35], fox: [0.2, 0.5] };
    let grid = null, gridN = -1;
    const _lp = new THREE.Vector3();
    function buildGrid() {
      grid = new Map(); gridN = physics.colliders.length;
      for (const c of physics.colliders) {
        let cx, cz, rr;
        if (c.type === 'box') { cx = c.center.x; cz = c.center.z; rr = Math.hypot(c.half.x, c.half.y, c.half.z); }
        else if (c.type === 'cyl') { cx = c.x; cz = c.z; rr = c.r; }
        else continue;
        for (let i = Math.floor((cx - rr) / 4); i <= Math.floor((cx + rr) / 4); i++)
          for (let j = Math.floor((cz - rr) / 4); j <= Math.floor((cz + rr) / 4); j++) {
            const k = i + ',' + j; (grid.get(k) || grid.set(k, []).get(k)).push(c);
          }
      }
    }
    const STEP = 0.35; // 이 높이까지는 걸어서 올라가요 (계단, 낮은 판)
    const _n = new THREE.Vector3();
    // (x, z) 에서 몸이 설 수 있는 가장 높은 면: 땅 또는 발 높이+STEP 아래에 있는 물체의 윗면
    function supportAt(x, z, feet) {
      if (!grid || gridN !== physics.colliders.length) buildGrid();
      let best = terrain.heightAt(x, z);
      const l = grid.get(Math.floor(x / 4) + ',' + Math.floor(z / 4));
      if (!l) return best;
      for (const c of l) {
        let top;
        if (c.type === 'cyl') {
          if (Math.hypot(x - c.x, z - c.z) > c.r) continue;
          top = c.y1;
        } else {
          _n.set(0, 1, 0).applyQuaternion(c.quat);
          if (Math.abs(_n.y) < 0.35) continue; // 세워진 판은 밟을 수 없어요
          if (_n.y < 0) _n.negate();
          const px = c.center.x + _n.x * c.half.y, py = c.center.y + _n.y * c.half.y, pz = c.center.z + _n.z * c.half.y;
          top = py - (_n.x * (x - px) + _n.z * (z - pz)) / _n.y;
          _lp.set(x - c.center.x, top - c.center.y, z - c.center.z).applyQuaternion(c.inv);
          if (Math.abs(_lp.x) > c.half.x || Math.abs(_lp.z) > c.half.z) continue;
        }
        if (top > best && top <= feet + STEP) best = top;
      }
      return best;
    }
    // 발이 feet 높이일 때 (x, z) 에서 몸이 물체에 박히는지
    function solidAt(a, x, z, feet) {
      if (!grid || gridN !== physics.colliders.length) buildGrid();
      const [r, hgt] = BODY[a.kind] || BODY.person;
      const lo = feet + STEP, hi = feet + hgt;
      if (hi <= lo) return false;
      const l = grid.get(Math.floor(x / 4) + ',' + Math.floor(z / 4));
      if (!l) return false;
      for (const c of l) {
        if (c.type === 'cyl') {
          if (Math.hypot(x - c.x, z - c.z) < c.r + r && c.y1 > lo && c.y0 < hi) return true;
        } else {
          _lp.set(x - c.center.x, (lo + hi) / 2 - c.center.y, z - c.center.z).applyQuaternion(c.inv);
          if (Math.abs(_lp.x) < c.half.x + r && Math.abs(_lp.z) < c.half.z + r && Math.abs(_lp.y) < c.half.y + (hi - lo) / 2) return true;
        }
      }
      return false;
    }
    // 지금 발 높이(절대)에서 (x, z) 로 옮겨 설 수 있는지
    function canStand(a, x, z, feetNow) {
      const g = terrain.heightAt(x, z);
      if (g < 0.2 || Math.hypot(x, z) > ctx.ISLAND * 1.05) return false; // 바다
      const pd = world.get('pond');
      if (pd?.contains(x, z) && g < pd.level - 0.15 && feetNow < pd.level) return false; // 연못은 물가까지만
      const air = a.vy !== 0 || feetNow > supportAt(a.x, a.z, feetNow) + 0.02;
      const feet = air ? Math.max(feetNow, g) : supportAt(x, z, feetNow);
      return !solidAt(a, x, z, feet);
    }
    // 가까이에서 쓸 수 있는 것 (사람만)
    let spot = null, useBtn = null, spotT = 0;
    function nearSpot(a) {
      if (a.kind !== 'person') return null;
      let best = null, bd = Infinity;
      for (const s of world.get('spots')?.list() || []) {
        const d = Math.hypot(s.x - a.x, s.z - a.z) - s.r;
        if (d < 2 && d < bd) { bd = d; best = s; }
      }
      return best;
    }
    function control(a, dt) {
      let fx = 0, fz = 0;
      if (keys.has('w') || keys.has('arrowup')) fz += 1;
      if (keys.has('s') || keys.has('arrowdown')) fz -= 1;
      if (keys.has('d') || keys.has('arrowright')) fx += 1;
      if (keys.has('a') || keys.has('arrowleft')) fx -= 1;
      fx += joy.x; fz += joy.y;
      const m = Math.min(1, Math.hypot(fx, fz));
      const run = keys.has('shift') || Math.hypot(joy.x, joy.y) > 0.92;
      let speed = m > 0.05 ? (run ? K.run : K.walk) * m : 0;
      if (a.pounce > 0) { a.pounce -= dt; speed = 7; fz = 1; fx = 0; }
      const cy = Math.cos(yaw), sy = Math.sin(yaw);
      // 앞 = (cos, sin), 오른쪽 = (-sin, cos)
      let mx = cy * fz - sy * fx, mz = sy * fz + cy * fx;
      const ml = Math.hypot(mx, mz) || 1; mx /= ml; mz /= ml;
      a.sp += (speed - a.sp) * Math.min(1, dt * 8);
      if (a.sp > 0.02) {
        if (m > 0.05 || a.pounce > 0) a.a = Math.atan2(mz, mx);
        const nx = a.x + Math.cos(a.a) * a.sp * dt, nz = a.z + Math.sin(a.a) * a.sp * dt;
        const fNow = terrain.heightAt(a.x, a.z) + a.jy;
        if (canStand(a, nx, nz, fNow)) { a.x = nx; a.z = nz; }
        else if (canStand(a, nx, a.z, fNow)) a.x = nx;
        else if (canStand(a, a.x, nz, fNow)) a.z = nz;
        // 새 자리 땅 높이에 맞춰 발 높이(땅에서 잰 값)를 다시 맞춰요: 절대 높이는 그대로
        const gN = terrain.heightAt(a.x, a.z);
        a.jy = fNow - gN;
        if (a.onGround !== false && a.vy === 0) { // 걷는 중이면 오르막·내리막·턱을 따라 붙어 걸어요
          const sup = supportAt(a.x, a.z, fNow);
          if (fNow - sup < STEP + 0.1) a.jy = sup - gN;
        }
        a.hop = (a.hop || 0) + dt * (5 + a.sp * 2.2);
      }
      // 서 있기·떨어지기·뛰기: 발 밑(땅이나 물체 윗면)까지 중력으로 내려와요
      {
        const g = terrain.heightAt(a.x, a.z), feet = g + a.jy;
        const base = supportAt(a.x, a.z, feet) - g;
        if (a.vy !== 0 || a.jy > base + 0.02) {
          a.vy -= 13 * dt; a.jy += a.vy * dt;
          if (a.jy <= base) {
            a.jy = base; a.vy = 0;
            if (a.wasPounce) {
              a.wasPounce = false;
              const got = creatures()?.catchNear(a, 1.4);
              ctx.toast(got ? L('토끼를 잡았어요.', 'You caught a rabbit.') : L('놓쳤어요.', 'Missed.'));
              if (got) sound.noise({ dur: 0.15, gain: 0.08, freq: 500 });
            }
          }
        } else { a.jy = base; a.vy = 0; }
        a.onGround = a.vy === 0 && a.jy <= base + 0.02;
      }
      if (a.age != null) a.age += dt;
      if (a.e != null) a.e = Math.max(0.2, a.e - dt * 0.004);
      a.fearT = 0;
      // 사람은 걸어가며 공을 차요
      if (a.kind === 'person') {
        for (const b of balls()) {
          if (b.held || b === carry) continue;
          const dx = b.pos.x - a.x, dz = b.pos.z - a.z, d = Math.hypot(dx, dz);
          if (d < 0.5 && b.pos.y < terrain.heightAt(a.x, a.z) + 0.6 + a.jy) {
            const k = 2 + a.sp * 1.6;
            b.vel.x = Math.cos(a.a) * k + dx; b.vel.z = Math.sin(a.a) * k + dz; b.vel.y = 1.5 + a.sp * 0.4;
            sound.tone(300, { dur: 0.07, gain: 0.08, type: 'triangle' });
          }
        }
      }
    }

    // ---- 행동 ----
    function act(id) {
      const a = cur; if (!a) return;
      const onGround = a.onGround !== false && a.vy === 0;
      if (id === 'jump' && onGround) { a.vy = a.kind === 'rabbit' ? 4.6 : 4.2; a.onGround = false; sound.noise({ dur: 0.08, gain: 0.03, freq: 900 }); }
      if (id === 'pounce' && onGround) { a.vy = 3.6; a.onGround = false; a.pounce = 0.5; a.wasPounce = true; sound.noise({ dur: 0.15, gain: 0.05, freq: 700 }); }
      if (id === 'eat') {
        if (creatures()?.eat(a, 1.2)) { ctx.toast(L('꽃을 먹었어요. 힘이 나요.', 'You ate a flower.')); sound.tone(1200, { dur: 0.06, gain: 0.04 }); sound.tone(1500, { dur: 0.06, gain: 0.04, when: 0.08 }); }
        else ctx.toast(L('가까이에 꽃이 없어요.', 'No flowers nearby.'));
      }
      if (id === 'howl') {
        [[330, 0, 0.5], [440, 0.3, 0.9], [392, 1.1, 0.8]].forEach(([f, w, d]) => sound.tone(f, { dur: d, gain: 0.07, type: 'triangle', when: w }));
        const n = creatures()?.scare(a.x, a.z, 18) || 0;
        world.emit('note', { pos: new THREE.Vector3(a.x, terrain.heightAt(a.x, a.z) + 1, a.z), freq: 440 });
        ctx.toast(n ? L(`토끼 ${n}마리가 놀라 달아나요.`, `${n} rabbit${n > 1 ? 's' : ''} ran off.`) : L('아우우— 주변에 토끼가 없어요.', 'Awooo. No rabbits nearby.'));
      }
      if (id === 'wave') {
        a.wave = 1.6;
        let n = 0;
        for (const q of people()?.list() || []) if (q !== a && Math.hypot(q.x - a.x, q.z - a.z) < 14) { n++; setTimeout(() => { q.wave = 1.6; q.look = Math.atan2(a.z - q.z, a.x - q.x); if (q.mode === 'walk') { q.mode = 'idle'; q.t = 3; } }, 300 + Math.random() * 600); }
        if (!n) ctx.toast(L('주변에 아무도 없어요.', 'Nobody is nearby.'));
      }
      if (id === 'use') {
        if (spot) { spot.use(a); a.wave = 0.8; sound.tone(700, { dur: 0.05, gain: 0.03 }); }
        else ctx.toast(L('가까이에 쓸 수 있는 것이 없어요. 건물, 불꽃 발사대, 공 비탈, 실로폰, 연못 가까이 가 보세요.', 'Nothing to use here. Walk up to a building, the fireworks, the ball ramp, the xylophone or the pond.'));
      }
      if (id === 'ball') {
        if (carry) {
          carry.held = false;
          carry.vel.set(fwd.x * 11, fwd.y * 11 + 3, fwd.z * 11);
          carry = null; a.carry = false;
          sound.noise({ dur: 0.18, gain: 0.05, freq: 900, type: 'bandpass' });
        } else {
          let best = null, bd = 2.2;
          for (const b of balls()) { const d = Math.hypot(b.pos.x - a.x, b.pos.z - a.z, (b.pos.y - terrain.heightAt(a.x, a.z) - 0.5) * 0.5); if (d < bd && !b.held) { bd = d; best = b; } }
          if (best) { carry = best; carry.held = true; a.carry = true; sound.tone(600, { dur: 0.06, gain: 0.05 }); }
          else ctx.toast(L('가까이에 공이 없어요. 공 비탈 쪽으로 가 보세요.', 'No ball nearby. Try the ball ramp.'));
        }
      }
    }

    addEventListener('keydown', e => {
      if (!cur || e.target.closest?.('input, textarea, [contenteditable]') || e.metaKey || e.ctrlKey) return;
      const k = e.key.toLowerCase();
      if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'shift', ' '].includes(k)) e.preventDefault();
      if (!e.repeat) for (const ac of K.actions) if (ac.key === k) act(ac.id);
      keys.add(k);
    });
    addEventListener('keyup', e => keys.delete(e.key.toLowerCase()));
    addEventListener('blur', () => keys.clear());

    // ---- 도구 ----
    ctx.tools.add({
      id: 'enter', name: L('들어가기', 'Become'), icon: 'enter', key: '5',
      hint: L('토끼, 여우, 사람을 누르면 그 눈으로 들어가요. 끌면 화면을 옮겨요. Esc로 나와요.', 'Click a rabbit, fox or person to see through their eyes. Drag to move the view. Esc to leave.'),
      blockDrag: true, orbitIdle: true,
      exclusive: () => !!cur,
      down(p, ev) { look = { x: ev.clientX, y: ev.clientY, sx: ev.clientX, sy: ev.clientY }; },
      move(p, ev) {
        if (!look) return;
        if (cur) {
          yaw += (ev.clientX - look.x) * 0.0055;
          pitch = Math.max(-1.25, Math.min(1.25, pitch - (ev.clientY - look.y) * 0.0045));
        }
        look.x = ev.clientX; look.y = ev.clientY;
      },
      up(p, ev) {
        const l = look; look = null;
        if (!l || cur || !ev) return;
        if (Math.hypot(ev.clientX - l.sx, ev.clientY - l.sy) > 8) return;
        const a = findAgent(p);
        if (a) enter(a);
        else ctx.toast(L('토끼, 여우, 사람을 눌러 주세요.', 'Click a rabbit, fox or person.'));
      },
      hover(p) { if (!cur) ctx.renderer.domElement.style.cursor = findAgent(p) ? 'pointer' : 'crosshair'; },
      onDeselect() { leave(true); }
    });

    return {
      activate() { ctx.tools.select('enter'); },
      update(dt, t) {
        if (!cur) return;
        const a = cur;
        if (a.dead) { leave(true, a.kind === 'rabbit' ? L('여우에게 잡혔어요.', 'A fox caught you.') : null); ctx.tools.select('look'); return; }
        spotT -= dt;
        if (spotT <= 0) {
          spotT = 0.2;
          const sp = nearSpot(a);
          if (sp !== spot) {
            spot = sp;
            if (useBtn) { useBtn.hidden = !sp; if (sp) useBtn.querySelector('span').textContent = sp.label; }
          }
        }
        const g = terrain.heightAt(a.x, a.z);
        const bob = a.onGround === false ? 0 : Math.abs(Math.sin(a.hop || 0)) * K.bob * Math.min(1, a.sp / 2);
        const s = a.kind === 'person' ? (a.h || 1) : (a.size || 1);
        eye.set(a.x, g + a.jy + K.eye * s + bob, a.z);
        fwd.set(Math.cos(yaw) * Math.cos(pitch), Math.sin(pitch), Math.sin(yaw) * Math.cos(pitch));
        camera.position.copy(eye);
        tgt.copy(eye).add(fwd);
        controls.target.copy(tgt);
        camera.lookAt(tgt);
        if (carry) {
          if (!balls().includes(carry)) { carry = null; a.carry = false; }
          else { carry.pos.copy(eye).addScaledVector(fwd, 0.75); carry.pos.y -= 0.42; carry.vel.set(0, 0, 0); }
        }
      }
    };
  }
};
