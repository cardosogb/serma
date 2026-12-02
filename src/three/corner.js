// Hero: o XCT80 da Sermavil chega pela direita, apoia as patolas e ergue a lança, que sai pelo
// topo da tela com o cabo e o gancho descendo. Ao rolar a página, o gancho sobe (içamento).
// Fundo transparente (a página é o fundo), luz de estúdio nas cores da marca e sombra no chão.
//   ?debug=1  tempo por quadro no console
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { buildXCT80, DIM, MAT, WEAR, rod, stretch } from './xct80.js';

const params = new URLSearchParams(location.search);
const clamp01 = (x) => Math.min(Math.max(x, 0), 1);
// rampa hidráulica: começa e termina devagar, sem quique
const hyd = (a, b, t) => { const k = clamp01((t - a) / (b - a)); return k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; };
const easeOut = (k) => 1 - Math.pow(1 - k, 3);

// roteiro da chegada (segundos)
const T = { drive: 2.6, outA: 2.8, outB: 3.7, jackA: 3.5, jackB: 4.2, luffA: 4.2, luffB: 7.0, extA: 5.0, extB: 7.6 };
const POSE = { luff: THREE.MathUtils.degToRad(68), ext: 0.34 };

export function webglAvailable() {
  try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; }
}

/**
 * createCornerTruck(canvas, { reduced, onReady, safeLeft })
 * safeLeft(): px a partir da esquerda que o caminhão não pode invadir (fim do texto).
 * @param {HTMLCanvasElement} canvas
 * @param {{ reduced?: boolean, onReady?: () => void, safeLeft?: () => number }} [opts]
 */
