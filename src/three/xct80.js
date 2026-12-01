// Guindaste XCMG XCT80 da Sermavil, modelado em código a partir das fotos da frota
// (public/img/xcmg-xct80-*.webp). Metros; +X é a frente; origem no centro da mesa giratória, no chão.
//
// O que faz ele ser reconhecido como guindaste, em ordem: a lança erguida com cabo e gancho; a
// cabeça da lança cheia de roldanas com o chevron vermelho e branco; a lança treliçada dobrada na
// lateral; a cabine de frente reta com a faixa preta da grade; a faixa zebrada ao longo do chassi.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { lathe, canvasTex } from './kit.js';
import { logoDecal } from './crane.js';

// ------------------------------------------------------------------ medidas
export const DIM = {
  front: 9.25, rear: -5.05,
  axles: [7.55, 6.1, -0.85, -2.3],
  tyreR: 0.6, tyreW: 0.5, track: 1.0,
  deckY: 1.62,
  cab: { x0: 6.3, x1: 9.2, y0: 1.0, y1: 3.28, hw: 1.25 },
  outX: [5.15, -4.45], outReach: 3.0,
  pivot: new THREE.Vector3(-2.35, 2.5, 0),      // pino da lança no referencial da superestrutura
  base: 12.6, sections: 5, secMax: 10.0,
};

// ------------------------------------------------------------------ desgaste
// Máquina de verdade não é branca de catálogo: poeira sobe do chão, escorre nas laterais e o brilho
// varia de painel pra painel. Um patch nos materiais padrão escurece e foca a poeira perto do chão,
// faz manchas verticais de escorrido e varia a rugosidade com ruído. As coordenadas são relativas ao
// caminhão (uOrigin), então a sujeira não "escorrega" quando ele anda.
export const WEAR = { uOrigin: { value: new THREE.Vector3() } };
const NOISE = `
  float wh(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
  float wn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
    return mix(mix(mix(wh(i), wh(i+vec3(1,0,0)), f.x), mix(wh(i+vec3(0,1,0)), wh(i+vec3(1,1,0)), f.x), f.y),
               mix(mix(wh(i+vec3(0,0,1)), wh(i+vec3(1,0,1)), f.x), mix(wh(i+vec3(0,1,1)), wh(i+vec3(1,1,1)), f.x), f.y), f.z); }
  float wf(vec3 p){ return 0.5*wn(p) + 0.25*wn(p*2.07) + 0.125*wn(p*4.13); }`;
export function weather(mat, { dirt = 1, dust = 0.35, streak = 0.6, rough = 0.16 } = {}) {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uOrigin = WEAR.uOrigin;
    sh.vertexShader = 'varying vec3 vWear;\nuniform vec3 uOrigin;\n' + sh.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n  vWear = (modelMatrix * vec4(transformed, 1.0)).xyz - uOrigin;');
    sh.fragmentShader = 'varying vec3 vWear;\n' + NOISE + '\n' + sh.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        float wN = wf(vWear * 1.7);
        float wLow = smoothstep(1.5, 0.0, vWear.y) * ${dirt.toFixed(2)};
        float wStreak = smoothstep(0.62, 0.9, wn(vec3(vWear.x * 7.0, vWear.y * 0.35, vWear.z * 7.0))) * ${streak.toFixed(2)} * smoothstep(0.4, 2.5, vWear.y);
        vec3 wDust = vec3(0.47, 0.41, 0.34);
        diffuseColor.rgb *= 0.95 + 0.08 * wN;
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * wDust * 1.6, clamp(wLow * (0.55 + 0.45 * wN) * ${dust.toFixed(2)} * 2.0, 0.0, 0.85));
        diffuseColor.rgb *= 1.0 - 0.12 * wStreak;`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = clamp(roughnessFactor + (wN - 0.5) * ${rough.toFixed(2)} + wLow * 0.3, 0.04, 1.0);`);
  };
  mat.customProgramCacheKey = () => 'wear' + dirt + dust + streak + rough;
  return mat;
}

