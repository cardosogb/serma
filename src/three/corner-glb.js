// Hero com o guindaste realista (modelo "Mobile crane" de l.ft, CC-BY-4.0, ver glbcrane.js).
// Mesma coreografia aprovada pelo cliente: chega pela direita e freia, abre as patolas, ergue a
// lança; o gancho desce com física de pêndulo; ao rolar a página o gancho sobe.
//   ?debug=1  tempo por quadro no console
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { loadCrane, BAKED_URL } from './glbcrane.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { WEAR, weather } from './xct80.js';
import { logoDecal } from './crane.js';
import { canvasTex } from './kit.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { DecalGeometry } from 'three/addons/geometries/DecalGeometry.js';

const params = new URLSearchParams(location.search);
export const HDRI_URL = '/hdri/abandoned_tank_farm_01-512.hdr';   // 512 px basta para reflexo e luz ambiente (¼ do peso do 1k)
const clamp01 = (x) => Math.min(Math.max(x, 0), 1);
const hyd = (a, b, t) => { const k = clamp01((t - a) / (b - a)); return k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; };
const easeOut = (k) => 1 - Math.pow(1 - k, 3);

// roteiro (s) e pose final
const T = { drive: 3.0, outA: 3.2, outB: 4.4, jackA: 4.2, jackB: 5.0, luffA: 5.0, luffB: 8.4 };
const LUFF = THREE.MathUtils.degToRad(40);   // lança na diagonal: o logo continua à vista e a cabeça fica sobre a cabine

// pontos do modelo (coordenadas do arquivo: frente em -Z, Y para cima)
const P_BOOM = new THREE.Vector3(0.12, 5.0, 10.7);     // pino da lança
const P_LUFF_BASE = new THREE.Vector3(0.2, 4.23, 4.48); // olhal traseiro do cilindro (medido na malha)
const P_LUFF_TIP = new THREE.Vector3(0.2, 4.12, -3.58); // olhal dianteiro, preso na lança (medido na malha)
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
const navy = weather(new THREE.MeshPhysicalMaterial({ color: '#2e2868', roughness: 0.34, clearcoat: 0.5, clearcoatRoughness: 0.25 }), { dust: 0.4 });
const red = weather(new THREE.MeshStandardMaterial({ color: '#c4232a', roughness: 0.42, metalness: 0.25 }), { dirt: 0.3 });
const black = new THREE.MeshStandardMaterial({ color: '#0d0e11', roughness: 0.4, metalness: 0.3 });
const tail = new THREE.MeshStandardMaterial({ color: '#ff3b2e', emissive: '#ff2a1a', emissiveIntensity: 1.6, roughness: 0.3 });
const headlamp = new THREE.MeshStandardMaterial({ color: '#fffaf0', emissive: '#fff4de', emissiveIntensity: 1.4, roughness: 0.2 });
// listras de segurança vermelho/branco, desenhadas pela posição (não depende do UV do modelo)
const stripes = weather(new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.45 }), { dirt: 0.5 });
{
  const prev = stripes.onBeforeCompile;
  stripes.onBeforeCompile = (sh, r) => {
    prev(sh, r);
    sh.fragmentShader = sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      float zz = step(0.5, fract((vWear.x + vWear.y + vWear.z) * 2.6));
      diffuseColor.rgb *= mix(vec3(0.93, 0.92, 0.89), vec3(0.77, 0.14, 0.16), zz);`);
  };
  stripes.customProgramCacheKey = () => 'stripes';
}
// cabine em dois tons: marinho embaixo, filete turquesa na divisa, branco em cima (pela altura)
const cabPaint = weather(new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.34, clearcoat: 0.45, clearcoatRoughness: 0.28 }));
{
  const prev = cabPaint.onBeforeCompile;
  cabPaint.onBeforeCompile = (sh, r) => {
    prev(sh, r);
    sh.fragmentShader = sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      float yy = vWear.y;
      vec3 cWhite = vec3(0.91, 0.9, 0.87), cNavy = vec3(0.027, 0.024, 0.14), cTeal = vec3(0.05, 0.4, 0.44);
      vec3 cc = yy < 2.28 ? cNavy : yy < 2.36 ? cTeal : cWhite;
      diffuseColor.rgb *= cc;`);
  };
  cabPaint.customProgramCacheKey = () => 'cab2tone';
}
const zebraTex = canvasTex(512, 64, (g, w, h) => {
  g.fillStyle = '#efede8'; g.fillRect(0, 0, w, h); g.fillStyle = '#c4232a';
  for (let x = -h; x < w + h; x += 44) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + 22, h); g.lineTo(x + 22 + h, 0); g.lineTo(x + h, 0); g.fill(); }
});
zebraTex.wrapS = THREE.RepeatWrapping;
const chevronTex = canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#efede8'; g.fillRect(0, 0, w, h); g.fillStyle = '#c4232a';
  for (let y = -h; y < h * 2; y += 92) { g.beginPath(); g.moveTo(0, y); g.lineTo(w / 2, y + 60); g.lineTo(w, y); g.lineTo(w, y + 44); g.lineTo(w / 2, y + 104); g.lineTo(0, y + 44); g.fill(); }
});
// nomes dos materiais: o modelo pré-montado (guindaste-pronto.glb) guarda só o nome, e a pintura é
// recriada aqui
const PAINTS = { paint, dark, steel, interior, hook: hookMat, navy, red, black, tail, headlamp, stripes, cabPaint };
function textDecal(lines, w, h, color = '#2e2868') {
  return canvasTex(w, h, (g) => {
    g.clearRect(0, 0, w, h); g.fillStyle = color; g.textBaseline = 'middle';
    lines.forEach(([txt, size, weight], i) => { g.font = `${weight} ${size}px "Exo 2 Variable", "Exo 2", sans-serif`; g.fillText(txt, 8, h * (i + 0.5) / lines.length); });
  });
}

