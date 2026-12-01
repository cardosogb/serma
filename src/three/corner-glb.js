// Hero com o guindaste realista (modelo "Mobile crane" de l.ft, CC-BY-4.0, ver glbcrane.js).
// Mesma coreografia aprovada pelo cliente: chega pela direita e freia, abre as patolas, ergue a
// lança; o gancho desce com física de pêndulo; ao rolar a página o gancho sobe.
//   ?debug=1  tempo por quadro no console
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { loadCrane } from './glbcrane.js';
import { WEAR, weather } from './xct80.js';
import { logoDecal } from './crane.js';
import { canvasTex } from './kit.js';

const params = new URLSearchParams(location.search);
const clamp01 = (x) => Math.min(Math.max(x, 0), 1);
const hyd = (a, b, t) => { const k = clamp01((t - a) / (b - a)); return k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; };
const easeOut = (k) => 1 - Math.pow(1 - k, 3);

// roteiro (s) e pose final
const T = { drive: 3.0, outA: 3.2, outB: 4.4, jackA: 4.2, jackB: 5.0, luffA: 5.0, luffB: 8.4 };
const LUFF = THREE.MathUtils.degToRad(40);   // lança na diagonal: o logo continua à vista e a cabeça fica sobre a cabine

// pontos do modelo (coordenadas do arquivo: frente em -Z, Y para cima)
const P_BOOM = new THREE.Vector3(0.12, 5.0, 10.7);     // pino da lança
const P_LUFF_BASE = new THREE.Vector3(0.2, 4.28, 4.75); // pé do cilindro de levantamento
const P_LUFF_TIP = new THREE.Vector3(0.2, 4.18, -3.7);  // onde o cilindro encaixa na lança
const P_HEAD = new THREE.Vector3(0.12, 6.35, -16.0);    // roldanas da cabeça
const OUTRIGGERS = [                                     // viga, macaco, lado (-1 = -X)
  ['Cylinder566_0', 'Cylinder567_0', -1], ['Cylinder564_0', 'Cylinder565_0', -1],
  ['Cylinder562_0', 'Cylinder563_0', 1], ['Cylinder560_0', 'Cylinder561_0', 1],
];

// ------------------------------------------------------------------ materiais Sermavil
const paint = weather(new THREE.MeshPhysicalMaterial({ color: '#e9e6df', roughness: 0.36, clearcoat: 0.4, clearcoatRoughness: 0.3 }));
const dark = weather(new THREE.MeshStandardMaterial({ color: '#2a2d33', roughness: 0.62, metalness: 0.35 }), { dust: 0.6 });
const steel = new THREE.MeshStandardMaterial({ color: '#9ea4ab', roughness: 0.28, metalness: 0.9 });
const interior = new THREE.MeshStandardMaterial({ color: '#1a1b20', roughness: 0.8 });
const hookMat = weather(new THREE.MeshStandardMaterial({ color: '#d9591f', roughness: 0.48, metalness: 0.2 }), { dirt: 0.4 });
const cable = new THREE.MeshStandardMaterial({ color: '#2b2b2e', roughness: 0.45, metalness: 0.85 });

// roda: o arquivo tem aro e pneu na mesma malha, com vértices compartilhados na fronteira. Cada
// triângulo vai para o grupo "aro" ou "pneu" pelo raio do seu centro, e cada grupo ganha um material.
const rubber = weather(new THREE.MeshStandardMaterial({ color: '#141518', roughness: 0.9, envMapIntensity: 0.4 }), { dust: 0.3, streak: 0, rough: 0.05 });
const rimMetal = weather(new THREE.MeshStandardMaterial({ color: '#b9bec4', roughness: 0.32, metalness: 0.85 }), { dust: 0.45, streak: 0 });
const splitDone = new WeakSet();
function splitWheel(geo) {
  geo.computeBoundingBox();
  const bb = geo.boundingBox, ctr = bb.getCenter(new THREE.Vector3()), size = bb.getSize(new THREE.Vector3());
  if (splitDone.has(geo)) return ctr;
  splitDone.add(geo);
  const axis = size.x <= size.y && size.x <= size.z ? 0 : size.z <= size.y ? 2 : 1;
  const R = Math.max(size.x, size.y, size.z) / 2;
  const pos = geo.attributes.position, idx = geo.index.array, a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  const rimTris = [], tyreTris = [];
  for (let i = 0; i < idx.length; i += 3) {
    a.fromBufferAttribute(pos, idx[i]); b.fromBufferAttribute(pos, idx[i + 1]); c.fromBufferAttribute(pos, idx[i + 2]);
    const m = a.add(b).add(c).multiplyScalar(1 / 3).sub(ctr);
    const r = (axis === 0 ? Math.hypot(m.y, m.z) : axis === 2 ? Math.hypot(m.x, m.y) : Math.hypot(m.x, m.z)) / R;
    (r < 0.54 ? rimTris : tyreTris).push(idx[i], idx[i + 1], idx[i + 2]);   // medido: aro até ~0,52 do raio
  }
  geo.setIndex(new THREE.BufferAttribute(new Uint32Array([...rimTris, ...tyreTris]), 1));
  geo.clearGroups(); geo.addGroup(0, rimTris.length, 0); geo.addGroup(rimTris.length, tyreTris.length, 1);
  return ctr;
}