// ------------------------------------------------------------------ materiais
const M = {
  paint: weather(new THREE.MeshPhysicalMaterial({ color: '#e7e4dc', roughness: 0.36, clearcoat: 0.45, clearcoatRoughness: 0.28 })),
  paintShade: weather(new THREE.MeshStandardMaterial({ color: '#cfccc4', roughness: 0.5 })),
  dark: weather(new THREE.MeshStandardMaterial({ color: '#25282e', roughness: 0.6, metalness: 0.35 }), { dust: 0.6 }),
  black: new THREE.MeshStandardMaterial({ color: '#121317', roughness: 0.45, metalness: 0.2 }),
  steel: new THREE.MeshStandardMaterial({ color: '#9aa0a7', roughness: 0.3, metalness: 0.9 }),
  chrome: new THREE.MeshStandardMaterial({ color: '#dde1e6', roughness: 0.12, metalness: 1 }),
  rubber: new THREE.MeshStandardMaterial({ color: '#17181b', roughness: 0.92 }),
  rim: weather(new THREE.MeshStandardMaterial({ color: '#b3b8be', roughness: 0.34, metalness: 0.85 }), { dust: 0.55, streak: 0 }),
  glass: new THREE.MeshPhysicalMaterial({ color: '#0f1824', roughness: 0.04, metalness: 0.3, clearcoat: 1, envMapIntensity: 1.6 }),
  red: new THREE.MeshStandardMaterial({ color: '#c4232a', roughness: 0.4, metalness: 0.2 }),
  orange: weather(new THREE.MeshStandardMaterial({ color: '#d9591f', roughness: 0.48, metalness: 0.2 }), { dirt: 0.4, streak: 0.8 }),
  amber: new THREE.MeshStandardMaterial({ color: '#ffb066', emissive: '#eb6625', emissiveIntensity: 0.6 }),
  lamp: new THREE.MeshStandardMaterial({ color: '#fffaf0', emissive: '#fff3dc', emissiveIntensity: 0.9 }),
  cable: new THREE.MeshStandardMaterial({ color: '#2b2b2e', roughness: 0.45, metalness: 0.85 }),
};
export const MAT = M;

const zebraTex = canvasTex(512, 64, (g, w, h) => {
  g.fillStyle = '#f1efea'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#c4232a';
  for (let x = -h; x < w + h; x += 44) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + 22, h); g.lineTo(x + 22 + h, 0); g.lineTo(x + h, 0); g.fill(); }
});
zebraTex.wrapS = THREE.RepeatWrapping;
const chevronTex = canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#f1efea'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#c4232a';
  for (let y = -h; y < h * 2; y += 92) { g.beginPath(); g.moveTo(0, y); g.lineTo(w / 2, y + 60); g.lineTo(w, y); g.lineTo(w, y + 44); g.lineTo(w / 2, y + 104); g.lineTo(0, y + 44); g.fill(); }
});
const grilleTex = canvasTex(256, 64, (g, w, h) => {
  g.fillStyle = '#0c0d10'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#2a2d33';
  for (let y = 6; y < h; y += 9) g.fillRect(6, y, w - 12, 3);
});
const treadTex = canvasTex(512, 64, (g, w, h) => {
  g.fillStyle = '#1b1c1f'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#0b0b0d';
  for (let x = 0; x < w; x += 16) { g.fillRect(x, 0, 7, h * 0.34); g.fillRect(x + 8, h * 0.66, 7, h * 0.34); }
});
const tyreMat = weather(new THREE.MeshStandardMaterial({ map: treadTex, color: '#6b6b6b', roughness: 0.95, envMapIntensity: 0.25 }), { dust: 0.18, streak: 0, rough: 0.05 });

// ------------------------------------------------------------------ utilidades
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0), _q = new THREE.Quaternion();
function mesh(geo, mat, cast = true) { const m = new THREE.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = true; return m; }
/** caixa entre limites (x0..x1, y0..y1, z0..z1) */
function slab(x0, x1, y0, y1, z0, z1, mat) {
  const w = Math.abs(x1 - x0), h = Math.abs(y1 - y0), d = Math.abs(z1 - z0);
  const r = Math.min(0.045, Math.min(w, h, d) * 0.32);
  const m = mesh(r > 0.004 ? new RoundedBoxGeometry(w, h, d, 2, r) : new THREE.BoxGeometry(w, h, d), mat);
  m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  return m;
}
/** geometria de um tubo entre a e b (para juntar várias num só desenho) */
function strutGeo(a, b, r, seg = 6) {
  const g = new THREE.CylinderGeometry(r, r, 1, seg, 1);
  _a.subVectors(b, a); const len = _a.length();
  const m = new THREE.Matrix4().compose(_b.copy(a).addScaledVector(_a, 0.5), _q.setFromUnitVectors(_up, _a.normalize()), new THREE.Vector3(1, len, 1));
  return g.applyMatrix4(m);
}
/** cilindro unitário esticado entre a e b (para peças que se movem) */
export function stretch(m, a, b) {
  _a.subVectors(b, a); const len = _a.length();
  m.position.copy(a).addScaledVector(_a, 0.5);
  m.quaternion.copy(_q.setFromUnitVectors(_up, _a.multiplyScalar(1 / (len || 1))));
  m.scale.set(1, len, 1);
}
export function rod(r, mat, seg = 12) { return mesh(new THREE.CylinderGeometry(r, r, 1, seg, 1), mat); }
function decal(tex, w, h, x, y, z, side) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.35, polygonOffset: true, polygonOffsetFactor: -2 }));
  m.position.set(x, y, z); m.rotation.y = side;
  return m;
}
/** arco de para-lama sobre a roda (meia casca de cilindro em volta do eixo Z) */
function fender(r, w) {
  const g = new THREE.CylinderGeometry(r, r, w, 28, 1, true, Math.PI / 2 + 0.45, Math.PI - 0.9);
  g.rotateX(Math.PI / 2);
  const mat = weather(M.paint.clone()); mat.side = THREE.DoubleSide; const m = mesh(g, mat);
  return m;
}

