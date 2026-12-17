// =====================================================================
//  새 요소 틀
//  1) 이 파일을 복사해서 toys/내이름.js 로 저장해요. (예: toys/spinner.js)
//  2) content.js 의 toys 목록에 'spinner' 한 줄을 더해요.
//  끝! site 에 적은 자리에 땅이 평평하게 골라지고 요소가 나타나요.
// =====================================================================
import { L } from '../js/i18n.js'; // L('한국어', 'English')

export default {
  id: 'template',             // 파일 이름과 같게
  name: L('빙글 기둥', 'Spinner'), // 세계 위 이름표 (label: false 면 이름표 없음)
  hint: L('기둥을 누르거나 공을 맞혀 보세요.', 'Click the post or hit it with a ball.'),
  // 자리: x, z 는 섬 위 좌표(m, 섬 반지름 34). r 은 평평하게 고를 반지름.
  //  선택: face(회전, 라디안), group(같은 이름끼리 땅 높이를 맞춤), grass:false(풀 없음),
  //        ground:'soil'(흙빛 땅), walkable:true(동물이 지나다님), carve(가운데를 파냄), blend(가장자리 너비)
  site: { x: 18, z: 14, r: 1.6, grass: false },
  labelY: 2.6,

  // ctx 에 들어 있는 것들
  //  THREE, scene, camera, renderer, controls, lite(가볍게 모드), calm(움직임 줄이기), store(get/set 저장)
  //  root            이 요소의 자리 (여기에 add). site 가 없으면 원점
  //  terrain         heightAt(x,z), normalAt, isWalkable, paint(x0,z0,x1,z1,색,반지름)
  //  physics         addBody(mesh,{r,vel}), addBox({center,half,quat,onHit}), addCylinder({x,z,r,y0,y1,onHit}), addWater
  //  world           on(사건, 함수), emit(사건, 값), provide(이름, 기능), get(이름), isNight(), time()
  //                  주요 사건: 'impact' 부딪힘, 'splash' 물에 빠짐, 'note' 실로폰 음, 'paint' 붓질, 'boom' 불꽃, 'time' 시간
  //                  주요 기능: get('pond') 연못, get('balls') 공, get('xylophone') 실로폰, get('brush') 붓
  //  tools.add({ id, name, icon, hint, click(p), down(p), move(p), up(p), hover(p), panel })  새 도구
  //  clickable(물체, { click, hint, always })  누를 수 있게. p.point 가 누른 자리
  //  sound.tone(주파수, { dur, gain, partials, pan }), sound.noise({ dur, gain, freq, type })
  //  toast(글), flyTo(Vector3, 거리), addSolid(물체: 붓과 공이 닿는 면으로 추가)
  create(ctx) {
    const { THREE, root, physics, sound, world } = ctx;
    const mat = new THREE.MeshStandardMaterial({ color: 0xd9483b, roughness: 0.35, metalness: 0.2 });
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 1.8, 32), mat);
    pillar.position.y = 0.9;
    pillar.castShadow = pillar.receiveShadow = true;
    root.add(pillar);

    let spin = 0;
    const ring = () => { spin = 10; sound.tone(330, { dur: 0.6, gain: 0.1 }); };
    ctx.clickable(pillar, { click: ring, hint: this.hint });
    // 공이 맞으면 같은 일이 일어나요
    physics.addCylinder({ x: root.position.x, z: root.position.z, r: 0.35, y0: root.position.y, y1: root.position.y + 1.8, onHit: ring });
    // 불꽃이 터지면 따라 돌아요
    world.on('boom', () => { spin = 6; });

    return {
      update(dt) {             // 매 프레임 (dt: 지난 프레임부터 초)
        spin *= 1 - dt * 1.5;
        pillar.rotation.y += spin * dt;
      },
      activate: ring           // 이름표를 눌렀을 때
    };
  }
};