const blobTex = canvasTex(128, 128, (g, w, h) => {
  const grd = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
  grd.addColorStop(0, 'rgba(0,0,0,0.85)'); grd.addColorStop(0.45, 'rgba(0,0,0,0.45)'); grd.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grd; g.fillRect(0, 0, w, h);
}, { srgb: false });
function blob(w, d, x, z, opacity) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false, opacity, color: 0x000000 }));
  m.rotation.x = -Math.PI / 2; m.position.set(x, 0.015, z); m.renderOrder = 1;
  return m;
}
function decal(tex, w, h) {
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.35, polygonOffset: true, polygonOffsetFactor: -4 }));
}
const _up = new THREE.Vector3(0, 1, 0), _d = new THREE.Vector3(), _q = new THREE.Quaternion();
function stretch(m, a, b) {
  _d.subVectors(b, a); const len = _d.length();
  m.position.copy(a).addScaledVector(_d, 0.5);
  m.quaternion.copy(_q.setFromUnitVectors(_up, _d.multiplyScalar(1 / (len || 1)))); m.scale.set(1, len, 1);
}

export function webglAvailable() {
  try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; }
}

/**
 * @param {HTMLCanvasElement} canvas
 * @param {{ reduced?: boolean, onReady?: () => void, safeLeft?: () => number }} [opts]
 */
