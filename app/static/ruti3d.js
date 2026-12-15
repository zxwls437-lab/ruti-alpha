// RUTI 3D 무대 (three.js, MIT). 실제 3D로 그린 유리 물방울(RUTI 표식)과 화장품 용기들이 떠 있는 장면.
// 쓰는 법: <div data-3d="hero"></div> 를 두면 common.js가 이 파일을 불러와 mount 한다.
//   hero  : 물방울 + 용기 3개 + 떠다니는 성분 이름 + 분자 (로그인·소개)
//   drop  : 물방울 + 분자만 (작은 카드용)
// 손가락/마우스를 움직이면 무대가 따라 기울고, 끌면 물방울이 돈다. data-scroll 이 있으면 스크롤에 따라 장면이 바뀐다.
// 화면 밖이거나 탭이 숨으면 멈추고, '움직임 줄이기'면 한 장면만 그린다. WebGL이 없으면 .no3d 로 그림 대체.
import * as THREE from '/static/vendor/three-r170.min.js';
import {RoomEnvironment} from '/static/vendor/room-env-r170.js';
// 포인트 색 (CSS --accent 하나만 바꾸면 3D 빛도 같이 바뀜)
const ACCENT = (() => { try { const v = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim(); return v ? new THREE.Color(v).getHex() : 0x8ed6ff; } catch (e) { return 0x8ed6ff; } })();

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
    attenuationColor: new THREE.Color(ACCENT), attenuationDistance: 1.6,
  }, extra));
}
const gloss = (color, extra = {}) => new THREE.MeshPhysicalMaterial(Object.assign({color, roughness: 0.28, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.12, envMapIntensity: 1.1}, extra));