// ------------------------------------------------------------------ cabine do motorista
function buildCab() {
  const { x0, x1, y0, y1, hw } = DIM.cab;
  const g = new THREE.Group();
  // perfil lateral: frente quase reta, para-brisa inclinado, teto
  const s = new THREE.Shape();
  s.moveTo(x0, y0); s.lineTo(x1, y0); s.lineTo(x1 + 0.04, 2.12);
  s.lineTo(x1 - 0.42, y1 - 0.06); s.quadraticCurveTo(x1 - 0.5, y1, x1 - 0.66, y1);
  s.lineTo(x0 + 0.08, y1); s.lineTo(x0, y1 - 0.08); s.lineTo(x0, y0);
  const geo = new THREE.ExtrudeGeometry(s, { depth: hw * 2 - 0.12, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.06, bevelSegments: 3, curveSegments: 6 });
  geo.translate(0, 0, -hw + 0.06);
  g.add(mesh(geo, M.paint));

  // para-brisa com moldura preta, inclinado como a frente
  const slope = Math.atan2(0.42, (y1 - 0.06) - 2.12);
  const frame = mesh(new THREE.PlaneGeometry(hw * 1.9, 1.16), M.black, false);
  frame.position.set(x1 - 0.18, 2.66, 0); frame.rotation.set(0, Math.PI / 2, 0); frame.rotateX(-slope);
  frame.translateZ(0.075); g.add(frame);
  const ws = mesh(new THREE.PlaneGeometry(hw * 1.78, 1.02), M.glass, false);
  ws.position.copy(frame.position); ws.quaternion.copy(frame.quaternion); ws.translateZ(0.006); g.add(ws);
  // limpadores
  for (const z of [-0.45, 0.35]) {
    const w = slab(-0.01, 0.01, -0.02, 0.02, -0.38, 0.38, M.black);
    w.position.copy(frame.position); w.quaternion.copy(frame.quaternion); w.translateZ(0.012); w.translateY(-0.42); w.translateX(z);
    w.rotateZ(0.35); g.add(w);
  }
  // faixa preta da grade, logo acima dela e faróis
  const FX = x1 + 0.11, SZ = hw + 0.007;
  const grille = mesh(new THREE.PlaneGeometry(1.4, 0.34), new THREE.MeshStandardMaterial({ map: grilleTex, roughness: 0.6 }), false);
  grille.position.set(FX, 1.46, 0); grille.rotation.y = Math.PI / 2; g.add(grille);
  g.add(slab(FX - 0.04, FX + 0.005, 1.68, 1.78, -1.0, 1.0, M.black));
  g.add(decal(logoDecal(512, 128), 1.25, 0.31, FX + 0.004, 1.96, 0, Math.PI / 2));
  for (const sd of [-1, 1]) {
    const hl = slab(FX - 0.08, FX + 0.01, 1.62, 1.8, sd * 0.78, sd * 1.15, M.black); g.add(hl);
    const lens = slab(FX + 0.01, FX + 0.02, 1.65, 1.77, sd * 0.82, sd * 1.11, M.lamp); g.add(lens);
    // retrovisor no braço
    g.add(slab(x1 - 0.28, x1 - 0.22, 2.5, 2.55, sd * hw, sd * (hw + 0.42), M.black));
    g.add(slab(x1 - 0.32, x1 - 0.2, 1.98, 2.66, sd * (hw + 0.34), sd * (hw + 0.48), M.black));
    // vidro lateral e porta
    const win = mesh(new THREE.PlaneGeometry(1.15, 0.9), M.glass, false);
    win.position.set(x1 - 1.18, 2.62, sd * SZ); win.rotation.y = sd > 0 ? 0 : Math.PI; g.add(win);
    const quarter = mesh(new THREE.PlaneGeometry(0.5, 0.62), M.glass, false);
    quarter.position.set(x0 + 0.62, 2.72, sd * SZ); quarter.rotation.y = sd > 0 ? 0 : Math.PI; g.add(quarter);
    g.add(slab(x1 - 1.88, x1 - 1.86, 1.12, 3.12, sd * (hw - 0.01), sd * (hw + 0.012), M.paintShade));   // fresta traseira da porta
    g.add(slab(x1 - 1.72, x1 - 1.5, 2.02, 2.07, sd * hw, sd * (hw + 0.03), M.chrome));                // maçaneta
    const pillar = slab(x1 - 0.62, x1 - 0.46, 2.12, y1 - 0.1, sd * (hw - 0.02), sd * (hw + 0.012), M.black); g.add(pillar);
    const seam = slab(x0 + 0.42, x0 + 0.44, 1.12, 3.1, sd * (hw - 0.01), sd * (hw + 0.01), M.paintShade); g.add(seam);
    g.add(decal(logoDecal(512, 128), 1.0, 0.25, x1 - 1.1, 1.62, sd * SZ, sd > 0 ? 0 : Math.PI));
    // degraus de acesso
    g.add(slab(x0 + 0.55, x0 + 1.05, 0.62, 0.68, sd * (hw - 0.1), sd * (hw + 0.05), M.black));
  }
  // para-choque e a barra baixa à frente (protetor)
  g.add(slab(x1 - 0.05, FX + 0.14, 0.62, 1.04, -hw, hw, M.black));
  g.add(slab(FX + 0.14, FX + 0.44, 0.5, 0.6, -1.05, 1.05, M.dark));
  for (const sd of [-1, 1]) g.add(slab(x1 + 0.1, x1 + 0.3, 0.6, 0.72, sd * 0.6, sd * 0.7, M.dark));
  // luzes de teto
  for (const z of [-0.7, -0.25, 0.25, 0.7]) g.add(slab(x1 - 0.75, x1 - 0.65, y1, y1 + 0.06, z - 0.08, z + 0.08, M.amber));
  return g;
}

