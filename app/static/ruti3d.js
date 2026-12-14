// RUTI 3D 무대 (three.js, MIT). 실제 3D로 그린 유리 물방울(RUTI 표식)과 화장품 용기들이 떠 있는 장면.
// 쓰는 법: <div data-3d="hero"></div> 를 두면 common.js가 이 파일을 불러와 mount 한다.
//   hero  : 물방울 + 용기 3개 + 떠다니는 성분 이름 + 분자 (로그인·소개)
//   drop  : 물방울 + 분자만 (작은 카드용)
// 손가락/마우스를 움직이면 무대가 따라 기울고, 끌면 물방울이 돈다. data-scroll 이 있으면 스크롤에 따라 장면이 바뀐다.
// 화면 밖이거나 탭이 숨으면 멈추고, '움직임 줄이기'면 한 장면만 그린다. WebGL이 없으면 .no3d 로 그림 대체.
import * as THREE from '/static/vendor/three-r170.min.js';
import {RoomEnvironment} from '/static/vendor/room-env-r170.js';

const REDUCE = matchMedia('(prefers-reduced-motion: reduce)').matches;
const WORDS = ['나이아신아마이드', '세라마이드', '판테놀', '히알루론산', '향료', '레티놀', '센텔라', '알란토인'];

// 물방울 옆모습: 아래는 반지름 1인 원, 위는 45° 꼭지 (로고와 같은 비율)
function dropGeometry(seg = 96) {
  const pts = [];
  for (let a = -90; a <= 45; a += 3) { const r = a * Math.PI / 180; pts.push(new THREE.Vector2(Math.max(0.0001, Math.cos(r)), Math.sin(r))); }
  for (let t = 1; t <= 10; t++) { const k = t / 10; pts.push(new THREE.Vector2(Math.max(0.0001, Math.SQRT1_2 * (1 - k)), Math.SQRT1_2 + Math.SQRT1_2 * k)); }
  const g = new THREE.LatheGeometry(pts, seg); g.computeVertexNormals(); g.translate(0, -0.2, 0);
  return g;
}

function glass(extra = {}) {
  return new THREE.MeshPhysicalMaterial(Object.assign({
    color: 0xffffff, metalness: 0.05, roughness: 0.05, transmission: 0.92, thickness: 1.2, ior: 1.5,
    iridescence: 1, iridescenceIOR: 1.6, iridescenceThicknessRange: [250, 900],
    clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 2.2, specularIntensity: 1,
    attenuationColor: new THREE.Color(0xc9d4ff), attenuationDistance: 1.6,
  }, extra));
}
const gloss = (color, extra = {}) => new THREE.MeshPhysicalMaterial(Object.assign({color, roughness: 0.28, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.12, envMapIntensity: 1.1}, extra));

// 용기 3종 (제품 그림과 같은 파스텔 색)
function serumBottle() {
  const g = new THREE.Group();
  const prof = [[0.0001, -0.6], [0.36, -0.6], [0.4, -0.55], [0.4, 0.3], [0.3, 0.46], [0.16, 0.52], [0.16, 0.6], [0.0001, 0.6]].map(([x, y]) => new THREE.Vector2(x, y));
  const body = new THREE.Mesh(new THREE.LatheGeometry(prof, 64), glass({color: 0xffd3c4, attenuationColor: new THREE.Color(0xffb49c), attenuationDistance: 1.4, iridescence: 0.3}));
  const liquid = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.33, 0.7, 48), gloss(0xffb49c, {transmission: 0.3, roughness: 0.2}));
  liquid.position.y = -0.22;
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.26, 48), gloss(0x161616, {roughness: 0.18}));
  cap.position.y = 0.72;
  const bulb = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.16, 8, 24), gloss(0x222222, {roughness: 0.5, clearcoat: 0.3}));
  bulb.position.y = 0.98;
  g.add(body, liquid, cap, bulb);
  return g;
}
function creamJar() {
  const g = new THREE.Group();
  const jar = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.54, 0.5, 64), gloss(0x9fe0c2));
  const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.22, 64), gloss(0xf4f1ea, {metalness: 0.25, roughness: 0.2}));
  lid.position.y = 0.36;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.6, 0.012, 8, 96), gloss(0xffffff, {metalness: 1, roughness: 0.15}));
  ring.rotation.x = Math.PI / 2; ring.position.y = 0.25;
  g.add(jar, lid, ring);
  return g;
}
function tube() {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.34, 1.0, 12, 48), gloss(0xc6b6f5));
  body.scale.set(1, 1, 0.55);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.34, 48), gloss(0x161616, {roughness: 0.2}));
  cap.position.y = -0.86;
  g.add(body, cap);
  return g;
}