// roda: o arquivo tem aro e pneu na mesma malha, com vértices compartilhados na fronteira. Cada
// triângulo vai para o grupo "aro" ou "pneu" pelo raio do seu centro, e cada grupo ganha um material.
const rubber = weather(new THREE.MeshStandardMaterial({ color: '#141518', roughness: 0.9, envMapIntensity: 0.4 }), { dust: 0.3, streak: 0, rough: 0.05 });
const rimMetal = weather(new THREE.MeshStandardMaterial({ color: '#b9bec4', roughness: 0.32, metalness: 0.85 }), { dust: 0.45, streak: 0 });
Object.assign(PAINTS, { rubber, rimMetal });
for (const [k, m] of Object.entries(PAINTS)) m.name = k;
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
const BLOBS = new Map();
const blobMat = (opacity) => BLOBS.get(opacity) || BLOBS.set(opacity, Object.assign(new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false, opacity, color: 0x000000 }), { name: 'blob' })).get(opacity);
function blob(w, d, x, z, opacity) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), blobMat(opacity));
  m.rotation.x = -Math.PI / 2; m.position.set(x, 0.015, z); m.renderOrder = 1; m.userData.op = opacity;
  return m;
}
// adesivos (planos com textura desenhada em canvas): um material por tipo, criado na primeira vez
const STICKERS = {};
const stickerMat = (name) => STICKERS[name] ||= (() => {
  const flat = (map, transparent = true) => new THREE.MeshStandardMaterial({ name, map, transparent, roughness: 0.35, polygonOffset: true, polygonOffsetFactor: -4 });
  if (name === 'zebra') { const t = zebraTex.clone(); t.repeat.set(34, 1); t.needsUpdate = true; return flat(t, false); }
  if (name === 'chevron') return flat(chevronTex, false);
  if (name === 'logoWhite') return flat(logoDecal(1024, 256, { dark: false }));
  if (name === 'logoDoor') return flat(logoDecal(512, 128, { dark: false }));
  if (name === 'tel') return flat(textDecal([['(27) 3203-4050', 84, 800], ['sermavil.com.br', 52, 600]], 640, 220));
  // logo "adesivado" que acompanha o relevo da lataria (geometria projetada)
  if (name === 'vinyl') return new THREE.MeshPhysicalMaterial({ name, map: logoDecal(1024, 250), transparent: true, depthWrite: false, roughness: 0.38, clearcoat: 0.35, polygonOffset: true, polygonOffsetFactor: -4 });
  throw new Error('adesivo desconhecido: ' + name);
})();
function decal(name, w, h) {
  return keep(new THREE.Mesh(new THREE.PlaneGeometry(w, h), stickerMat(name)));
}
function keep(o) { o.userData.keep = true; return o; }
const _up = new THREE.Vector3(0, 1, 0), _d = new THREE.Vector3(), _q = new THREE.Quaternion();
function stretch(m, a, b) {
  _d.subVectors(b, a); const len = _d.length();
  m.position.copy(a).addScaledVector(_d, 0.5);
  m.quaternion.copy(_q.setFromUnitVectors(_up, _d.multiplyScalar(1 / (len || 1)))); m.scale.set(1, len, 1);
}