// ------------------------------------------------------------------ chassi e plataforma
function buildCarrier() {
  const g = new THREE.Group();
  const { front, rear, deckY, axles, tyreR, track } = DIM;
  g.add(slab(rear, front - 0.2, 0.86, 1.32, -0.56, 0.56, M.dark));                 // longarinas
  g.add(slab(rear, 5.65, 1.36, deckY, -1.3, 1.3, M.paint));                         // plataforma
  g.add(slab(rear, 5.65, 1.3, 1.37, -1.27, 1.27, M.dark));
  // faixa zebrada ao longo da borda (como na foto)
  for (const sd of [-1, 1]) {
    const t = zebraTex.clone(); t.repeat.set(24, 1); t.needsUpdate = true;
    const strip = mesh(new THREE.PlaneGeometry(5.65 - rear, 0.13), new THREE.MeshStandardMaterial({ map: t, roughness: 0.45 }), false);
    strip.position.set((5.65 + rear) / 2, 1.5, sd * 1.302); strip.rotation.y = sd > 0 ? 0 : Math.PI; g.add(strip);
  }
  // coluna preta e painel branco atrás da cabine
  g.add(slab(5.75, 6.25, 1.0, 3.12, -1.22, 1.22, M.black));
  g.add(slab(4.55, 5.75, 1.62, 2.86, -1.24, -0.3, M.paint));
  g.add(decal(logoDecal(512, 128), 1.05, 0.26, 5.15, 2.42, -1.245, Math.PI));
  g.add(buildCab());
  // caixas, tanque e escada entre os eixos
  for (const sd of [-1, 1]) {
    g.add(slab(0.4, 2.0, 0.72, 1.3, sd * 0.62, sd * 1.24, M.dark));
    const tank = mesh(new THREE.CylinderGeometry(0.32, 0.32, 1.5, 24), M.steel);
    tank.rotation.z = Math.PI / 2; tank.position.set(3.1, 1.0, sd * 0.95); g.add(tank);
    g.add(slab(4.05, 4.75, 0.72, 1.3, sd * 0.62, sd * 1.22, M.dark));
    g.add(slab(-4.9, -3.3, 0.8, 1.3, sd * 0.62, sd * 1.22, M.dark));
  }
  // escada lateral (lado da câmera)
  const lad = [];
  for (const x of [2.25, 2.7]) lad.push(strutGeo(new THREE.Vector3(x, 0.4, -1.32), new THREE.Vector3(x, 1.5, -1.32), 0.025));
  for (let y = 0.55; y < 1.5; y += 0.3) lad.push(strutGeo(new THREE.Vector3(2.25, y, -1.32), new THREE.Vector3(2.7, y, -1.32), 0.02));
  g.add(mesh(mergeGeometries(lad), M.steel));
  // para-lamas
  for (const x of axles.slice(0, 2)) for (const sd of [-1, 1]) {   // como na foto: para-lama branco só nos eixos dianteiros
    const f = fender(tyreR + 0.1, 0.56); f.position.set(x, tyreR, sd * track); g.add(f);
  }
  // caixas das patolas
  for (const x of DIM.outX) g.add(slab(x - 0.36, x + 0.36, 0.9, 1.38, -1.3, 1.3, M.dark));
  return g;
}

