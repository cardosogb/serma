// Motor do hero 3D: renderizador, pós-processamento, níveis de qualidade, câmera dirigida pelo
// scroll e laço de quadros. Adaptado do starter da skill threejs-scene (main.js).
//   ?quality=high|balanced|fast  força um nível   ?p=0..1  congela o progresso (pra screenshots)
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { createEnvironment, U } from './env.js';
import { buildCrane, poseAt } from './crane.js';

const params = new URLSearchParams(location.search);

// Câmera: pontos-chave ao longo do progresso. Cada um tem posição e alvo; entre eles a câmera
// segue uma curva suave (Catmull-Rom), como um drone fazendo uma tomada contínua.
const SHOTS = [
  { p: 0.0,  pos: [21, 2.6, 15.5], tgt: [1.6, 3.4, 0] },     // de frente, baixo, sol na lataria
  { p: 0.18, pos: [12.5, 1.5, 12], tgt: [2.4, 1.6, 0] },     // rente ao chão: patolas apoiando
  { p: 0.4,  pos: [26, 7, 30],     tgt: [2, 12, -2] },       // recua enquanto a lança sobe
  { p: 0.6,  pos: [38, 9, 8],      tgt: [2, 11, -8] },       // lado: giro até o contêiner
  { p: 0.8,  pos: [27, 3.5, 32],   tgt: [5, 18, -4] },       // baixo, contra o céu: içamento
  { p: 1.0,  pos: [48, 26, 54],    tgt: [4, 17, -6] },       // aérea aberta
]
const posCurve = new THREE.CatmullRomCurve3(SHOTS.map((s) => new THREE.Vector3(...s.pos)), false, 'centripetal');
const tgtCurve = new THREE.CatmullRomCurve3(SHOTS.map((s) => new THREE.Vector3(...s.tgt)), false, 'centripetal');
// converte progresso do scroll em parâmetro da curva (os pontos não são equidistantes no tempo)
function curveT(p) {
  for (let i = 0; i < SHOTS.length - 1; i++) {
    const a = SHOTS[i], b = SHOTS[i + 1];
    if (p <= b.p) return (i + (p - a.p) / (b.p - a.p)) / (SHOTS.length - 1);
  }
  return 1;
}

// mantém o campo de visão horizontal em telas altas (celular vê o guindaste inteiro, não um recorte)
function fitFov(aspect, base = 38, baseAspect = 16 / 9) {
  if (aspect >= baseAspect) return base;
  const h = Math.tan(THREE.MathUtils.degToRad(base) / 2) * baseAspect;
  return Math.min(THREE.MathUtils.radToDeg(2 * Math.atan(h / aspect)), 70);
}

export function webglAvailable() {
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGL2RenderingContext && c.getContext('webgl2'));
  } catch { return false; }
}

/**
 * createHero(canvas, { reduced, onReady, onFrame })
 * Retorna { setProgress(p), setVisible(bool), dispose() }.
 * @param {HTMLCanvasElement} canvas
 * @param {{ reduced?: boolean, onReady?: () => void, onFrame?: ((p: number, t: any) => void) | null }} [opts]
 */