export function createCornerTruck(canvas, { reduced = false, onReady = () => {}, safeLeft = () => 0 } = {}) {
  const host = canvas.parentElement;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setClearColor(0x000000, 0);
  // AgX: resposta de câmera mais natural que ACES (menos saturação "de desenho" nos brancos e no laranja)
  renderer.toneMapping = THREE.AgXToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  // reflexos: começa com o estúdio sintético (instantâneo) e troca pelo HDRI real de um pátio
  // industrial ao fim da tarde (Poly Haven, CC0) assim que ele carrega
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.6;
  new HDRLoader().load('/hdri/abandoned_tank_farm_01-512.hdr', (hdr) => {
    hdr.mapping = THREE.EquirectangularReflectionMapping;
    const env = pmrem.fromEquirectangular(hdr).texture; hdr.dispose();
    scene.environment = env; scene.environmentIntensity = 0.85;
    scene.environmentRotation.y = 2.2;               // o lado claro do céu na frente da cabine
  });

  // chave quente de fim de tarde vindo da frente, recorte turquesa por trás, preenchimento frio
  const key = new THREE.DirectionalLight('#ffd2a8', 3.6);
  key.position.set(-4, 22, -16); key.castShadow = true;    // de cima e um pouco de trás: dá volume, a frente fica em meia-luz
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -16, right: 16, top: 14, bottom: -6, near: 1, far: 80 });
  key.shadow.bias = -0.0004; key.shadow.normalBias = 0.03; key.shadow.radius = 4; key.shadow.blurSamples = 16;
  scene.add(key, key.target);
  const rimL = new THREE.DirectionalLight('#5fc4cc', 2.6); rimL.position.set(-10, 8, 14); scene.add(rimL);
  scene.add(new THREE.HemisphereLight('#a7b2d6', '#1d1b3c', 0.32));
  const fill = new THREE.DirectionalLight('#ffb27a', 0.9); fill.position.set(20, 4, -10); scene.add(fill);   // rebatido quente na frente

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(120, 60), new THREE.ShadowMaterial({ color: 0x05040f, opacity: 0.5 }));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);

  const crane = buildXCT80();
  const truck = crane.root; scene.add(truck);
  scene.add(crane.hook);
  const ropes = [rod(0.024, MAT.cable, 6), rod(0.024, MAT.cable, 6)]; scene.add(...ropes);

  // ---------------------------------------------------------------- câmera com enquadramento automático
  // direção fixa (3/4 de frente, pelo lado esquerdo do caminhão); a distância e o deslocamento são
  // calculados pra o caminhão ocupar a fração pedida da tela e parar depois do texto
  const camera = new THREE.PerspectiveCamera(26, 1, 0.5, 400);
  const VIEW_DIR = new THREE.Vector3(14, -0.4, -31).normalize();       // câmera à frente e do lado -z, um pouco abaixo: a lança se impõe
  const FRONT = new THREE.Vector3(DIM.front + 0.45, 0.25, -1.2);     // canto do para-choque (lado da câmera)
  const REAR = new THREE.Vector3(DIM.rear, 0.25, -1.25);
  const base = { pos: new THREE.Vector3(), tgt: new THREE.Vector3() };
  let layout = 'wide', dpr = Math.min(devicePixelRatio, 1.75);
  const v = new THREE.Vector3(), right = new THREE.Vector3(), up = new THREE.Vector3();

  function project(p) { v.copy(p).project(camera); return v; }
  function fit() {
    const w = host.clientWidth, h = host.clientHeight, a = w / h;
    layout = a > 1.15 ? 'wide' : a > 0.8 ? 'square' : 'tall';
    camera.aspect = a; camera.fov = layout === 'tall' ? 34 : 26; camera.updateProjectionMatrix();
    // alvo na tela: x da frente, y do chão (0..1 a partir do topo-esquerda), largura do caminhão
    const safe = layout === 'tall' ? 0 : (safeLeft() + 36) / w;
    const goal = layout === 'wide' ? { fx: Math.max(0.42, safe), fy: 0.88, span: 0.66 }
      : layout === 'square' ? { fx: Math.max(0.3, safe), fy: 0.9, span: 0.8 }
      : { fx: 0.04, fy: 0.36, span: 1.2 };
    const center = new THREE.Vector3(2.2, 2.0, 0);
    let d = 40;
    for (let i = 0; i < 4; i++) {                       // distância: largura projetada do caminhão
      camera.position.copy(center).addScaledVector(VIEW_DIR, d); camera.lookAt(center); camera.updateMatrixWorld();
      const x1 = project(FRONT).x, x2 = project(REAR).x;
      const span = (x2 - x1) / 2;
      d *= span / goal.span;
    }
    for (let i = 0; i < 3; i++) {                       // deslocamento: frente e chão no lugar pedido
      camera.position.copy(center).addScaledVector(VIEW_DIR, d); camera.lookAt(center); camera.updateMatrixWorld();
      const p = project(FRONT);
      const depth = camera.position.distanceTo(FRONT);
      const halfH = depth * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)), halfW = halfH * a;
      const dx = ((goal.fx * 2 - 1) - p.x) * halfW, dy = ((1 - goal.fy * 2) - p.y) * halfH;
      right.setFromMatrixColumn(camera.matrixWorld, 0); up.setFromMatrixColumn(camera.matrixWorld, 1);
      center.addScaledVector(right, -dx).addScaledVector(up, -dy);
    }
    base.tgt.copy(center); base.pos.copy(center).addScaledVector(VIEW_DIR, d);
    renderer.setPixelRatio(dpr); renderer.setSize(w, h, false);
  }
  const ro = new ResizeObserver(fit); ro.observe(host);

  // ---------------------------------------------------------------- estado
  const pointer = new THREE.Vector2(), look = new THREE.Vector2();
  if (!reduced) addEventListener('pointermove', (e) => pointer.set(e.clientX / innerWidth * 2 - 1, e.clientY / innerHeight * 2 - 1), { passive: true });
  let scrollP = 0, scrollS = 0, t0 = -1, prevX = 0, prevV = 0, pitch = 0, pitchV = 0, wheelAngle = 0;
  const DRIVE = 16;
  const headW = new THREE.Vector3(), hookPos = new THREE.Vector3(), hookPrev = new THREE.Vector3(), tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3();
  let hookInit = false, visible = true, raf = 0, frames = 0, last = performance.now() / 1000;
  const perf = { sum: 0, n: 0 };
  fit();

  function frame() {
    raf = requestAnimationFrame(frame);
    const now = performance.now() / 1000;
    const dt = Math.min(now - last, 0.05); last = now;
    if (!visible) return;
    if (t0 < 0) t0 = now;
    const t = reduced ? 99 : now - t0;

    // 1) chegada andando e freando
    const k = clamp01(t / T.drive);
    const x = -DRIVE * (1 - easeOut(k));
    const vel = (x - prevX) / Math.max(dt, 1e-3), acc = (vel - prevV) / Math.max(dt, 1e-3);
    wheelAngle -= (x - prevX) / DIM.tyreR; prevX = x; prevV = vel;
    truck.position.x = x;
    WEAR.uOrigin.value.copy(truck.position);
    for (const w of crane.wheels) w.rotation.z = w.rotation.y ? -wheelAngle : wheelAngle;
    if (!reduced) {                                    // suspensão: freada mergulha o nariz, mola devolve
      const target = THREE.MathUtils.clamp(-acc * 0.002, -0.03, 0.03);
      pitchV += ((target - pitch) * 60 - pitchV * 9) * dt; pitch += pitchV * dt;
      crane.body.rotation.z = pitch;
    }

    // 2) patolas, 3) lança sobe e estende; rolagem: lança baixa um pouco e o gancho sobe
    scrollS += (scrollP - scrollS) * (reduced ? 1 : 1 - Math.exp(-dt * 5));
    const luff = -0.017 + (POSE.luff + 0.017) * hyd(T.luffA, T.luffB, t) - THREE.MathUtils.degToRad(6) * scrollS;
    crane.setPose({ out: hyd(T.outA, T.outB, t), jack: hyd(T.jackA, T.jackB, t), luff, ext: POSE.ext * hyd(T.extA, T.extB, t), slew: 0 });
    crane.headWorld(headW);

    // gancho: na viagem fica junto à cabeça; com a lança no alto desce até ~6 m do chão; ao rolar, sobe
    const work = hyd(T.luffA + 0.6, T.extB + 0.6, t);
    const hookY = THREE.MathUtils.lerp(headW.y - 1.1, 6.2 + 7 * scrollS, work);
    const ropeLen = Math.max(1.1, headW.y - hookY);
    if (!hookInit || reduced) { hookPos.copy(headW); hookPos.y -= ropeLen; hookPrev.copy(hookPos); hookInit = true; }
    const steps = Math.max(1, Math.round(dt * 120));
    for (let i = 0; i < steps; i++) {
      const h = dt / steps;
      const vv = tmp.subVectors(hookPos, hookPrev).multiplyScalar(0.986);
      const vmax = 7 * h; if (vv.length() > vmax) vv.setLength(vmax);
      hookPrev.copy(hookPos); hookPos.add(vv); hookPos.y -= 9.81 * h * h;
      const d = tmp2.subVectors(hookPos, headW), l = d.length();
      if (l > ropeLen) hookPos.copy(headW).addScaledVector(d, ropeLen / l);   // cabo só puxa
      if (hookPos.y > headW.y - 1.0) hookPos.y = headW.y - 1.0;
    }
    crane.hook.position.copy(hookPos);
    for (const [i, s] of [[0, 1], [1, -1]]) {
      tmp.set(0, 0, 0.13 * s);
      stretch(ropes[i], tmp2.copy(headW).add(tmp), hookPos.clone().add(tmp).setY(hookPos.y + 0.28));
    }

    MAT.amber.emissiveIntensity = reduced ? 2 : 0.5 + Math.max(0, Math.sin(now * 7.5)) * 5.5;

    // câmera: enquadramento + leve acompanhamento do mouse
    look.lerp(pointer, reduced ? 0 : 1 - Math.exp(-dt * 3));
    right.setFromMatrixColumn(camera.matrixWorld, 0);
    camera.position.copy(base.pos).addScaledVector(right, -look.x * 0.9);
    camera.position.y += -look.y * 0.4;
    camera.lookAt(base.tgt);

    renderer.render(scene, camera);
    if (++frames === 2) onReady();

    if (dt < 0.05 && frames > 30) {                    // aparelho lento: reduz a resolução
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
    _debug: { scene, camera, crane },
  };
}