// ------------------------------------------------------------------ fusão de peças paradas
// O modelo chega como ~470 peças: cada uma seria uma chamada de desenho (e outra na sombra).
// Peças que se movem juntas e usam o mesmo material viram uma malha só.
function toFloat(geo, matrix) {
  const g = new THREE.BufferGeometry();
  for (const k of ['position', 'normal']) {
    const a = geo.attributes[k]; if (!a) continue;
    const arr = new Float32Array(a.count * 3);
    for (let i = 0; i < a.count; i++) { arr[i * 3] = a.getX(i); arr[i * 3 + 1] = a.getY(i); arr[i * 3 + 2] = a.getZ(i); }
    g.setAttribute(k, new THREE.BufferAttribute(arr, 3));
  }
  if (!g.attributes.normal) g.computeVertexNormals();
  const n = geo.attributes.position.count;
  g.setIndex(new THREE.BufferAttribute(geo.index ? Uint32Array.from(geo.index.array) : Uint32Array.from({ length: n }, (_, i) => i), 1));
  return g.applyMatrix4(matrix);
}
// devolve o controle ao navegador entre pedaços de trabalho (nenhuma tarefa longa na abertura)
const yieldToMain = () => new Promise((r) => ('scheduler' in window && window.scheduler.yield ? window.scheduler.yield().then(r) : setTimeout(r, 0)));
async function mergeChildren(container) {
  const buckets = new Map();
  for (const m of [...container.children]) {
    if (!m.isMesh || m.userData.keep || Array.isArray(m.material)) continue;
    m.updateMatrix();
    if (!buckets.has(m.material)) buckets.set(m.material, []);
    buckets.get(m.material).push(m);
  }
  for (const [mat, all] of buckets) {
    if (all.length < 2) continue;
    for (let i = 0; i < all.length; i += 40) {          // lotes de até 40 peças: cada pedaço leva poucos ms
      const list = all.slice(i, i + 40);
      await yieldToMain();
      const merged = mergeGeometries(list.map((m) => toFloat(m.geometry, m.matrix)), false);
      if (!merged) continue;
      const mesh = new THREE.Mesh(merged, mat); mesh.castShadow = mesh.receiveShadow = true;
      container.add(mesh);
      list.forEach((m) => m.removeFromParent());
    }
  }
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
  renderer.shadowMap.autoUpdate = false;           // a sombra só é recalculada quando algo que a projeta se mexe

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.6;
  const envReady = new HDRLoader().loadAsync(HDRI_URL).then((hdr) => {
    hdr.mapping = THREE.EquirectangularReflectionMapping;
    scene.environment = pmrem.fromEquirectangular(hdr).texture; hdr.dispose();
    scene.environmentIntensity = 0.85; scene.environmentRotation.y = 2.2;
  }).catch(() => {});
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
  let root = new THREE.Group(); root.rotation.y = -Math.PI / 2; truck.add(root);
  let body = new THREE.Group(); root.add(body);                 // sobe quando as sapatas apoiam
  let boom = new THREE.Group(); boom.position.copy(P_BOOM); body.add(boom);
  let luff = new THREE.Group(); luff.position.copy(P_LUFF_BASE); body.add(luff);
  let hook = new THREE.Group(); scene.add(hook);
  root.name = 'sv_root'; body.name = 'sv_body'; boom.name = 'sv_boom'; luff.name = 'sv_luff'; hook.name = 'sv_hook';
  const wheels = [], legs = [];
  let hookTop = new THREE.Vector3(), luffLen0 = P_LUFF_TIP.distanceTo(P_LUFF_BASE);
  const ropes = [0, 1, 2, 3].map(() => { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1, 6), cable); m.castShadow = true; scene.add(m); return m; });
  ropes.forEach((r) => (r.visible = false));
  let ready = false;

  performance.mark('g:inicio');
  const baking = params.has('bake');
  // Visita normal: o modelo já vem montado, pintado e com os logos aplicados (guindaste-pronto.glb,
  // gerado por scripts/montar-guindaste.cjs). Só falta trocar cada material pelo da Sermavil.
  async function loadBaked() {
    const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
    const gltf = await loader.loadAsync(BAKED_URL);
    performance.mark('g:modelo');
    const src = gltf.scene;
    truck.remove(root); root = src.getObjectByName('sv_root'); truck.add(root);
    scene.remove(hook); hook = src.getObjectByName('sv_hook'); scene.add(hook);
    body = root.getObjectByName('sv_body'); boom = root.getObjectByName('sv_boom'); luff = root.getObjectByName('sv_luff');
    hookTop.fromArray(hook.userData.top);
    for (const o of [root, hook]) o.traverse((m) => {
      if (o === root && /^sv_wheel/.test(m.name)) wheels.push(m);
      if (!m.isMesh) return;
      const n = m.material.name;
      if (n === 'blob') { m.material = blobMat(m.userData.op); m.renderOrder = 1; return; }
      if (STICKERS[n] || ['zebra', 'chevron', 'logoWhite', 'logoDoor', 'tel', 'vinyl'].includes(n)) {
        m.material = stickerMat(n);
        if (n === 'vinyl') { m.receiveShadow = true; m.renderOrder = 3; }
        return;
      }
      m.material = PAINTS[n] || paint; m.castShadow = m.receiveShadow = true;
    });
    for (const [beamN, jackN, side] of OUTRIGGERS) {
      const beam = body.getObjectByName(beamN), jack = body.getObjectByName(jackN);
      if (beam && jack) legs.push({ beam, jack, side, b0: beam.position.clone(), j0: jack.position.clone() });
    }
    ropes.forEach((r) => (r.visible = true));
    performance.mark('g:montado');
    // a fusão fica para o visitante: no arquivo, peças repetidas (parafusos, rodas) são uma geometria só
    // reaproveitada; fundidas, cada cópia viraria dados próprios e o download dobraria
    for (const c of [body, boom, luff, hook]) await mergeChildren(c);
    performance.mark('g:fundido');
  }
  const assembled = baking ? loadCrane().then((r) => { performance.mark('g:modelo'); return assemble(r); }) : loadBaked();
  Promise.all([assembled, envReady.then(() => performance.mark('g:hdri'))]).then(async () => {
    fit();
    // compila todos os shaders antes da entrada (senão cada material novo trava um quadro)
    camera.position.copy(base.pos); camera.lookAt(base.tgt);
    try { await renderer.compileAsync(scene, camera); } catch { renderer.compile(scene, camera); }
    performance.mark('g:compilado');
    ready = !baking;
    if (params.has('debug')) window.__hero = { scene, wheels, legs, renderer };
  }).catch((e) => console.error('[guindaste] falhou ao carregar o modelo', e));

  // Montagem a partir do modelo original (só com ?bake=1, para gerar o guindaste-pronto.glb):
  // separa as ~470 peças em grupos animáveis, pinta e aplica os logos.
  async function assemble({ groups }) {
    // tudo é montado em coordenadas do arquivo (root ainda sem efeito até o 1º quadro)
    // attach() já atualiza só a cadeia de pais; atualizar a subárvore inteira a cada peça era O(n²)
    const put = (parent, mesh) => { parent.attach(mesh); mesh.castShadow = true; mesh.receiveShadow = true; };
    root.rotation.y = 0; truck.updateMatrixWorld(true);
    const byName = {};
    for (const [g, list] of Object.entries(groups)) for (const m of list) byName[m.name] = m;
    // pintura: o arquivo usa um material só; aqui cada peça ganha o seu
    const CAB = new THREE.Box3(new THREE.Vector3(-2.75, 0.6, -14.6), new THREE.Vector3(3.15, 4.7, -10.5));
    const NAMED = {
      Cube652_0: navy,                                                     // contrapeso
    };
    const RED_HEAD = /^(Cylinder0(09|22|47|48|49|50|51|52|53|54))_0$/;     // roldanas e placas da cabeça
    const TAIL = /^(Sphere0(0[6-9]|1[01])|Cube58[02]|Cube579)_0$/;         // lanternas traseiras
    const HEAD = /^Sphere0(4[5-9]|50)_0$/;                                 // faróis do para-choque
    const BEAMS = /^Cylinder56[0246]_0$/;                                  // vigas das patolas
    const paintFor = (m) => {
      const b = new THREE.Box3().setFromObject(m), s = b.getSize(new THREE.Vector3());
      if (NAMED[m.name]) return NAMED[m.name];
      if (RED_HEAD.test(m.name)) return red;
      if (TAIL.test(m.name)) return tail;
      if (HEAD.test(m.name)) return headlamp;
      if (BEAMS.test(m.name)) return stripes;
      if (CAB.intersectsBox(b) && (b.min.x < -2.55 || b.max.x > 2.92) && b.min.y > 2.9) return black;   // retrovisores
      if (m.material?.name && m.material.name !== 'Cube.844_0') return interior;     // assentos e afins
      if (Math.max(s.x, s.y, s.z) < 0.35 && Math.min(s.x, s.y, s.z) < 0.08) return steel; // pinos, parafusos, alças
      const inCab = CAB.containsPoint(b.getCenter(new THREE.Vector3()));
      if (!inCab && b.max.y < 2.62) return dark;                                       // tudo abaixo do deck
      if (inCab && b.max.y < 1.25) return dark;                                        // para-choque
      if (inCab) return cabPaint;                                                       // carroceria da cabine em dois tons
      return paint;
    };
    await yieldToMain();
    for (const m of groups.wheel) {
      const ctr = splitWheel(m.geometry);
      m.material = [rimMetal, rubber];
      const pivot = new THREE.Group(); pivot.name = 'sv_wheel' + wheels.length;
      const wc = ctr.clone().applyMatrix4(m.matrixWorld); pivot.position.copy(wc); root.add(pivot);
      put(pivot, m); wheels.push(pivot);
      root.add(blob(0.95, 1.7, wc.x, wc.z, 0.85));
    }
    await yieldToMain();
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
    await yieldToMain();
    let n = 0;
    for (const m of groups.body) { m.material = paintFor(m); put(body, m); if (++n % 60 === 0) await yieldToMain(); }
    for (const [beamN, jackN, side] of OUTRIGGERS) {
      const beam = byName[beamN], jack = byName[jackN];
      if (beam && jack) { keep(beam); keep(jack); }
      if (beam && jack) legs.push({ beam, jack, side, b0: beam.position.clone(), j0: jack.position.clone() });
    }
    root.add(blob(6.5, 36, 0.2, 0, 0.55));
    // faixa zebrada na borda do deck, nos dois lados
    for (const sd of [-1, 1]) {
      const st = decal('zebra', 25.9, 0.16);
      st.position.set(sd < 0 ? -2.525 : 2.905, 2.86, 2.05); st.rotation.y = sd < 0 ? -Math.PI / 2 : Math.PI / 2; body.add(st);
    }
    // chevron na cabeça da lança e logo branco no contrapeso e nas portas (sobre o marinho)
    for (const sd of [-1, 1]) {
      const c = decal('chevron', 0.95, 1.5);
      c.position.set((sd < 0 ? -0.84 : 1.08) - P_BOOM.x, 5.9 - P_BOOM.y, -15.75 - P_BOOM.z); c.rotation.y = sd < 0 ? -Math.PI / 2 : Math.PI / 2; boom.add(c);
    }
    const cw = decal('logoWhite', 3.6, 0.9); cw.position.set(0.19, 5.2, 12.565); body.add(cw);
    for (const sd of [-1, 1]) {
      const cs = decal('logoWhite', 0.95, 0.24); cs.position.set(sd < 0 ? -2.415 : 2.795, 5.75, 12.0); cs.rotation.y = sd < 0 ? -Math.PI / 2 : Math.PI / 2; body.add(cs);
      const door = decal('logoDoor', 1.25, 0.31); door.position.set(sd < 0 ? -2.62 : 2.99, 1.55, -12.6);
      door.rotation.y = sd < 0 ? -Math.PI / 2 : Math.PI / 2; body.add(door);
    }
    // telefone e site na lateral da superestrutura (lado da câmera)
    const tel = decal('tel', 3.2, 1.1);
    tel.position.set(-2.435, 5.6, 9.9); tel.rotation.y = -Math.PI / 2; body.add(tel);
    // logos "adesivados": projetados sobre a malha da lataria (DecalGeometry), acompanham o relevo
    // das chapas e recebem a mesma luz da pintura. O vinil vale para o painel atrás da cabine e para os
    // dois lados da lança.
    const vinyl = stickerMat('vinyl');
    // (cada projeção percorre os triângulos da chapa: entre uma e outra o navegador respira)
    const stick = async (parent, at, side, w, h) => {
      const rot = new THREE.Euler(0, side < 0 ? -Math.PI / 2 : Math.PI / 2, 0), size = new THREE.Vector3(w, h, 0.9);
      const zone = new THREE.Box3().setFromCenterAndSize(at, new THREE.Vector3(1.4, h + 0.4, w + 0.4));
      truck.updateMatrixWorld(true);
      const inv = parent.matrixWorld.clone().invert();
      for (const m of [...parent.children]) {
        if (!m.isMesh || (m.material !== paint && m.material !== cabPaint)) continue;
        if (!new THREE.Box3().setFromObject(m).intersectsBox(zone)) continue;
        await yieldToMain();
        const g = new DecalGeometry(m, at, rot, size);
        if (!g.attributes.position.count) continue;
        g.applyMatrix4(inv);                           // a projeção sai em coordenadas do mundo
        const d = keep(new THREE.Mesh(g, vinyl)); d.receiveShadow = true; d.renderOrder = 3; parent.add(d);
      }
    };
    await stick(body, new THREE.Vector3(-2.6, 3.8, -8.35), -1, 4.5, 1.1);       // painel atrás da cabine (emenda das chapas entre o nome e a frase)
    await stick(boom, new THREE.Vector3(-1.1, 5.78, -4.6), -1, 8.0, 1.95);       // lança, lado da câmera
    await stick(boom, new THREE.Vector3(1.35, 5.78, -4.6), 1, 8.0, 1.95);        // lança, outro lado
    root.rotation.y = -Math.PI / 2;
    hook.rotation.y = -Math.PI / 2;               // o gancho acompanha a orientação do caminhão
    ropes.forEach((r) => (r.visible = true));
    performance.mark('g:montado');
    performance.mark('g:fundido');
    hook.userData.top = hookTop.toArray();
    window.__bake = () => bake();
  }
  // exporta root + gancho com materiais trocados por marcadores com o mesmo nome (sem texturas)
  async function bake() {
    const { GLTFExporter } = await import('three/addons/exporters/GLTFExporter.js');
    const swap = new Map();
    const tag = (mt) => swap.get(mt) || swap.set(mt, new THREE.MeshStandardMaterial({ name: mt.name || 'paint' })).get(mt);
    for (const o of [root, hook]) o.traverse((m) => { if (m.isMesh) m.material = Array.isArray(m.material) ? m.material.map(tag) : tag(m.material); });
    return new GLTFExporter().parseAsync([root, hook], { binary: true });
  }

  // ---------------------------------------------------------------- câmera com enquadramento automático
  const camera = new THREE.PerspectiveCamera(26, 1, 0.5, 600);
  const VIEW_DIR = new THREE.Vector3(14, -0.4, -31).normalize();
  const FRONT = new THREE.Vector3(14.6, 0.3, -2.7), REAR = new THREE.Vector3(-16.4, 0.3, -2.7);
  const base = { pos: new THREE.Vector3(), tgt: new THREE.Vector3() };
  // densidade de pixels limitada por orçamento: tela grande com dpr 2 desenharia 5+ milhões de pixels por quadro
  const dprFor = () => Math.min(devicePixelRatio, 2, Math.sqrt(3.2e6 / Math.max(1, host.clientWidth * host.clientHeight)));
  let dpr = dprFor(), dprCap = Infinity;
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
    // ?cam=x,y,z&look=x,y,z: câmera de inspeção (só para verificar detalhes do modelo)
    if (params.has('cam')) { base.pos.set(...params.get('cam').split(',').map(Number)); base.tgt.set(...(params.get('look') || '0,4,0').split(',').map(Number)); camera.fov = Number(params.get('fov') || 30); camera.updateProjectionMatrix(); }
    dpr = Math.min(dprFor(), dprCap);
    renderer.setPixelRatio(dpr); renderer.setSize(w, h, false);
    dirty = true;
  }
  let dirty = true;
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
    const hookMoving = hookPos.distanceToSquared(hookPrev) > 1e-9;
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

    // desenha só quando há movimento: entrada, rolagem, gancho balançando ou câmera seguindo o mouse
    const intro = t < T.luffB + 0.2;
    const scrolling = Math.abs(scrollP - scrollS) > 1e-4;
    const looking = Math.abs(pointer.x - look.x) + Math.abs(pointer.y - look.y) > 2e-3;
    // sombra: na entrada e ao rolar, um quadro sim outro não (o atraso de 1/60 s não se vê); o balanço
    // do gancho sozinho não recalcula (a sombra dele é mínima)
    if (dirty || frames < 3 || ((intro || scrolling) && frames % 2 === 0)) renderer.shadowMap.needsUpdate = true;
    if (!(intro || scrolling || hookMoving || looking || dirty || frames < 3)) return;
    dirty = false;
    renderer.render(scene, camera);
    if (++frames === 2) { onReady(); performance.mark('g:visivel'); }
    if (dt < 0.05 && frames > 30) {
      perf.sum += dt; perf.n++;
      if (perf.n >= 45) {
        const avg = perf.sum / perf.n; perf.sum = 0; perf.n = 0;
        if (params.has('debug')) console.info('[guindaste]', (avg * 1000).toFixed(1), 'ms/quadro, dpr', dpr);
        if (avg > 1 / 40 && dpr > 0.8) { dprCap = Math.max(0.75, dpr - 0.5); key.shadow.mapSize.set(1024, 1024); key.shadow.map?.dispose(); key.shadow.map = null; fit(); }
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