export function createHero(canvas, { reduced = false, onReady = () => {}, onFrame = null } = {}) {
  const host = canvas.parentElement;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 1, 0.3, 6000);
  const env = createEnvironment(renderer, scene, { preset: 'patio', scale: 90 });
  const world = buildCrane();
  scene.add(world.group);
  scene.traverse((o) => { if (o.isPoints || o.renderOrder < 0) o.userData.noAO = true; });

  // pós: alvo half-float com MSAA -> oclusão de ambiente -> bloom -> tone mapping + sRGB
  class SelectiveGTAO extends GTAOPass {
    overrideVisibility() {
      super.overrideVisibility();
      this.scene.traverse((o) => { if (o.userData.noAO) o.visible = false; });
    }
  }
  const size = new THREE.Vector2(2, 2);
  const target = new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, target);
  composer.addPass(new RenderPass(scene, camera));
  const gtao = new SelectiveGTAO(scene, camera, 2, 2);
  gtao.updateGtaoMaterial({ radius: 0.9, distanceExponent: 1.5, thickness: 1.2, scale: 1.0, samples: 16 });
  gtao.updatePdMaterial({ radius: 6, rings: 2, samples: 16 });
  gtao.blendIntensity = 0.75;
  composer.addPass(gtao);
  const bloom = new UnrealBloomPass(new THREE.Vector2(2, 2), 0.07, 0.4, 0.97);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  // níveis de qualidade; cai um nível sozinho se os quadros ficarem lentos
  const TIERS = ['high', 'balanced', 'fast'];
  const forced = TIERS.includes(params.get('quality')) ? params.get('quality') : null;
  const small = Math.min(innerWidth, innerHeight) < 600;
  let quality = forced || (small ? 'balanced' : 'high');
  let pixelRatio = 1;
  function resize() {
    const w = host.clientWidth || innerWidth, h = host.clientHeight || innerHeight;
    camera.aspect = w / h; camera.fov = fitFov(camera.aspect);
    // desloca a projeção pra o guindaste ficar fora do texto: à direita no desktop, em cima no celular
    const a = w / h;
    if (a > 1.1) camera.setViewOffset(w, h, -w * 0.17, 0, w, h);
    else if (a < 0.85) camera.setViewOffset(w, h, 0, h * 0.2, w, h);
    else camera.setViewOffset(w, h, -w * 0.08, h * 0.08, w, h);
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(pixelRatio); renderer.setSize(w, h, false);
    composer.setPixelRatio(pixelRatio); composer.setSize(w, h);
    renderer.getDrawingBufferSize(size);
  }
  function setQuality(q) {
    quality = q;
    pixelRatio = q === 'high' ? Math.min(devicePixelRatio, 2) : q === 'balanced' ? Math.min(devicePixelRatio, 1.5) : 1;
    gtao.enabled = q === 'high';
    const ms = q === 'fast' ? 2048 : 4096;
    if (env.sun.shadow.mapSize.x !== ms) { env.sun.shadow.mapSize.set(ms, ms); env.sun.shadow.map?.dispose(); env.sun.shadow.map = null; }
    resize();
  }
  const ro = new ResizeObserver(() => resize());
  ro.observe(host);
  setQuality(quality);
  const perf = { sum: 0, n: 0, since: 0 };
  function watchFrameTime(dt, now) {
    if (forced || dt > 0.25) return;
    perf.sum += dt; perf.n++;
    if (now - perf.since > 3 && perf.n > 60) {
      if (perf.sum / perf.n > 1 / 40 && quality !== 'fast') setQuality(TIERS[TIERS.indexOf(quality) + 1]);
      perf.sum = 0; perf.n = 0; perf.since = now;
    }
  }

  // progresso: o scroll define o alvo, o quadro aproxima suavemente (sensação de máquina pesada)
  const frozen = params.has('p') ? THREE.MathUtils.clamp(parseFloat(params.get('p')) || 0, 0, 1) : null;
  let goal = frozen ?? 0, prog = goal, visible = true, running = false, raf = 0;
  const camPos = new THREE.Vector3(), camTgt = new THREE.Vector3();
  // um leve "respiro" de câmera na mão, pra cena nunca parecer congelada
  function placeCamera(p, now) {
    const t = curveT(p);
    posCurve.getPoint(t, camPos); tgtCurve.getPoint(t, camTgt);
    if (!reduced) { camPos.x += Math.sin(now * 0.31) * 0.12; camPos.y += Math.sin(now * 0.23) * 0.08; }
    camera.position.copy(camPos); camera.lookAt(camTgt);
  }

  let frames = 0, last = performance.now() / 1000;
  function frame() {
    raf = requestAnimationFrame(frame);
    const now = performance.now() / 1000;
    const dt = now - last; last = now;
    if (!visible) return;
    U.uTime.value = now;
    const k = reduced ? 1 : 1 - Math.exp(-dt * 4.5);
    prog += (goal - prog) * k;
    if (Math.abs(goal - prog) < 1e-5) prog = goal;
    const s = poseAt(prog);
    world.update(now, s, { reduced });
    placeCamera(prog, now);
    env.update(camera, camTgt);
    composer.render();
    onFrame?.(prog, world.telemetry);
    watchFrameTime(dt, now);
    if (++frames === 3) onReady();
  }

  function start() { if (!running) { running = true; last = performance.now() / 1000; raf = requestAnimationFrame(frame); } }
  start();

  return {
    setProgress(p) { if (frozen == null) goal = THREE.MathUtils.clamp(p, 0, 1); },
    setVisible(v) { visible = v; },
    get progress() { return prog; },
    dispose() {
      cancelAnimationFrame(raf); ro.disconnect();
      scene.traverse((o) => { o.geometry?.dispose(); const m = o.material; (Array.isArray(m) ? m : m ? [m] : []).forEach((x) => { x.map?.dispose(); x.dispose(); }); });
      composer.dispose(); renderer.dispose();
    },
    _debug: { scene, camera, renderer, env, world, setQuality },
  };
}