function buildWheel() {
  const { tyreR: R, tyreW: W } = DIM;
  const g = new THREE.Group();
  const prof = [];
  for (let i = 0; i <= 18; i++) { const a = (i / 18) * Math.PI; prof.push([R - 0.17 + Math.sin(a) * 0.17, -W / 2 + (1 - Math.cos(a)) * W / 2]); }
  const tyre = mesh(lathe([[R - 0.22, -W / 2], ...prof, [R - 0.22, W / 2]], 44), tyreMat); tyre.rotation.x = Math.PI / 2; g.add(tyre);
  const rimG = lathe([[0.001, 0.09], [0.1, 0.11], [0.15, 0.06], [0.3, 0.07], [0.36, 0.17], [0.4, 0.2], [0.41, -0.2], [0.001, -0.2]], 36);
  const rim = mesh(rimG, M.rim); rim.rotation.x = Math.PI / 2; g.add(rim);
  const nut = new THREE.CylinderGeometry(0.026, 0.026, 0.05, 6); nut.rotateX(Math.PI / 2);
  const nuts = [];
  for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; nuts.push(nut.clone().translate(Math.cos(a) * 0.21, Math.sin(a) * 0.21, 0.12)); }
  // furos do aro (ventilação) desenhados como pastilhas escuras
  const hole = new THREE.CylinderGeometry(0.05, 0.05, 0.02, 12); hole.rotateX(Math.PI / 2);
  const holes = [];
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 + 0.3; holes.push(hole.clone().translate(Math.cos(a) * 0.31, Math.sin(a) * 0.31, 0.075)); }
  g.add(mesh(mergeGeometries(nuts), M.chrome), mesh(mergeGeometries(holes), M.black, false));
  const cap = mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.08, 20), M.chrome); cap.rotation.x = Math.PI / 2; cap.position.z = 0.12; g.add(cap);
  return g;
}

// ------------------------------------------------------------------ patolas
function buildOutriggers() {
  const g = new THREE.Group(), legs = [];
  for (const x of DIM.outX) for (const sd of [-1, 1]) {
    const beam = new THREE.Group(); beam.position.set(x, 1.14, 0);
    beam.add(slab(-0.2, 0.2, -0.18, 0.18, 0, sd * (DIM.outReach + 0.2), M.paint));
    const jz = sd * (DIM.outReach + 0.32);
    beam.add(slab(-0.26, 0.26, -0.26, 0.6, jz - 0.26, jz + 0.26, M.paint));
    beam.add(slab(-0.27, 0.27, 0.15, 0.3, jz - 0.27, jz + 0.27, new THREE.MeshStandardMaterial({ map: zebraTex, roughness: 0.45 })));
    const piston = rod(0.11, M.chrome, 16); beam.add(piston);
    const pad = mesh(new THREE.CylinderGeometry(0.42, 0.48, 0.1, 28), M.dark); beam.add(pad);
    g.add(beam); legs.push({ beam, sd, jz, piston, pad });
  }
  return { group: g, legs };
}

// ------------------------------------------------------------------ superestrutura
function buildSuper() {
  const g = new THREE.Group(); g.position.y = DIM.deckY;
  const ring = mesh(new THREE.CylinderGeometry(1.15, 1.15, 0.28, 40), M.dark); ring.position.y = 0.14; g.add(ring);
  g.add(slab(-3.7, 1.7, 0.28, 0.66, -1.27, 1.27, M.paint));
  // contrapeso em placas
  g.add(slab(-5.0, -3.35, 0.3, 1.62, -1.24, 1.24, M.paint));
  for (const y of [0.72, 1.14]) g.add(slab(-5.02, -3.35, y - 0.02, y + 0.02, -1.25, 1.25, M.paintShade));
  const cwz = mesh(new THREE.PlaneGeometry(2.2, 1.1), new THREE.MeshStandardMaterial({ map: chevronTex, roughness: 0.45 }), false);
  cwz.position.set(-5.03, 0.96, 0); cwz.rotation.y = -Math.PI / 2; g.add(cwz);
  // casa de máquinas e guincho
  g.add(slab(-3.5, -0.6, 0.66, 1.72, -1.26, -0.12, M.paint));
  const grill = mesh(new THREE.PlaneGeometry(1.6, 0.6), new THREE.MeshStandardMaterial({ map: grilleTex, roughness: 0.6 }), false);
  grill.position.set(-2.1, 1.2, -1.265); grill.rotation.y = Math.PI; g.add(grill);
  const drum = mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.9, 28), M.dark); drum.rotation.x = Math.PI / 2; drum.position.set(-3.05, 2.05, 0); g.add(drum);
  for (const z of [-0.48, 0.48]) { const f = mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.06, 28), M.red); f.rotation.x = Math.PI / 2; f.position.set(-3.05, 2.05, z); g.add(f); }
  // apoios do pino da lança
  for (const z of [-0.52, 0.52]) g.add(slab(-2.95, -1.75, 0.66, DIM.pivot.y + 0.2, z - 0.08, z + 0.08, M.paint));
  // cabine do operador (lado direito) com vidro grande e grade no teto
  const op = new THREE.Group();
  op.add(slab(0.1, 2.05, 0.66, 2.62, 0.52, 1.36, M.paint));
  op.add(slab(2.05, 2.08, 0.9, 2.5, 0.55, 1.33, M.black));
  const fg = mesh(new THREE.PlaneGeometry(0.72, 1.5), M.glass, false); fg.position.set(2.085, 1.72, 0.94); fg.rotation.y = Math.PI / 2; op.add(fg);
  const sg = mesh(new THREE.PlaneGeometry(1.5, 1.05), M.glass, false); sg.position.set(1.15, 1.95, 1.365); op.add(sg);
  const rail = [];
  for (const [x0, x1] of [[0.2, 1.95]]) for (const z of [0.6, 1.3]) rail.push(strutGeo(new THREE.Vector3(x0, 2.9, z), new THREE.Vector3(x1, 2.9, z), 0.02));
  for (const x of [0.2, 0.8, 1.4, 1.95]) for (const z of [0.6, 1.3]) rail.push(strutGeo(new THREE.Vector3(x, 2.62, z), new THREE.Vector3(x, 2.9, z), 0.02));
  op.add(mesh(mergeGeometries(rail), M.black));
  op.add(decal(logoDecal(512, 128), 0.95, 0.24, 0.7, 1.05, 1.366, 0));
  g.add(op);
  // ponto de apoio do cilindro de levantamento
  g.add(slab(-0.3, 0.8, 0.66, 1.1, -0.4, 0.4, M.dark));
  return g;
}