export function createCornerTruck(canvas, { reduced = false, onReady = () => {}, safeLeft = () => 0 } = {}) {
  const host = canvas.parentElement;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.AgXToneMapping; renderer.toneMappingExposure = 1.15;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.6;
  new HDRLoader().load('/hdri/abandoned_tank_farm_01-1k.hdr', (hdr) => {
    hdr.mapping = THREE.EquirectangularReflectionMapping;
    scene.environment = pmrem.fromEquirectangular(hdr).texture; hdr.dispose();
    scene.environmentIntensity = 0.85; scene.environmentRotation.y = 2.2;
  });
  const key = new THREE.DirectionalLight('#ffd2a8', 3.6);
  key.position.set(-8, 30, -22); key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -24, right: 24, top: 22, bottom: -8, near: 1, far: 120 });
  key.shadow.bias = -0.0004; key.shadow.normalBias = 0.04; key.shadow.radius = 4; key.shadow.blurSamples = 16;
  scene.add(key, key.target);
  const rimL = new THREE.DirectionalLight('#5fc4cc', 2.4); rimL.position.set(-14, 10, 20); scene.add(rimL);
  const fill = new THREE.DirectionalLight('#ffb27a', 0.9); fill.position.set(30, 6, -14); scene.add(fill);
  scene.add(new THREE.HemisphereLight('#a7b2d6', '#1d1b3c', 0.32));
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(200, 80), new THREE.ShadowMaterial({ color: 0x05040f, opacity: 0.5 }));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);

  // hierarquia: truck (anda em X) > root (gira o modelo: frente -Z do arquivo vira +X) > peças
  const truck = new THREE.Group(); scene.add(truck);
  const root = new THREE.Group(); root.rotation.y = -Math.PI / 2; truck.add(root);
  const body = new THREE.Group(); root.add(body);                 // sobe quando as sapatas apoiam
  const boom = new THREE.Group(); boom.position.copy(P_BOOM); body.add(boom);
  const luff = new THREE.Group(); luff.position.copy(P_LUFF_BASE); body.add(luff);
  const hook = new THREE.Group(); scene.add(hook);
  const wheels = [], legs = [];
  let hookTop = new THREE.Vector3(), luffLen0 = P_LUFF_TIP.distanceTo(P_LUFF_BASE);
  const ropes = [0, 1, 2, 3].map(() => { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1, 6), cable); m.castShadow = true; scene.add(m); return m; });
  ropes.forEach((r) => (r.visible = false));
  let ready = false;

  loadCrane().then(({ groups }) => {
    // tudo é montado em coordenadas do arquivo (root ainda sem efeito até o 1º quadro)
    const put = (parent, mesh) => { parent.updateMatrixWorld(true); parent.attach(mesh); mesh.castShadow = true; mesh.receiveShadow = true; };
    root.rotation.y = 0; truck.updateMatrixWorld(true);
    const byName = {};
    for (const [g, list] of Object.entries(groups)) for (const m of list) byName[m.name] = m;
    // pintura: o arquivo usa um material só; aqui cada peça ganha o seu
    const CAB = new THREE.Box3(new THREE.Vector3(-2.7, 0.6, -14.5), new THREE.Vector3(3.1, 4.6, -10.8));
    const paintFor = (m) => {
      const b = new THREE.Box3().setFromObject(m), s = b.getSize(new THREE.Vector3());
      if (m.material?.name && m.material.name !== 'Cube.844_0') return interior;     // assentos e afins
      if (Math.max(s.x, s.y, s.z) < 0.35 && Math.min(s.x, s.y, s.z) < 0.08) return steel; // pinos, parafusos, alças
      const inCab = CAB.containsBox(b);
      if (!inCab && b.max.y < 2.62) return dark;                                       // tudo abaixo do deck
      if (inCab && b.max.y < 1.25) return dark;                                        // para-choque
      return paint;
    };
    for (const m of groups.wheel) {
      const ctr = splitWheel(m.geometry);
      m.material = [rimMetal, rubber];
      const pivot = new THREE.Group();
      const wc = ctr.clone().applyMatrix4(m.matrixWorld); pivot.position.copy(wc); root.add(pivot);
      put(pivot, m); wheels.push(pivot);
      root.add(blob(0.95, 1.7, wc.x, wc.z, 0.85));
    }
    for (const m of groups.boom) {
      const b = new THREE.Box3().setFromObject(m);
      const isLuff = b.min.y < 4.7 && b.max.y < 4.7 && b.min.z > -4.2 && b.max.z < 5.0;
      m.material = paintFor(m);
      put(isLuff ? luff : boom, m);
    }
    for (const m of groups.hook) { m.material = hookMat; }
    if (groups.hook.length) {
      const hb = new THREE.Box3(); groups.hook.forEach((m) => hb.expandByObject(m));
      hookTop.set((hb.min.x + hb.max.x) / 2, hb.max.y, (hb.min.z + hb.max.z) / 2);
      hook.position.copy(hookTop);
      for (const m of groups.hook) put(hook, m);
    }
    for (const m of groups.rope) m.visible = false;                                  // os cabos são refeitos ao vivo
    for (const m of groups.body) { m.material = paintFor(m); put(body, m); }
    for (const [beamN, jackN, side] of OUTRIGGERS) {
      const beam = byName[beamN], jack = byName[jackN];
      if (beam && jack) legs.push({ beam, jack, side, b0: beam.position.clone(), j0: jack.position.clone() });
    }
    // logotipo na lança (nos dois lados) e nas portas da cabine
    const big = logoDecal(1024, 220);
    for (const sd of [-1, 1]) {
      const d = decal(big, 9.5, 2.05); d.position.set(sd < 0 ? -1.105 - P_BOOM.x : 1.345 - P_BOOM.x, 5.55 - P_BOOM.y, -4.5 - P_BOOM.z);
      d.rotation.y = sd < 0 ? -Math.PI / 2 : Math.PI / 2; boom.add(d);
      const door = decal(logoDecal(512, 128), 1.25, 0.31); door.position.set(sd < 0 ? -2.62 : 2.99, 1.55, -12.6);
      door.rotation.y = sd < 0 ? -Math.PI / 2 : Math.PI / 2; body.add(door);
    }
    root.add(blob(6.5, 36, 0.2, 0, 0.55));
    root.rotation.y = -Math.PI / 2;
    hook.rotation.y = -Math.PI / 2;               // o gancho acompanha a orientação do caminhão
    ropes.forEach((r) => (r.visible = true));
    ready = true; fit();
    if (params.has('debug')) window.__hero = { scene, groups, wheels, legs };
  }).catch((e) => console.error('[guindaste] falhou ao carregar o modelo', e));

  // ---------------------------------------------------------------- câmera com enquadramento automático
  const camera = new THREE.PerspectiveCamera(26, 1, 0.5, 600);
  const VIEW_DIR = new THREE.Vector3(14, -0.4, -31).normalize();
  const FRONT = new THREE.Vector3(14.6, 0.3, -2.7), REAR = new THREE.Vector3(-16.4, 0.3, -2.7);
  const base = { pos: new THREE.Vector3(), tgt: new THREE.Vector3() };
  let dpr = Math.min(devicePixelRatio, 1.75);
  const v = new THREE.Vector3(), right = new THREE.Vector3(), up = new THREE.Vector3();
  const project = (p) => v.copy(p).project(camera);
  function fit() {
    const w = host.clientWidth, h = host.clientHeight, a = w / h;
    const layout = a > 1.15 ? 'wide' : a > 0.8 ? 'square' : 'tall';
    camera.aspect = a; camera.fov = layout === 'tall' ? 34 : 26; camera.updateProjectionMatrix();
    const safe = layout === 'tall' ? 0 : (safeLeft() + 36) / w;
    const goal = layout === 'wide' ? { fx: Math.max(0.42, safe), fy: 0.88, span: 0.95 }
      : layout === 'square' ? { fx: Math.max(0.3, safe), fy: 0.9, span: 1.1 }
      : { fx: 0.03, fy: 0.36, span: 1.6 };
    const center = new THREE.Vector3(0, 3, 0);
    let d = 60;
    for (let i = 0; i < 4; i++) {
      camera.position.copy(center).addScaledVector(VIEW_DIR, d); camera.lookAt(center); camera.updateMatrixWorld();
      d *= ((project(REAR).x - project(FRONT).x) / 2) / goal.span;
    }
    for (let i = 0; i < 3; i++) {
      camera.position.copy(center).addScaledVector(VIEW_DIR, d); camera.lookAt(center); camera.updateMatrixWorld();
      const p = project(FRONT), depth = camera.position.distanceTo(FRONT);
      const halfH = depth * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)), halfW = halfH * a;
      right.setFromMatrixColumn(camera.matrixWorld, 0); up.setFromMatrixColumn(camera.matrixWorld, 1);
      center.addScaledVector(right, -((goal.fx * 2 - 1) - p.x) * halfW).addScaledVector(up, -((1 - goal.fy * 2) - p.y) * halfH);
    }
    base.tgt.copy(center); base.pos.copy(center).addScaledVector(VIEW_DIR, d);
    renderer.setPixelRatio(dpr); renderer.setSize(w, h, false);
  }
  const ro = new ResizeObserver(fit); ro.observe(host); fit();

  // ---------------------------------------------------------------- animação
  const pointer = new THREE.Vector2(), look = new THREE.Vector2();
  if (!reduced) addEventListener('pointermove', (e) => pointer.set(e.clientX / innerWidth * 2 - 1, e.clientY / innerHeight * 2 - 1), { passive: true });
  let scrollP = 0, scrollS = 0, t0 = -1, prevX = 0, prevV = 0, pitch = 0, pitchV = 0, wheelAngle = 0;
  const DRIVE = 24, R_WHEEL = 1.27;
  const headW = new THREE.Vector3(), hookPos = new THREE.Vector3(), hookPrev = new THREE.Vector3(), tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3();
  const tipW = new THREE.Vector3(), q = new THREE.Quaternion(), axisX = new THREE.Vector3(1, 0, 0);
  let hookInit = false, visible = true, raf = 0, frames = 0, last = performance.now() / 1000;
  const perf = { sum: 0, n: 0 };

  function frame() {
    raf = requestAnimationFrame(frame);
    const now = performance.now() / 1000;
    const dt = Math.min(now - last, 0.05); last = now;
    if (!visible || !ready) return;
    if (t0 < 0) t0 = now;
    const t = reduced ? 99 : params.has('t') ? parseFloat(params.get('t')) : now - t0;   // ?t= congela a animação (prints)

    // chegada e freada
    const k = clamp01(t / T.drive), x = -DRIVE * (1 - easeOut(k));
    const vel = (x - prevX) / Math.max(dt, 1e-3), acc = (vel - prevV) / Math.max(dt, 1e-3);
    wheelAngle += (x - prevX) / R_WHEEL; prevX = x; prevV = vel;
    truck.position.x = x; WEAR.uOrigin.value.copy(truck.position);
    for (const w of wheels) w.rotation.x = -wheelAngle;
    if (!reduced) {
      const target = THREE.MathUtils.clamp(-acc * 0.0016, -0.025, 0.025);
      pitchV += ((target - pitch) * 50 - pitchV * 8) * dt; pitch += pitchV * dt;
      body.rotation.x = -pitch;                      // no referencial do arquivo, a frente é -Z
    }
    // patolas: vigas saem para o lado, macacos descem, chassi sobe um pouco
    const out = hyd(T.outA, T.outB, t), jack = hyd(T.jackA, T.jackB, t);
    for (const L of legs) {
      L.beam.position.x = L.b0.x + L.side * 2.4 * out; L.jack.position.x = L.j0.x + L.side * 2.4 * out;
      L.jack.position.y = L.j0.y - 0.82 * jack;
    }
    body.position.y = 0.1 * jack;
    // lança: gira no pino; rolar a página baixa um pouco
    scrollS += (scrollP - scrollS) * (reduced ? 1 : 1 - Math.exp(-dt * 5));
    boom.rotation.x = LUFF * hyd(T.luffA, T.luffB, t) - THREE.MathUtils.degToRad(5) * scrollS;
    // cilindro: gira no próprio pé apontando pro encaixe na lança e estica
    tipW.copy(P_LUFF_TIP).sub(P_BOOM).applyQuaternion(q.setFromAxisAngle(axisX, boom.rotation.x)).add(P_BOOM);
    const dy = tipW.y - P_LUFF_BASE.y, dz = tipW.z - P_LUFF_BASE.z;
    const dy0 = P_LUFF_TIP.y - P_LUFF_BASE.y, dz0 = P_LUFF_TIP.z - P_LUFF_BASE.z;
    luff.rotation.x = Math.atan2(dy, -dz) - Math.atan2(dy0, -dz0);
    luff.scale.set(1, 1, Math.hypot(dy, dz) / luffLen0);

    // gancho com física: segue a cabeça, cabo só puxa, sobe ao rolar
    truck.updateMatrixWorld(true);
    headW.copy(P_HEAD).sub(P_BOOM).applyQuaternion(q.setFromAxisAngle(axisX, boom.rotation.x)).add(P_BOOM);
    headW.applyMatrix4(body.matrixWorld);
    const work = hyd(T.luffA + 0.8, T.luffB + 0.8, t);
    const restY = hookTop.y + 0.1;
    const hookY = THREE.MathUtils.lerp(Math.min(restY, headW.y - 1.2), 9 + 9 * scrollS, work);
    const ropeLen = Math.max(1.2, headW.y - hookY);
    if (!hookInit || reduced) { hookPos.copy(headW); hookPos.y -= ropeLen; hookPrev.copy(hookPos); hookInit = true; }
    const steps = Math.max(1, Math.round(dt * 120));
    for (let i = 0; i < steps; i++) {
      const hh = dt / steps;
      const vv = tmp.subVectors(hookPos, hookPrev).multiplyScalar(0.986);
      if (vv.length() > 8 * hh) vv.setLength(8 * hh);
      hookPrev.copy(hookPos); hookPos.add(vv); hookPos.y -= 9.81 * hh * hh;
      const d = tmp2.subVectors(hookPos, headW), l = d.length();
      if (l > ropeLen) hookPos.copy(headW).addScaledVector(d, ropeLen / l);
      if (hookPos.y > headW.y - 1.0) hookPos.y = headW.y - 1.0;
    }
    hook.position.copy(hookPos);
    ropes.forEach((r, i) => {
      const off = (i - 1.5) * 0.12;
      tmp.set(0, 0, off);
      stretch(r, tmp2.copy(headW).add(tmp), hookPos.clone().add(tmp).setY(hookPos.y - 0.05));
    });

    look.lerp(pointer, reduced ? 0 : 1 - Math.exp(-dt * 3));
    right.setFromMatrixColumn(camera.matrixWorld, 0);
    camera.position.copy(base.pos).addScaledVector(right, -look.x * 1.2);
    camera.position.y += -look.y * 0.5;
    camera.lookAt(base.tgt);

    renderer.render(scene, camera);
    if (++frames === 2) onReady();
    if (dt < 0.05 && frames > 30) {
      perf.sum += dt; perf.n++;
      if (perf.n >= 45) {
        const avg = perf.sum / perf.n; perf.sum = 0; perf.n = 0;
        if (params.has('debug')) console.info('[guindaste]', (avg * 1000).toFixed(1), 'ms/quadro, dpr', dpr);
        if (avg > 1 / 40 && dpr > 0.8) { dpr = Math.max(0.75, dpr - 0.5); key.shadow.mapSize.set(1024, 1024); key.shadow.map?.dispose(); key.shadow.map = null; fit(); }
      }
    }
  }
  raf = requestAnimationFrame(frame);

  return {
    setScroll(p) { scrollP = clamp01(p); },
    setVisible(vis) { visible = vis; if (vis) last = performance.now() / 1000; },
    dispose() { cancelAnimationFrame(raf); ro.disconnect(); renderer.dispose(); pmrem.dispose(); },
  };
}
