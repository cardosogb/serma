// Hero "de canto": o guindaste Sermavil de perfil entra pela borda direita do site, freia e fica
// ali, vivo (giroflex, gancho balançando). Sem céu nem pátio: fundo da página, luz de estúdio e
// a sombra no chão. Reaproveita as peças do modelo em crane.js.
//   ?debug=1  mostra no console o tempo por quadro
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { lathe, canvasTex } from './kit.js';
import {
  buildCarrier, buildOutriggers, buildSuper, buildBoom, buildHook, stretch, rod,
  AXLES, TYRE_R, TYRE_W, TRACK, OUTRIGGER_REACH, PIVOT,
  rubber, rimMat, chrome, paint, cable, beacon,
} from './crane.js';

const params = new URLSearchParams(location.search);
const ease = (t) => 1 - Math.pow(1 - t, 3);

// pneu com sulcos desenhados (sem eles a roda girando parece parada)
const treadTex = canvasTex(512, 64, (g, w, h) => {
  g.fillStyle = '#1b1c1f'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#0d0d0f';
  for (let x = 0; x < w; x += 16) { g.fillRect(x, 0, 7, h * 0.32); g.fillRect(x + 8, h * 0.68, 7, h * 0.32); }
}, { repeat: [1, 1] });
const tyreMat = new THREE.MeshStandardMaterial({ map: treadTex, roughness: 0.9 });

function wheel() {
  const g = new THREE.Group();
  const pts = [];
  for (let i = 0; i <= 16; i++) {
    const a = (i / 16) * Math.PI;
    pts.push([TYRE_R - 0.16 + Math.sin(a) * 0.16, -TYRE_W / 2 + (1 - Math.cos(a)) * TYRE_W / 2]);
  }
  const tyre = new THREE.Mesh(lathe([[TYRE_R - 0.2, -TYRE_W / 2], ...pts, [TYRE_R - 0.2, TYRE_W / 2]], 40), tyreMat);
  tyre.rotation.x = Math.PI / 2; tyre.castShadow = true; g.add(tyre);
  const rim = new THREE.Mesh(lathe([[0.001, 0.1], [0.12, 0.12], [0.16, 0.08], [0.33, 0.09], [0.36, 0.14], [0.38, 0.14], [0.38, -0.14], [0.001, -0.14]], 32), rimMat);
  rim.rotation.x = Math.PI / 2; g.add(rim);
  // porcas da roda: é o que deixa ver a roda girando
  const nutGeo = new THREE.CylinderGeometry(0.028, 0.028, 0.05, 6);
  nutGeo.rotateX(Math.PI / 2);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const n = new THREE.Mesh(nutGeo, chrome);
    n.position.set(Math.cos(a) * 0.2, Math.sin(a) * 0.2, 0.135); g.add(n);
  }
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.06, 20), chrome);
  cap.rotation.x = Math.PI / 2; cap.position.z = 0.14; g.add(cap);
  return g;
}

export function webglAvailable() {
  try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; }
}

/**
 * createCornerTruck(canvas, { reduced, onReady, safeLeft })
 * safeLeft(): px a partir da esquerda que a frente do caminhão não pode invadir (fim do texto).
 * @param {HTMLCanvasElement} canvas
 * @param {{ reduced?: boolean, onReady?: () => void, safeLeft?: () => number }} [opts]
 */