// ------------------------------------------------------------------ lança
function boomShape(h, w) {
  // fundo arredondado (perfil em U), topo reto: o desenho das lanças telescópicas modernas
  const s = new THREE.Shape(), hw = w / 2, hh = h / 2, r = hw;
  s.moveTo(-hw, hh); s.lineTo(hw, hh); s.lineTo(hw, -hh + r);
  s.absarc(0, -hh + r, hw, 0, -Math.PI, true);   // meia-volta por baixo
  s.lineTo(-hw, hh);
  return s;
}
function boomSection(len, h, w) {
  const g = new THREE.ExtrudeGeometry(boomShape(h, w), { depth: len, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 1, curveSegments: 10 });
  g.rotateY(Math.PI / 2); g.computeVertexNormals();
  return g;
}

function buildJib() {
  // lança treliçada auxiliar, dobrada ao lado da seção base
  const L = 8.6, a = 0.62, parts = [];
  const C = [new THREE.Vector3(0, a / 2, 0), new THREE.Vector3(0, -a / 2, -a * 0.45), new THREE.Vector3(0, -a / 2, a * 0.45)];
  const at = (c, x, k = 1) => new THREE.Vector3(x, C[c].y * k, C[c].z * k);
  for (let c = 0; c < 3; c++) parts.push(strutGeo(at(c, 0), at(c, L, 0.55), 0.045, 8));   // banzos afunilando na ponta
  const n = 11;
  for (let i = 0; i < n; i++) {
    const x0 = (i / n) * L, x1 = ((i + 1) / n) * L, k0 = 1 - 0.45 * (i / n), k1 = 1 - 0.45 * ((i + 1) / n);
    for (let c = 0; c < 3; c++) parts.push(strutGeo(at(c, x0, k0), at((c + 1) % 3, x1, k1), 0.022));
  }
  parts.push(strutGeo(at(0, L, 0.55), new THREE.Vector3(L + 0.4, 0, 0), 0.05));
  return mesh(mergeGeometries(parts), M.paint);
}

function buildHead() {
  const g = new THREE.Group();
  // bloco da cabeça, um pouco maior que a última seção
  g.add(slab(-0.3, 1.35, -0.55, 0.52, -0.5, 0.5, M.paint));
  const nose = mesh(new THREE.CylinderGeometry(0.55, 0.55, 1.0, 24, 1, false, 0, Math.PI), M.paint);
  nose.rotation.x = Math.PI / 2; nose.rotation.z = -Math.PI / 2; nose.position.set(1.35, -0.02, 0); g.add(nose);
  // chevron nas duas laterais
  for (const sd of [-1, 1]) {
    const c = mesh(new THREE.PlaneGeometry(1.2, 0.95), new THREE.MeshStandardMaterial({ map: chevronTex, roughness: 0.45 }), false);
    c.position.set(0.55, -0.02, sd * 0.505); c.rotation.y = sd > 0 ? 0 : Math.PI; g.add(c);
  }
  // pilha de roldanas na frente (pretas) e roldanas vermelhas no topo
  const sh = new THREE.CylinderGeometry(0.46, 0.46, 0.085, 32); sh.rotateX(Math.PI / 2);
  for (const z of [-0.33, -0.17, -0.01, 0.15, 0.31]) { const s = mesh(sh, M.black); s.position.set(1.55, -0.05, z); g.add(s); }
  const rs = new THREE.CylinderGeometry(0.34, 0.34, 0.12, 28); rs.rotateX(Math.PI / 2);
  for (const z of [-0.2, 0.2]) { const s = mesh(rs, M.red); s.position.set(0.6, 0.78, z); g.add(s); }
  g.add(slab(0.2, 1.0, 0.5, 0.62, -0.32, 0.32, M.paint));
  // luz de trabalho
  g.add(slab(-0.1, 0.1, 0.52, 0.72, -0.38, -0.2, M.black));
  return g;
}