function wordSprite(text) {
  const c = document.createElement('canvas'), ctx = c.getContext('2d'), px = 64;
  ctx.font = `600 ${px}px "Pretendard Variable", Pretendard, sans-serif`;
  const w = Math.ceil(ctx.measureText(text).width) + 40;
  c.width = w; c.height = px + 36;
  ctx.font = `600 ${px}px "Pretendard Variable", Pretendard, sans-serif`;
  ctx.fillStyle = 'rgba(255,255,255,.92)'; ctx.textBaseline = 'middle'; ctx.fillText(text, 20, c.height / 2 + 2);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({map: tex, transparent: true, depthWrite: false, opacity: 0.55}));
  const h = 0.2; s.scale.set(h * c.width / c.height, h, 1);
  return s;
}

function glowTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const ctx = c.getContext('2d'), gr = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
  gr.addColorStop(0, 'rgba(150,165,255,.22)'); gr.addColorStop(0.5, 'rgba(255,150,215,.07)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = gr; ctx.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function mount(el, opts = {}) {
  const preset = opts.preset || el.dataset['3d'] || 'hero';
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({antialias: true, alpha: true, powerPreference: 'high-performance'});
  } catch (e) { el.classList.add('no3d'); return null; }
  const lowEnd = (navigator.hardwareConcurrency || 8) <= 4;
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, lowEnd ? 1.5 : 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.domElement.setAttribute('aria-hidden', 'true');
  el.append(renderer.domElement); el.classList.add('has3d');

  const scene = new THREE.Scene();
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
  const camera = new THREE.PerspectiveCamera(preset === 'drop' ? 30 : 34, 1, 0.1, 100);
  camera.position.set(0, 0.2, preset === 'drop' ? 6 : 9);

  scene.add(new THREE.AmbientLight(0xffffff, 0.25));
  const key = new THREE.DirectionalLight(0xffffff, 1.6); key.position.set(3, 5, 4); scene.add(key);
  const pink = new THREE.PointLight(0xff6fcf, 45, 14); pink.position.set(-2.6, 1.6, 3); scene.add(pink);
  const blue = new THREE.PointLight(0x6f8bff, 50, 14); blue.position.set(2.6, -1.2, 2.6);
  const mint = new THREE.PointLight(0x7fffd4, 20, 10); mint.position.set(0, 3, -2); scene.add(mint); scene.add(blue);

  const stage = new THREE.Group(); scene.add(stage);
  const drop = new THREE.Mesh(dropGeometry(), glass()); stage.add(drop);
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.28, 32, 32), new THREE.MeshBasicMaterial({color: 0xffc6ea, transparent: true, opacity: 0.3}));
  core.position.y = -0.3; drop.add(core);

  const glow = new THREE.Mesh(new THREE.PlaneGeometry(5, 5), new THREE.MeshBasicMaterial({map: glowTexture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending}));
  glow.position.set(0, -0.2, -3); glow.scale.setScalar(1.6); stage.add(glow);

  // 분자 (작은 빛 알갱이)
  const N = preset === 'drop' ? 18 : 34;
  const mol = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 12, 12), new THREE.MeshStandardMaterial({color: 0xffffff, emissive: 0x8fa2ff, emissiveIntensity: 0.9, roughness: 0.3, transparent: true, opacity: 0.8}), N);
  const seeds = Array.from({length: N}, (_, i) => ({r: 1.9 + Math.random() * (preset === 'drop' ? 1.1 : 2.6), a: Math.random() * Math.PI * 2, y: (Math.random() - 0.5) * 3.2, s: 0.012 + Math.random() * 0.026, v: 0.08 + Math.random() * 0.18}));
  stage.add(mol);

  const things = [];
  if (preset !== 'drop') {
    const place = (obj, x, y, z, rx, rz, sc, ph) => { obj.position.set(x, y, z); obj.rotation.set(rx, 0, rz); obj.scale.setScalar(sc); stage.add(obj); things.push({obj, base: new THREE.Vector3(x, y, z), ph}); };
    place(serumBottle(), -2.25, -0.55, 0.4, 0.1, 0.18, 0.95, 0);
    place(creamJar(), 2.15, -1.05, 0.6, 0.35, -0.12, 0.9, 1.7);
    place(tube(), 2.0, 1.15, -0.6, 0.2, -0.55, 0.8, 3.1);
  }
  const words = [];
  if (preset !== 'drop') {
    const ring = new THREE.Group(); stage.add(ring);
    WORDS.forEach((w, i) => { const s = wordSprite(w); const a = i / WORDS.length * Math.PI * 2; s.userData = {a, y: ((i % 4) - 1.5) * 0.55}; ring.add(s); words.push(s); });
    stage.userData.ring = ring;
  }

  // 크기
  const resize = () => {
    const w = el.clientWidth || 1, h = el.clientHeight || 1;
    renderer.setSize(w, h, false); camera.aspect = w / h;
    // 좁은 화면(휴대폰)에선 조금 뒤로 물러나 용기들이 잘리지 않게
    const base = preset === 'drop' ? 6 : 9;
    camera.position.z = base * Math.max(1, 0.95 / Math.min(camera.aspect, 1.15) * (preset === 'drop' ? 0.75 : 0.95));
    camera.updateProjectionMatrix(); if (!running) render(0);
  };

  // 손가락/마우스
  let tx = 0, ty = 0, cx = 0, cy = 0, spin = 0, vel = 0, drag = null;
  const onMove = e => {
    const r = el.getBoundingClientRect();
    tx = ((e.clientX - r.left) / r.width - 0.5); ty = ((e.clientY - r.top) / r.height - 0.5);
    if (drag != null) { vel = (e.clientX - drag) * 0.006; spin += vel; drag = e.clientX; }
  };
  el.addEventListener('pointermove', onMove, {passive: true});
  el.addEventListener('pointerdown', e => { drag = e.clientX; }, {passive: true});
  addEventListener('pointerup', () => { drag = null; }, {passive: true});
  el.addEventListener('pointerleave', () => { tx = ty = 0; });

  // 스크롤 진행도 (0~1): 무대가 화면을 지나가는 정도
  const scrollEl = opts.scroll || (el.dataset.scroll != null ? (el.closest('[data-scroll-root]') || el) : null);
  let prog = 0;
  const readScroll = () => {
    if (!scrollEl) return;
    const r = scrollEl.getBoundingClientRect(), span = Math.max(1, r.height - innerHeight);
    prog = Math.min(1, Math.max(0, -r.top / span));
  };

  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v3 = new THREE.Vector3(), sc = new THREE.Vector3();
  let running = false, raf = 0, last = performance.now(), t = 0, visible = true, sp = 0;
  function render(dt) {
    t += dt;
    cx += (tx - cx) * 0.06; cy += (ty - cy) * 0.06;
    if (drag == null) { vel *= 0.95; spin += vel; }
    readScroll(); sp += (prog - sp) * 0.12;
    stage.rotation.y = cx * 0.5 + sp * Math.PI * 0.9;
    stage.rotation.x = cy * 0.25 + sp * 0.25;
    drop.rotation.y = t * 0.35 + spin;
    drop.position.y = Math.sin(t * 0.9) * 0.08 - sp * 0.3;
    core.material.opacity = 0.22 + Math.sin(t * 2) * 0.1;
    for (const th of things) {
      const k = 1 + sp * 0.55;
      th.obj.position.set(th.base.x * k, th.base.y * k + Math.sin(t * 0.8 + th.ph) * 0.12, th.base.z + sp * 1.2);
      th.obj.rotation.y = t * 0.25 + th.ph;
    }
    const ring = stage.userData.ring;
    if (ring) {
      ring.rotation.y = -t * 0.18;
      for (const s of words) { const a = s.userData.a; s.position.set(Math.cos(a) * 2.9, s.userData.y, Math.sin(a) * 2.9); }
    }
    seeds.forEach((s, i) => {
      const a = s.a + t * s.v; v3.set(Math.cos(a) * s.r, s.y + Math.sin(t * 0.6 + i) * 0.1, Math.sin(a) * s.r - 0.4);
      sc.setScalar(s.s); m4.compose(v3, q, sc); mol.setMatrixAt(i, m4);
    });
    mol.instanceMatrix.needsUpdate = true;
    camera.lookAt(0, 0, 0);
    renderer.render(scene, camera);
  }
  const loop = now => {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    render(dt); raf = requestAnimationFrame(loop);
  };
  const start = () => { if (running || REDUCE || !visible || document.hidden) return; running = true; last = performance.now(); raf = requestAnimationFrame(loop); };
  const stop = () => { running = false; cancelAnimationFrame(raf); };
  new IntersectionObserver(es => { visible = es[0].isIntersecting; visible ? start() : stop(); }).observe(el);
  document.addEventListener('visibilitychange', () => document.hidden ? stop() : start());
  new ResizeObserver(resize).observe(el);
  if (REDUCE) { t = 2; addEventListener('scroll', () => render(0), {passive: true}); }
  resize(); render(0); start();
  // 글꼴이 늦게 오면 성분 이름을 다시 그린다
  if (words.length && document.fonts) document.fonts.ready.then(() => words.forEach(s => { const n = wordSprite(WORDS[words.indexOf(s)]); s.material.map.dispose(); s.material.map = n.material.map; s.scale.copy(n.scale); }));
  return {stop, start};
}
