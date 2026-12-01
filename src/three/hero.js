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
 * @param {{ reduced?: boolean, onReady?: () => void, onFrame?: ((p: number, t: any) => void) | null, onTooSlow?: (() => void) | null }} [opts]
 */
export function createHero(canvas, { reduced = false, onReady = () => {}, onFrame = null, onTooSlow = null } = {}) {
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

  // níveis de qualidade. Começa no "balanced" e mede: sobe pro "high" se sobrar folga, desce
  // (até dois níveis de uma vez) se ficar lento. Se nem o "low" rodar liso, avisa pra trocar pela foto.
  const TIERS = ['high', 'balanced', 'fast', 'low'];
  const TIER = {
    high:     { dpr: 1.75, ao: true,  bloom: true,  shadow: 2048, msaa: 4, clouds: true },
    balanced: { dpr: 1.25, ao: false, bloom: false, shadow: 2048, msaa: 2, clouds: true },
    fast:     { dpr: 1.0,  ao: false, bloom: false, shadow: 1024, msaa: 0, clouds: true },
    low:      { dpr: 0.75, ao: false, bloom: false, shadow: 1024, msaa: 0, clouds: false },
  };
  const forced = TIERS.includes(params.get('quality')) ? params.get('quality') : null;
  const small = Math.min(innerWidth, innerHeight) < 600;
  let quality = forced || (small ? 'fast' : 'balanced');
  let pixelRatio = 1, upgraded = false;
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
    const t = TIER[q];
    pixelRatio = Math.min(devicePixelRatio, t.dpr);
    gtao.enabled = t.ao;
    bloom.enabled = t.bloom;
    env.clouds.visible = t.clouds;
    for (const rt of [composer.renderTarget1, composer.renderTarget2]) if (rt.samples !== t.msaa) { rt.samples = t.msaa; rt.dispose(); }
    if (env.sun.shadow.mapSize.x !== t.shadow) { env.sun.shadow.mapSize.set(t.shadow, t.shadow); env.sun.shadow.map?.dispose(); env.sun.shadow.map = null; }
    resize();
    if (params.has('debug')) console.info('[hero] qualidade:', q);
  }
  const ro = new ResizeObserver(() => resize());
  ro.observe(host);
  setQuality(quality);
  // mede o custo real de cada quadro (só quadros renderizados a toda velocidade)
  const perf = { sum: 0, n: 0, since: performance.now() / 1000 + 1.0 };   // ignora o 1º segundo (compilação de shaders)
  let tooSlowReported = false, smoothWindows = 0;
  function watchFrameTime(dt, now) {
    if (forced || dt > 2 || document.hidden) return;   // >2 s = aba trocada, não lentidão
    perf.sum += dt; perf.n++;
    if (now - perf.since < 1.0 || perf.n < 4) return;
    const avg = perf.sum / perf.n, i = TIERS.indexOf(quality);
    if (params.has('debug')) console.info('[hero]', quality, (avg * 1000).toFixed(1) + ' ms/quadro');
    perf.sum = 0; perf.n = 0; perf.since = now;
    if (avg > 1 / 36 && i < TIERS.length - 1) setQuality(TIERS[Math.min(i + (avg > 1 / 20 ? 2 : 1), TIERS.length - 1)]);
    else if (avg > 1 / 22 && quality === 'low' && !tooSlowReported) { tooSlowReported = true; onTooSlow?.(); }
    else if (avg < 1 / 55 && !upgraded && i > 0 && !small) { if (++smoothWindows >= 3) { upgraded = true; setQuality(TIERS[i - 1]); } }
    else smoothWindows = 0;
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

  let frames = 0, last = performance.now() / 1000, skip = false;
  function frame() {
    raf = requestAnimationFrame(frame);
    const now = performance.now() / 1000;
    const dt = now - last; last = now;
    if (!visible) return;
    // parado (sem rolar e com a carga assentada) a cena não precisa de 60 fps: renderiza ~30
    const settled = Math.abs(goal - prog) < 1e-4 && world.settled?.();
    if (settled && !params.has('record')) { skip = !skip; if (skip) return; }
    const fullSpeed = !settled;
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
    if (fullSpeed) watchFrameTime(dt, now);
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