function buildBoom() {
  const pivot = new THREE.Group(); pivot.position.copy(DIM.pivot);
  const secs = [];
  let h = 1.2, w = 0.98;
  const heelX = -0.95, baseEnd = heelX + DIM.base;
  for (let i = 0; i < DIM.sections; i++) {
    const start = i === 0 ? heelX : heelX + 0.6 + i * 0.05;
    const len = i === 0 ? DIM.base : baseEnd + 0.08 * i - start;
    const holder = new THREE.Group();
    const m = mesh(boomSection(len, h, w), i % 2 ? M.paint : M.paint);
    m.position.set(start, -(1.2 - h) * 0.42, 0); holder.add(m);
    // colar no fim de cada seção (o "degrau" que se vê entre as seções)
    if (i > 0) holder.add(slab(baseEnd + 0.08 * i - 0.2, baseEnd + 0.08 * i, m.position.y - h / 2 - 0.02, m.position.y + h / 2 + 0.02, -w / 2 - 0.02, w / 2 + 0.02, M.paintShade));
    pivot.add(holder); secs.push({ holder, h, y: m.position.y, end: baseEnd + 0.08 * i });
    h -= 0.14; w -= 0.13;
  }
  const base = secs[0].holder;
  // logotipo grande na lateral da seção base (lado da câmera e o outro)
  const tex = logoDecal(1024, 220);
  for (const sd of [-1, 1]) base.add(decal(tex, 5.2, 1.12, 5.4, 0.06, sd * 0.5, sd > 0 ? 0 : Math.PI));
  // lança treliçada dobrada na lateral, com os suportes
  const jib = buildJib(); jib.position.set(3.2, -0.12, 0.92); base.add(jib);   // lado oposto à câmera: o logo fica à vista
  for (const x of [3.6, 9.2]) base.add(slab(x - 0.12, x + 0.12, -0.25, 0.05, 0.49, 0.92, M.dark));
  // pino de pé e reforço
  const pin = mesh(new THREE.CylinderGeometry(0.2, 0.2, 1.2, 20), M.steel); pin.rotation.x = Math.PI / 2; pivot.add(pin);
  // cabeça presa à última seção
  const last = secs[DIM.sections - 1];
  const head = buildHead(); head.position.set(last.end, last.y, 0); last.holder.add(head);
  const tip = new THREE.Object3D(); tip.position.set(1.62, -0.5, 0); head.add(tip);
  const heel = new THREE.Object3D(); heel.position.set(5.4, -0.62, 0); base.add(heel);
  return { pivot, secs, head, tip, heel };
}

function buildHookBlock() {
  const g = new THREE.Group();
  g.add(slab(-0.34, 0.34, -0.62, 0.3, -0.28, 0.28, M.orange));
  for (const sd of [-1, 1]) {
    const c = mesh(new THREE.PlaneGeometry(0.62, 0.42), new THREE.MeshStandardMaterial({ map: chevronTex, roughness: 0.45 }), false);
    c.position.set(0, -0.3, sd * 0.285); c.rotation.y = sd > 0 ? 0 : Math.PI; g.add(c);
  }
  const sh = rod(0.08, M.steel, 14); sh.scale.y = 0.4; sh.position.y = -0.82; g.add(sh);
  const swivel = mesh(new THREE.CylinderGeometry(0.16, 0.13, 0.18, 18), M.steel); swivel.position.y = -1.04; g.add(swivel);
  const hook = mesh(new THREE.TorusGeometry(0.24, 0.08, 12, 28, Math.PI * 1.5), M.steel);
  hook.rotation.z = Math.PI * 0.9; hook.position.set(0.04, -1.4, 0); g.add(hook);
  const latch = slab(-0.2, -0.17, -1.42, -1.16, -0.02, 0.02, M.orange); g.add(latch);
  return g;
}