// 용기 3종 (제품 그림과 같은 파스텔 색)
function serumBottle() {
  const g = new THREE.Group();
  const prof = [[0.0001, -0.6], [0.36, -0.6], [0.4, -0.55], [0.4, 0.3], [0.3, 0.46], [0.16, 0.52], [0.16, 0.6], [0.0001, 0.6]].map(([x, y]) => new THREE.Vector2(x, y));
  const body = new THREE.Mesh(new THREE.LatheGeometry(prof, 64), glass({color: 0xf2f2f2, attenuationColor: new THREE.Color(0xd8d8d8), attenuationDistance: 1.4, iridescence: 0.3}));
  const liquid = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.33, 0.7, 48), gloss(0xdcdcdc, {transmission: 0.3, roughness: 0.2}));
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
  const jar = new THREE.Mesh(new THREE.CylinderGeometry(0.58, 0.54, 0.5, 64), gloss(0x1c1c1c));
  const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.22, 64), gloss(0xf4f1ea, {metalness: 0.25, roughness: 0.2}));
  lid.position.y = 0.36;
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.6, 0.012, 8, 96), gloss(0xffffff, {metalness: 1, roughness: 0.15}));
  ring.rotation.x = Math.PI / 2; ring.position.y = 0.25;
  g.add(jar, lid, ring);
  return g;
}
function tube() {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.34, 1.0, 12, 48), gloss(0xeeeeee));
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
  gr.addColorStop(0, 'rgba(142,214,255,.24)'); gr.addColorStop(0.5, 'rgba(142,214,255,.06)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = gr; ctx.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}


// 분석 화면: 성분표가 뒤에 붙은 병이 돌고, 빛나는 고리가 위아래로 훑는다 ('RUTI가 읽는 중')
function inciTexture() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 360;
  const x = c.getContext('2d');
  x.fillStyle = '#fafafa'; x.fillRect(0, 0, 256, 360);
  x.fillStyle = '#111'; x.font = '800 26px "Pretendard Variable", Pretendard, sans-serif'; x.fillText('INGREDIENTS', 24, 46);
  x.fillRect(24, 60, 208, 3);
  for (let i = 0; i < 12; i++) { x.fillStyle = i % 4 === 2 ? '#111' : '#9a9a9a'; x.fillRect(24, 84 + i * 22, i % 3 === 1 ? 140 : 208, 8); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function scanBottle() {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(lathe([[0.0001, -1.0], [0.62, -1.0], [0.68, -0.92], [0.68, 0.62], [0.46, 0.86], [0.26, 0.92], [0.0001, 0.92]], 96), gloss(0xf2f2f2, {roughness: 0.22})));
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.42, 64), gloss(0x161616, {roughness: 0.18})); cap.position.y = 1.12; g.add(cap);
  // 뒤쪽 성분표 (원통에 감긴 라벨)
  const back = new THREE.Mesh(new THREE.CylinderGeometry(0.685, 0.685, 1.15, 64, 1, true, Math.PI * 0.62, Math.PI * 0.76),
    new THREE.MeshStandardMaterial({map: inciTexture(), roughness: 0.6}));
  back.position.y = -0.1; g.add(back);
  // 앞쪽 로고 라벨
  const front = new THREE.Mesh(new THREE.CylinderGeometry(0.685, 0.685, 0.5, 64, 1, true, -Math.PI * 0.3, Math.PI * 0.6),
    new THREE.MeshStandardMaterial({color: 0x111111, roughness: 0.4}));
  front.position.y = 0.05; g.add(front);
  return g;
}
function scanBeam() {
  const g = new THREE.Group();
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.98, 0.018, 8, 128), new THREE.MeshBasicMaterial({color: 0xffffff, transparent: true, opacity: 0.6}));
  ring.rotation.x = Math.PI / 2; g.add(ring);
  const disk = new THREE.Mesh(new THREE.CircleGeometry(0.98, 96), new THREE.MeshBasicMaterial({color: 0xc9d4ff, transparent: true, opacity: 0.08, side: THREE.DoubleSide, depthWrite: false}));
  disk.rotation.x = -Math.PI / 2; g.add(disk);
  return g;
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
  camera.position.set(0, 0.2, preset === 'drop' ? 6 : preset === 'scan' ? 7 : 9);

  scene.add(new THREE.AmbientLight(0xffffff, 0.25));
  const key = new THREE.DirectionalLight(0xffffff, 1.6); key.position.set(3, 5, 4); scene.add(key);
  const pink = new THREE.PointLight(0xffffff, 30, 14); pink.position.set(-2.6, 1.6, 3); scene.add(pink);
  const blue = new THREE.PointLight(ACCENT, 60, 14); blue.position.set(2.6, -1.2, 2.6);
  const mint = new THREE.PointLight(ACCENT, 16, 10); mint.position.set(0, 3, -2); scene.add(mint); scene.add(blue);

  if (preset === 'scan') { pink.color.set(0xffffff); blue.color.set(0xdfe4ff); pink.intensity = 14; blue.intensity = 18; }
  const stage = new THREE.Group(); scene.add(stage);
  const drop = preset === 'scan' ? scanBottle() : new THREE.Mesh(dropGeometry(), glass()); stage.add(drop);
  const beam = preset === 'scan' ? scanBeam() : null; if (beam) stage.add(beam);
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.28, 32, 32), new THREE.MeshBasicMaterial({color: ACCENT, transparent: true, opacity: 0.3}));
  core.position.y = -0.3; if (preset !== 'scan') drop.add(core);

  const glow = new THREE.Mesh(new THREE.PlaneGeometry(5, 5), new THREE.MeshBasicMaterial({map: glowTexture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending}));
  glow.position.set(0, -0.2, -3); glow.scale.setScalar(1.6); stage.add(glow);

  // 분자 (작은 빛 알갱이)
  const N = preset === 'drop' || preset === 'scan' ? 18 : 34;
  const mol = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 12, 12), new THREE.MeshStandardMaterial({color: 0xffffff, emissive: ACCENT, emissiveIntensity: 0.9, roughness: 0.3, transparent: true, opacity: 0.8}), N);
  const seeds = Array.from({length: N}, (_, i) => ({r: 1.9 + Math.random() * (preset === 'hero' ? 2.6 : 1.1), a: Math.random() * Math.PI * 2, y: (Math.random() - 0.5) * 3.2, s: 0.012 + Math.random() * 0.026, v: 0.08 + Math.random() * 0.18}));
  stage.add(mol);

  const things = [];
  if (preset === 'hero') {
    const place = (obj, x, y, z, rx, rz, sc, ph) => { obj.position.set(x, y, z); obj.rotation.set(rx, 0, rz); obj.scale.setScalar(sc); stage.add(obj); things.push({obj, base: new THREE.Vector3(x, y, z), ph}); };
    place(serumBottle(), -2.25, -0.55, 0.4, 0.1, 0.18, 0.95, 0);
    place(creamJar(), 2.15, -1.05, 0.6, 0.35, -0.12, 0.9, 1.7);
    place(tube(), 2.0, 1.15, -0.6, 0.2, -0.55, 0.8, 3.1);
  }
  const words = [];
  if (preset === 'hero') {
    const ring = new THREE.Group(); stage.add(ring);
    WORDS.forEach((w, i) => { const s = wordSprite(w); const a = i / WORDS.length * Math.PI * 2; s.userData = {a, y: ((i % 4) - 1.5) * 0.55}; ring.add(s); words.push(s); });
    stage.userData.ring = ring;
  }

  // 크기
  const resize = () => {
    const w = el.clientWidth || 1, h = el.clientHeight || 1;
    renderer.setSize(w, h, false); camera.aspect = w / h;
    // 좁은 화면(휴대폰)에선 조금 뒤로 물러나 용기들이 잘리지 않게
    const base = preset === 'drop' ? 6 : preset === 'scan' ? 7 : 9;
    camera.position.z = base * Math.max(1, 0.95 / Math.min(camera.aspect, 1.15) * (preset === 'drop' || preset === 'scan' ? 0.75 : 0.95));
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
    if (beam) { const k = (Math.sin(t * 1.4) + 1) / 2; beam.position.y = -0.95 + k * 1.9; beam.children[0].material.opacity = 0.55 + Math.sin(t * 6) * 0.1; }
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

// ================= 3D 화장대 (홈) =================
// 오늘 쓸 제품들이 원형 진열대 위에 3D 용기로 놓이고, 좌우로 밀면 돈다. 가운데(앞) 제품이 '고른' 제품.
// items: [{kind, c, d, short, done}]  opts.onChange(i) 가운데가 바뀔 때, opts.onPick(i) 가운데 제품을 눌렀을 때
const col = h => new THREE.Color(h);
function labelMesh(text, d, w = 0.62, h = 0.3) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 124;
  const ctx = c.getContext('2d');
  ctx.fillStyle = 'rgba(255,255,255,.93)'; ctx.beginPath(); ctx.roundRect(4, 4, 248, 116, 18); ctx.fill();
  ctx.fillStyle = d; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  let fs = 46; ctx.font = `800 ${fs}px "Pretendard Variable", Pretendard, sans-serif`;
  while (ctx.measureText(text).width > 220 && fs > 22) { fs -= 2; ctx.font = `800 ${fs}px "Pretendard Variable", Pretendard, sans-serif`; }
  ctx.fillText(text, 128, 56); ctx.globalAlpha = .5; ctx.fillRect(108, 90, 40, 6);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({map: t, transparent: true, toneMapped: false}));
}
const lathe = (pts, seg = 64) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg);
function makeProduct(it) {
  const g = new THREE.Group(), c = col(it.c), d = col(it.d), dark = gloss(0x1a1a1a, {roughness: 0.2});
  const add = (geo, mat, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(0, y, z); g.add(m); return m; };
  let ly = 0, lz = 0.42, lw = 0.62;
  switch (it.kind) {
    case 'serum':
      add(lathe([[0.0001, -0.62], [0.36, -0.62], [0.4, -0.56], [0.4, 0.28], [0.3, 0.44], [0.16, 0.5], [0.16, 0.58], [0.0001, 0.58]]), glass({color: c, attenuationColor: d, attenuationDistance: 1.2, iridescence: 0.25}));
      add(new THREE.CylinderGeometry(0.33, 0.33, 0.62, 48), gloss(d, {roughness: 0.2}), -0.27);
      add(new THREE.CylinderGeometry(0.19, 0.19, 0.26, 48), dark, 0.7);
      add(new THREE.CapsuleGeometry(0.13, 0.16, 8, 24), gloss(0x262626, {roughness: 0.5}), 0.96);
      ly = -0.12; break;
    case 'toner': case 'mist':
      add(lathe([[0.0001, -0.75], [0.34, -0.75], [0.37, -0.7], [0.37, 0.48], [0.22, 0.62], [0.14, 0.66], [0.0001, 0.66]]), glass({color: c, attenuationColor: d, attenuationDistance: 1.6, iridescence: 0.2}));
      add(new THREE.CylinderGeometry(0.31, 0.31, 1.0, 48), gloss(c, {transmission: 0.5, roughness: 0.15}), -0.22);
      if (it.kind === 'mist') { add(new THREE.CylinderGeometry(0.15, 0.15, 0.2, 32), dark, 0.76); add(new THREE.BoxGeometry(0.12, 0.1, 0.16), dark, 0.9, 0.06); }
      else add(new THREE.CylinderGeometry(0.2, 0.2, 0.3, 48), gloss(d), 0.8);
      lz = 0.39; ly = -0.05; lw = 0.56; break;
    case 'lotion':
      add(lathe([[0.0001, -0.7], [0.4, -0.7], [0.44, -0.62], [0.44, 0.38], [0.3, 0.52], [0.0001, 0.52]]), gloss(c));
      add(new THREE.CylinderGeometry(0.13, 0.15, 0.22, 32), gloss(d), 0.62);
      add(new THREE.CylinderGeometry(0.06, 0.06, 0.22, 16), gloss(d), 0.82);
      { const n = add(new THREE.BoxGeometry(0.12, 0.08, 0.36), gloss(d), 0.94, 0.12); n.rotation.x = 0.1; }
      lz = 0.45; break;
    case 'cream':
      add(new THREE.CylinderGeometry(0.62, 0.58, 0.56, 64), gloss(c), -0.25);
      add(new THREE.CylinderGeometry(0.64, 0.64, 0.24, 64), gloss(d, {metalness: 0.15, roughness: 0.22}), 0.15);
      { const r = add(new THREE.TorusGeometry(0.64, 0.012, 8, 96), gloss(0xffffff, {metalness: 1, roughness: 0.15}), 0.03); r.rotation.x = Math.PI / 2; }
      ly = -0.25; lz = 0.6; lw = 0.66; break;
    case 'mask': {
      const m = add(new THREE.BoxGeometry(0.95, 1.3, 0.06), gloss(c, {roughness: 0.35}));
      add(new THREE.BoxGeometry(0.95, 0.12, 0.07), gloss(d), 0.6);
      lz = 0.04; ly = 0.05; lw = 0.7; m.rotation.z = 0; break; }
    case 'eye':
      { const b = add(new THREE.CapsuleGeometry(0.22, 0.75, 12, 40), gloss(c)); b.scale.z = 0.6; }
      add(new THREE.CylinderGeometry(0.15, 0.16, 0.26, 40), gloss(d), -0.62);
      lz = 0.15; lw = 0.4; break;
    default: { // sunscreen, cleanser: 세워 둔 튜브
      const b = add(new THREE.CapsuleGeometry(0.36, 0.95, 12, 48), gloss(c)); b.scale.z = 0.55;
      add(new THREE.CylinderGeometry(0.24, 0.26, 0.36, 48), gloss(d), -0.84);
      lz = 0.21; lw = 0.56; }
  }
  const lab = labelMesh(it.short || '', it.d, lw, lw * 0.48); lab.position.set(0, ly, lz); g.add(lab);
  return g;
}