export function createCornerTruck(canvas, { reduced = false, onReady = () => {}, safeLeft = () => 0 } = {}) {
  const host = canvas.parentElement;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.55;

  // luz de estúdio nas cores da marca: chave quente (fim de tarde) e recorte turquesa por trás
  const key = new THREE.DirectionalLight('#ffc08a', 3.2);
  key.position.set(14, 12, -10); key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -14, right: 14, top: 10, bottom: -4, near: 1, far: 60 });
  key.shadow.bias = -0.0004; key.shadow.normalBias = 0.03;
  scene.add(key, key.target);
  const rim = new THREE.DirectionalLight('#41aab3', 2.4); rim.position.set(-8, 6, 12); scene.add(rim);
  scene.add(new THREE.HemisphereLight('#9aa6c8', '#1d1b3c', 0.6));

  // chão invisível que só recebe a sombra
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(80, 40), new THREE.ShadowMaterial({ color: 0x05040f, opacity: 0.55 }));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);

  // ---------------------------------------------------------------- o caminhão
  const truck = new THREE.Group(); scene.add(truck);
  const body = new THREE.Group(); truck.add(body);          // carroceria (balança na suspensão)
  body.add(buildCarrier());
  const outr = buildOutriggers(); body.add(outr.group);
  for (const L of outr.legs) {                              // patolas recolhidas
    L.beam.position.z = L.s * (1.35 - OUTRIGGER_REACH);
    L.pad.position.set(0, 0.78 - 1.17, L.jz); L.piston.visible = false;
  }
  const sup = buildSuper(); body.add(sup);
  const boom = buildBoom(); sup.add(boom.pivot);
  const luffBarrel = rod(0.21, paint, 16), luffRod = rod(0.13, chrome, 16);
  sup.add(luffBarrel, luffRod);
  const LIFT_A = new THREE.Vector3(0.2, 0.75, 0);
  const wheels = AXLES.flatMap((x) => [-1, 1].map((s) => {
    const w = wheel(); w.position.set(x, TYRE_R, s * TRACK); if (s < 0) w.rotation.y = Math.PI;
    truck.add(w); return w;
  }));
  scene.traverse((o) => { if (o.isMesh) { o.castShadow = true; } });
  ground.castShadow = false;

  // moitão e cabos em coordenadas do mundo
  const hook = buildHook(); scene.add(hook);
  const ropeA = rod(0.022, cable, 6), ropeB = rod(0.022, cable, 6); scene.add(ropeA, ropeB);

  // ---------------------------------------------------------------- câmera
  // de lado e um pouco à frente, lente longa: o caminhão fica de perfil, com a frente apontando
  // para o texto e a traseira cortada pela borda da tela
  const camera = new THREE.PerspectiveCamera(22, 1, 0.5, 300);
  // enquadramentos por formato de tela: posição da câmera e alvo (m)
  const SHOTS = {
    wide:   { fov: 22, cam: [18.5, 3.0, -34], tgt: [11.6, 4.4, 0] },    // caminhão no canto inferior direito
    square: { fov: 24, cam: [17, 3.2, -38],   tgt: [9.6, 3.8, 0] },
    tall:   { fov: 30, cam: [14, 2.4, -32],   tgt: [8.0, -2.6, 0] },   // celular: caminhão em cima, texto embaixo
  };
  const CAM = new THREE.Vector3(), TGT = new THREE.Vector3();
  let layout = 'wide';
  function resize() {
    const w = host.clientWidth, h = host.clientHeight;
    const a = w / h;
    layout = a > 1.15 ? 'wide' : a > 0.8 ? 'square' : 'tall';
    const shot = SHOTS[layout];
    CAM.set(...shot.cam); TGT.set(...shot.tgt);
    camera.aspect = a; camera.fov = shot.fov; camera.updateProjectionMatrix();
    // garante que a ponta da lança (com o gancho) pare depois do texto, em qualquer largura de tela
    if (layout !== 'tall') {
      camera.position.copy(CAM); camera.lookAt(TGT); camera.updateMatrixWorld();
      const tip = new THREE.Vector3(11.4, 2.2, 0).project(camera);
      const px = (tip.x + 1) / 2 * w, safe = safeLeft() + 28;
      if (px < safe) {
        const halfW = CAM.distanceTo(TGT) * Math.tan(THREE.MathUtils.degToRad(shot.fov / 2)) * a;
        const dx = ((safe - px) / w) * 2 * halfW;           // tela à direita = mundo -X: desloca câmera e alvo em +X
        CAM.x += dx; TGT.x += dx;
      }
    }
    renderer.setPixelRatio(dpr); renderer.setSize(w, h, false);
  }
  let dpr = Math.min(devicePixelRatio, 1.75);
  const ro = new ResizeObserver(resize); ro.observe(host);
  resize();

  // ---------------------------------------------------------------- estado
  const pointer = new THREE.Vector2(), look = new THREE.Vector2();
  if (!reduced) addEventListener('pointermove', (e) => { pointer.set(e.clientX / innerWidth * 2 - 1, e.clientY / innerHeight * 2 - 1); }, { passive: true });
  let scrollP = 0, scrollS = 0;
  const DRIVE = 15, INTRO = reduced ? 0 : 2.6;              // entra andando 15 m em 2,6 s
  let t0 = -1, prevX = -DRIVE, prevV = 0, pitch = 0, pitchV = 0, wheelAngle = 0;
  const headW = new THREE.Vector3(), hookPos = new THREE.Vector3(), hookPrev = new THREE.Vector3();
  const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3();
  let hookInit = false, visible = true, raf = 0, frames = 0, last = performance.now() / 1000;
  const perf = { sum: 0, n: 0 };

  function poseBoom(luff) {
    boom.pivot.rotation.z = luff;
    truck.updateMatrixWorld(true);
    const heel = sup.worldToLocal(boom.heel.getWorldPosition(tmp.set(0, 0, 0)));
    const dir = tmp2.subVectors(heel, LIFT_A); const len = dir.length(); dir.normalize();
    const end = LIFT_A.clone().addScaledVector(dir, Math.min(4.3, len - 0.4));
    stretch(luffBarrel, LIFT_A, end);
    stretch(luffRod, end.clone().addScaledVector(dir, -0.3), heel);
    boom.tip.getWorldPosition(headW);
  }

  function frame() {
    raf = requestAnimationFrame(frame);
    const now = performance.now() / 1000;
    const dt = Math.min(now - last, 0.05); last = now;
    if (!visible) return;
    if (t0 < 0) t0 = now;
    const t = now - t0;

    // entrada: anda da direita pra esquerda e freia
    const k = INTRO ? Math.min(t / INTRO, 1) : 1;
    const x = -DRIVE * (1 - ease(k));
    const v = (x - prevX) / Math.max(dt, 1e-3), acc = (v - prevV) / Math.max(dt, 1e-3);
    wheelAngle -= (x - prevX) / TYRE_R;
    prevX = x; prevV = v;
    truck.position.x = x;
    for (const w of wheels) w.rotation.z = w.rotation.y ? -wheelAngle : wheelAngle;   // o lado espelhado gira ao contrário no eixo local

    // suspensão: a frenagem joga o nariz pra baixo, uma mola amortecida devolve
    if (!reduced) {
      const target = THREE.MathUtils.clamp(-acc * 0.0022, -0.035, 0.035);
      pitchV += ((target - pitch) * 60 - pitchV * 9) * dt;
      pitch += pitchV * dt;
      body.rotation.z = pitch;
      body.position.y = Math.sin(now * 29) * 0.0025 * (k >= 1 ? 1 : 0.3);   // motor em marcha lenta
    }

    // rolagem: ao sair do hero a lança começa a subir, como quem vai trabalhar
    scrollS += (scrollP - scrollS) * (reduced ? 1 : 1 - Math.exp(-dt * 6));
    poseBoom(THREE.MathUtils.degToRad(-1 + 20 * scrollS));

    // gancho: pêndulo (cabo só puxa), reage à freada e ao movimento da lança
    const ropeLen = 1.25 + 1.4 * scrollS;
    if (!hookInit || reduced) { hookPos.copy(headW); hookPos.y -= ropeLen; hookPrev.copy(hookPos); hookInit = true; }
    const steps = Math.max(1, Math.round(dt / (1 / 120)));
    for (let i = 0; i < steps; i++) {
      const h = dt / steps;
      const vel = tmp.subVectors(hookPos, hookPrev).multiplyScalar(0.985);
      hookPrev.copy(hookPos); hookPos.add(vel); hookPos.y -= 9.81 * h * h;
      const d = tmp2.subVectors(hookPos, headW), l = d.length();
      if (l > ropeLen) hookPos.copy(headW).addScaledVector(d, ropeLen / l);
    }
    hook.position.copy(hookPos);
    const side = tmp.set(0, 0, 0.12);
    stretch(ropeA, tmp2.copy(headW).add(side), hookPos.clone().add(side).setY(hookPos.y + 0.3));
    stretch(ropeB, tmp2.copy(headW).sub(side), hookPos.clone().sub(side).setY(hookPos.y + 0.3));

    beacon.emissiveIntensity = reduced ? 2 : 0.5 + Math.max(0, Math.sin(now * 7.5)) * 6;

    // câmera acompanha o mouse de leve (profundidade sem distrair)
    look.lerp(pointer, reduced ? 0 : 1 - Math.exp(-dt * 3));
    camera.position.set(CAM.x - look.x * 1.2, CAM.y - look.y * 0.5 + scrollS * 0.8, CAM.z);
    camera.lookAt(TGT.x, TGT.y + scrollS * 1.2, TGT.z);

    renderer.render(scene, camera);
    if (++frames === 2) onReady();

    // aparelho lento: reduz a resolução
    if (dt < 0.05 && frames > 30) {
      perf.sum += dt; perf.n++;
      if (perf.n >= 45) {
        const avg = perf.sum / perf.n; perf.sum = 0; perf.n = 0;
        if (params.has('debug')) console.info('[canto]', (avg * 1000).toFixed(1), 'ms/quadro, dpr', dpr);
        if (avg > 1 / 40 && dpr > 0.8) { dpr = Math.max(0.75, dpr - 0.5); key.shadow.mapSize.set(1024, 1024); key.shadow.map?.dispose(); key.shadow.map = null; resize(); }
      }
    }
  }
  raf = requestAnimationFrame(frame);

  return {
    setScroll(p) { scrollP = THREE.MathUtils.clamp(p, 0, 1); },
    setVisible(v) { visible = v; if (v) last = performance.now() / 1000; },
    dispose() { cancelAnimationFrame(raf); ro.disconnect(); renderer.dispose(); pmrem.dispose(); },
    _debug: { scene, camera, truck },
  };
}