// ------------------------------------------------------------------ sombra de contato
// mancha escura e macia onde a borracha e o aço encostam no chão: o que "assenta" a máquina
const blobTex = canvasTex(128, 128, (g, w, h) => {
  const grd = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
  grd.addColorStop(0, 'rgba(0,0,0,0.85)'); grd.addColorStop(0.45, 'rgba(0,0,0,0.45)'); grd.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grd; g.fillRect(0, 0, w, h);
}, { srgb: false });
function blob(w, d, x, z, opacity = 0.7) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false, opacity, color: 0x000000 }));
  m.rotation.x = -Math.PI / 2; m.position.set(x, 0.012, z); m.renderOrder = 1;
  return m;
}

// ------------------------------------------------------------------ montagem e poses
export function buildXCT80() {
  const root = new THREE.Group();
  const body = new THREE.Group(); root.add(body);
  body.add(buildCarrier());
  const outr = buildOutriggers(); body.add(outr.group);
  const sup = buildSuper(); body.add(sup);
  const boom = buildBoom(); sup.add(boom.pivot);
  const barrel = rod(0.32, M.paint, 22), piston = rod(0.2, M.chrome, 22);
  sup.add(barrel, piston);
  const LIFT_A = new THREE.Vector3(0.25, 0.78, 0);
  const wheels = DIM.axles.flatMap((x) => [-1, 1].map((sd) => {
    const w = buildWheel(); w.position.set(x, DIM.tyreR, sd * DIM.track); if (sd < 0) w.rotation.y = Math.PI;
    root.add(w); return w;
  }));
  // sombras de contato: sob cada pneu e sob o chassi inteiro
  root.add(blob(DIM.front - DIM.rear + 1.2, 3.6, (DIM.front + DIM.rear) / 2, 0, 0.55));
  for (const x of DIM.axles) for (const sd of [-1, 1]) root.add(blob(1.5, 0.95, x, sd * DIM.track, 0.9));
  // luzes laterais âmbar ao longo do chassi e mangueiras hidráulicas na lança
  for (const x of [-4.6, -2.9, -0.2, 2.6, 4.9]) for (const sd of [-1, 1]) body.add(slab(x - 0.05, x + 0.05, 1.22, 1.3, sd * 1.31, sd * 1.335, M.amber));
  const hoseGeo = mergeGeometries([0.18, 0.3].map((dz) => strutGeo(new THREE.Vector3(1.2, -0.66, -dz), new THREE.Vector3(10.8, -0.66, -dz), 0.035)));
  boom.secs[0].holder.add(mesh(hoseGeo, M.black));
  const hook = buildHookBlock();
  const beacon = slab(DIM.cab.x0 + 0.35, DIM.cab.x0 + 0.6, DIM.cab.y1, DIM.cab.y1 + 0.16, 0.7, 0.95, M.amber); body.add(beacon);

  const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3(), end = new THREE.Vector3();
  /** out, jack: 0..1 · luff (rad) · ext 0..1 · slew (rad) */
  function setPose({ out = 0, jack = 0, luff = 0, ext = 0, slew = 0 }) {
    const lift = 0.13 * jack;
    body.position.y = lift;
    for (const L of outr.legs) {
      const reach = 1.4 + (DIM.outReach - 1.4) * out;
      L.beam.position.z = L.sd * (reach - DIM.outReach);
      const padY = THREE.MathUtils.lerp(0.78 + lift, 0.05, jack);         // y do mundo
      L.pad.position.set(0, padY - 1.14 - lift, L.jz);
      tmp.set(0, -0.26, L.jz); tmp2.set(0, padY - 1.14 - lift + 0.05, L.jz);
      L.piston.visible = tmp.y - tmp2.y > 0.02; if (L.piston.visible) stretch(L.piston, tmp, tmp2);
    }
    sup.rotation.y = slew;
    boom.pivot.rotation.z = luff;
    const total = ext * DIM.secMax * (DIM.sections - 1);
    let acc = 0;
    for (let i = 1; i < DIM.sections; i++) { acc += THREE.MathUtils.clamp(total - (i - 1) * DIM.secMax, 0, DIM.secMax); boom.secs[i].holder.position.x = acc; }
    root.updateMatrixWorld(true);
    const heel = sup.worldToLocal(boom.heel.getWorldPosition(tmp.set(0, 0, 0)));
    const dir = tmp2.subVectors(heel, LIFT_A); const len = dir.length(); dir.normalize();
    end.copy(LIFT_A).addScaledVector(dir, Math.min(5.4, len - 0.5));
    stretch(barrel, LIFT_A, end);
    stretch(piston, end.clone().addScaledVector(dir, -0.35), heel);
  }
  setPose({});
  return {
    root, body, wheels, hook, beacon, boom, sup, setPose,
    headWorld: (v) => boom.tip.getWorldPosition(v),
    boomLength: (ext) => DIM.base + ext * DIM.secMax * (DIM.sections - 1),
  };
}