export function shelf(el, items, opts = {}) {
  let renderer;
  try { renderer = new THREE.WebGLRenderer({antialias: true, alpha: true}); } catch (e) { el.classList.add('no3d'); return null; }
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, (navigator.hardwareConcurrency || 8) <= 4 ? 1.5 : 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.domElement.setAttribute('aria-hidden', 'true');
  el.prepend(renderer.domElement); el.classList.add('has3d');
  const scene = new THREE.Scene();
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
  scene.fog = new THREE.Fog(0x000000, 6, 11);
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 50);
  scene.add(new THREE.AmbientLight(0xffffff, 0.35));
  const key = new THREE.DirectionalLight(0xffffff, 1.8); key.position.set(2, 4, 5); scene.add(key);
  const pink = new THREE.PointLight(0xffffff, 22, 12); pink.position.set(-3, 1.5, 4); scene.add(pink);
  const blue = new THREE.PointLight(ACCENT, 30, 12); blue.position.set(3, -0.5, 4); scene.add(blue);

  const N = items.length, R = N < 2 ? 0 : Math.max(1.7, N * 0.52), step = Math.PI * 2 / Math.max(N, 1);
  const ring = new THREE.Group(); scene.add(ring);
  // 진열대 바닥: 빛나는 원판
  const floor = new THREE.Mesh(new THREE.CylinderGeometry(R + 1, R + 1, 0.06, 96), new THREE.MeshStandardMaterial({color: 0x0a0a0c, roughness: 0.6, metalness: 0, envMapIntensity: 0.15}));
  floor.position.y = -1.02; ring.add(floor);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(R + 1, 0.015, 8, 160), new THREE.MeshBasicMaterial({color: ACCENT}));
  rim.rotation.x = Math.PI / 2; rim.position.y = -0.99; ring.add(rim);
  const nodes = items.map((it, i) => {
    const holder = new THREE.Group(), a = i * step;
    holder.position.set(Math.sin(a) * R, 0, Math.cos(a) * R); holder.rotation.y = a;
    const p = makeProduct(it); holder.add(p);
    const done = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.025, 8, 64), new THREE.MeshBasicMaterial({color: ACCENT}));
    done.rotation.x = Math.PI / 2; done.position.y = -0.95; done.visible = !!it.done; holder.add(done);
    holder.userData = {i, p, done}; ring.add(holder);
    return holder;
  });

  const resize = () => {
    const w = el.clientWidth || 1, h = el.clientHeight || 1;
    renderer.setSize(w, h, false); camera.aspect = w / h;
    // 가운데 제품이 화면 높이의 절반쯤, 양옆 제품이 보이게 조금 위에서 내려다본다
    const dist = R + (camera.aspect > 1 ? 6.4 : 8.2 / Math.min(1, camera.aspect * 1.15));
    camera.position.set(0, 1.9, dist); camera.lookAt(0, -0.7, R * 0.35);
    scene.fog.near = dist - R + 0.5; scene.fog.far = dist + R + 3;
    camera.updateProjectionMatrix();
  };
  new ResizeObserver(resize).observe(el); resize();

  let idx = 0, rot = 0, target = 0, vel = 0, down = null, moved = 0, t = 0;
  const norm = i => ((i % N) + N) % N;
  const go = i => { if (!N) return; const k = Math.round(i); target = -k * step; const n = norm(k); if (n !== idx) { idx = n; opts.onChange && opts.onChange(idx); try { navigator.vibrate && navigator.vibrate(4); } catch (e) {} } };
  const cv = renderer.domElement;
  cv.style.touchAction = 'pan-y';
  cv.addEventListener('pointerdown', e => { down = {x: e.clientX, y: e.clientY, r: target}; moved = 0; vel = 0; });
  addEventListener('pointermove', e => {
    if (!down) return; const dx = e.clientX - down.x; moved = Math.max(moved, Math.abs(dx));
    if (moved > 6) { const nt = down.r + dx * 0.006; vel = nt - target; target = nt; }
  }, {passive: true});
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  addEventListener('pointerup', e => {
    if (!down) return; const was = down; down = null;
    if (moved > 6) { go(-(target + vel * 6) / step); return; }
    // 눌렀다 뗀 것: 맞은 제품으로 돌리거나, 가운데 제품이면 고르기
    const r = cv.getBoundingClientRect(); ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hit = ray.intersectObjects(nodes, true)[0];
    if (!hit) return;
    let o = hit.object; while (o && o.userData.i == null) o = o.parent;
    if (!o) return;
    if (o.userData.i === idx) opts.onPick && opts.onPick(idx);
    else { const cur = Math.round(-target / step); let diff = norm(o.userData.i - cur); if (diff > N / 2) diff -= N; go(cur + diff); }
  });

  let running = false, raf = 0, last = performance.now(), visible = true;
  const render = dt => {
    t += dt;
    rot += (target - rot) * (REDUCE ? 1 : 0.12);
    ring.rotation.y = rot;
    nodes.forEach((n, i) => {
      // 앞에 올수록 크고 위로 살짝, 가운데 제품은 천천히 돈다
      const a = i * step + rot, front = (Math.cos(a) + 1) / 2, isC = i === idx;
      const s = 0.72 + front * 0.38; n.scale.setScalar(s);
      n.userData.p.position.y = isC ? 0.12 + Math.sin(t * 1.6) * 0.04 : 0;
      n.userData.p.rotation.y += ((isC && !REDUCE ? Math.sin(t * 0.7) * 0.5 : 0) - n.userData.p.rotation.y) * 0.08;
    });
    renderer.render(scene, camera);
  };
  const loop = now => { render(Math.min(0.05, (now - last) / 1000)); last = now; raf = requestAnimationFrame(loop); };
  let start = () => { if (running || !visible || document.hidden) return; running = true; last = performance.now(); raf = requestAnimationFrame(loop); };
  const stop = () => { running = false; cancelAnimationFrame(raf); };
  new IntersectionObserver(es => { visible = es[0].isIntersecting; visible ? start() : stop(); }).observe(el);
  document.addEventListener('visibilitychange', () => document.hidden ? stop() : start());
  render(0); start();
  if (document.fonts) document.fonts.ready.then(() => nodes.forEach((n, i) => {
    const old = n.userData.p.children.at(-1), nl = labelMesh(items[i].short || '', items[i].d, old.geometry.parameters.width, old.geometry.parameters.height);
    nl.position.copy(old.position); n.userData.p.remove(old); n.userData.p.add(nl);
  }));
  return {
    go: i => { const cur = Math.round(-target / step); let diff = norm(i - cur); if (diff > N / 2) diff -= N; go(cur + diff); },
    next: () => go(Math.round(-target / step) + 1), prev: () => go(Math.round(-target / step) - 1),
    setDone: (i, v) => { nodes[i].userData.done.visible = !!v; },
    index: () => idx, stop,
    destroy: () => { stop(); start = () => {}; renderer.dispose(); renderer.forceContextLoss(); },
  };
}
