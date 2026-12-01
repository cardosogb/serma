// Guindaste Sermavil (referência: XCMG XCT80, 4 eixos, frota Sermavil) e o pátio em Serra/ES.
// Tudo em código, em metros. +X é a frente do caminhão, a origem é o centro da mesa giratória no chão.
//
// A cena mostra o guindaste da Sermavil no pátio ao entardecer, movendo-se como um guindaste de
// verdade: sapatas que descem, lança que sobe num ritmo hidráulico constante, telescópio que
// estende por estágios e uma carga que balança no cabo e se acalma, porque içar carga pesada com
// precisão e segurança é exatamente o que a Sermavil vende.
import * as THREE from 'three';
import { Kit, place, lathe, canvasTex, rng } from './kit.js';
import { U } from './env.js';

// ------------------------------------------------------------------ medidas (m)
export const FRONT_X = 9.0;          // para-choque dianteiro
export const REAR_X = -5.3;          // traseira do chassi
export const AXLES = [7.3, 5.6, -1.2, -2.75];
export const TYRE_R = 0.58, TYRE_W = 0.46;
export const TRACK = 1.02;           // meia bitola (centro do pneu)
export const DECK_Y = 1.62;          // topo da plataforma do chassi
export const CAB = { x0: 6.55, x1: 9.0, y0: 1.05, y1: 3.2, hw: 1.32 };
export const OUTRIGGER_X = [4.35, -4.6];
export const OUTRIGGER_REACH = 2.9;  // quanto cada viga sai para o lado
const SUPER_Y = DECK_Y;       // base da superestrutura
export const PIVOT = new THREE.Vector3(-2.05, 2.32, 0);   // pino da lança, no referencial da superestrutura
const BOOM_HEEL = -0.9;       // quanto a lança passa para trás do pino
const BASE_LEN = 12.6;        // seção base (catálogo XCT80: lança principal 12,4 – 48 m)
const SECTIONS = 5;
const SEC_MAX = 10.2;         // curso máximo de cada telescópico
export const CONTAINER = { L: 6.06, H: 2.59, W: 2.44 };   // contêiner de 20 pés
const SLING_H = 3.1;          // do gancho ao topo do contêiner

// ------------------------------------------------------------------ cores da marca
export const BRAND = { navy: '#2e2868', navyDeep: '#1d1b3c', teal: '#41aab3', orange: '#eb6625' };

// ------------------------------------------------------------------ materiais
export const paint = new THREE.MeshPhysicalMaterial({ color: '#e6e7e4', roughness: 0.38, metalness: 0.0, clearcoat: 0.35, clearcoatRoughness: 0.3 });
export const graphite = new THREE.MeshStandardMaterial({ color: '#2c3036', roughness: 0.55, metalness: 0.35 });
export const steel = new THREE.MeshStandardMaterial({ color: '#8b9097', roughness: 0.32, metalness: 0.9 });
export const chrome = new THREE.MeshStandardMaterial({ color: '#d9dde2', roughness: 0.12, metalness: 1.0 });
export const rubber = new THREE.MeshStandardMaterial({ color: '#16171a', roughness: 0.92 });
export const rimMat = new THREE.MeshStandardMaterial({ color: '#7d838a', roughness: 0.45, metalness: 0.7 });
export const glass = new THREE.MeshPhysicalMaterial({ color: '#0e1622', roughness: 0.06, metalness: 0.2, clearcoat: 1 });
export const red = new THREE.MeshStandardMaterial({ color: '#c3262b', roughness: 0.45, metalness: 0.2 });
export const orange = new THREE.MeshStandardMaterial({ color: BRAND.orange, roughness: 0.42, metalness: 0.15 });
export const cable = new THREE.MeshStandardMaterial({ color: '#2a2a2c', roughness: 0.5, metalness: 0.8 });
export const beacon = new THREE.MeshStandardMaterial({ color: '#ffb066', emissive: BRAND.orange, emissiveIntensity: 0 });
const headlight = new THREE.MeshStandardMaterial({ color: '#fff8ea', emissive: '#fff1d6', emissiveIntensity: 0.6 });

// faixas zebradas vermelho/branco (cabeça da lança e lateral do chassi)
const zebraTex = canvasTex(256, 64, (g, w, h) => {
  g.fillStyle = '#f4f4f1'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#c3262b';
  for (let x = -h; x < w + h; x += 48) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + 24, h); g.lineTo(x + 24 + h, 0); g.lineTo(x + h, 0); g.fill(); }
}, { repeat: [1, 1] });
zebraTex.wrapS = THREE.RepeatWrapping;
const zebra = new THREE.MeshStandardMaterial({ map: zebraTex, roughness: 0.45 });

// ------------------------------------------------------------------ logotipo (svg -> canvas)
// O logo original é desenhado numa textura assim que carrega; até lá fica um wordmark em texto.
const SVG_CACHE = {};
export function logoDecal(w, h, { dark = true, pad = 0.04 } = {}) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const g = c.getContext('2d');
  const drawText = () => {
    g.clearRect(0, 0, w, h);
    g.fillStyle = dark ? BRAND.navy : '#ffffff';
    g.font = `800 ${Math.round(h * 0.62)}px "Exo 2 Variable", "Exo 2", sans-serif`;
    g.textBaseline = 'middle';
    g.fillText('SERMAVIL', w * pad, h * 0.54);
    tex.needsUpdate = true;
  };
  drawText();
  // O SVG do logo traz a frase "LOCAÇÃO DE GUINDASTE E TRANSPORTE" como <text> em Exo 2; dentro de uma
  // imagem o navegador não carrega fontes externas e ela sai em outra fonte, larga e cortada. Então o
  // texto é retirado do SVG e a frase é desenhada aqui com a Exo 2 do site, ajustada à largura do nome.
  const url = dark ? '/brand/logo.svg' : '/brand/logo-branco.svg';
  (SVG_CACHE[url] ||= fetch(url).then((r) => r.text())).then(async (svg) => {
    const m = /<text[^>]*transform="translate\(([\d.]+) ([\d.]+)\)"[^>]*fill="([^"]+)"[^>]*>[\s\S]*?<\/text>/.exec(svg);
    const clean = svg.replace(/<text[\s\S]*?<\/text>/g, '');
    const vb = /viewBox="([\d.\s-]+)"/.exec(svg)?.[1].trim().split(/\s+/).map(Number) || [0, 0, 339, 87];
    const img = new Image();
    img.src = URL.createObjectURL(new Blob([clean], { type: 'image/svg+xml' }));
    await img.decode().catch(() => {});
    if (!img.naturalWidth) return;
    await document.fonts?.load('400 20px "Exo 2 Variable"').catch(() => {});
    const iw = vb[2], ih = vb[3];
    const k = Math.min((w * (1 - 2 * pad)) / iw, (h * 0.92) / ih), ox = w * pad, oy = (h - ih * k) / 2;
    g.clearRect(0, 0, w, h);
    g.drawImage(img, ox, oy, iw * k, ih * k);
    if (m) {
      const tx = Number(m[1]), ty = Number(m[2]), target = (iw - tx - 1) * k;
      g.fillStyle = m[3]; g.textBaseline = 'alphabetic';
      let fs = 14 * k;
      g.font = `500 ${fs}px "Exo 2 Variable", "Exo 2", sans-serif`;
      const tw = g.measureText('LOCAÇÃO DE GUINDASTE E TRANSPORTE').width;
      if ('letterSpacing' in g && tw < target) g.letterSpacing = `${(target - tw) / 32}px`;   // espaçamento como no logo original
      else if (tw > target) { fs *= target / tw; g.font = `500 ${fs}px "Exo 2 Variable", "Exo 2", sans-serif`; }
      g.fillText('LOCAÇÃO DE GUINDASTE E TRANSPORTE', ox + tx * k, oy + ty * k);
      if ('letterSpacing' in g) g.letterSpacing = '0px';
    }
    tex.needsUpdate = true;
  });
  return tex;
}

export function decal(tex, w, h) {
  const m = new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.35, polygonOffset: true, polygonOffsetFactor: -2 });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
  mesh.userData.noAO = true;
  return mesh;
}

// ------------------------------------------------------------------ geometrias auxiliares
function box(w, h, d, mat, x, y, z, { cast = true, receive = true } = {}) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = receive;
  return m;
}
// caixa entre dois x, dois y e dois z (mais fácil de ler com as medidas da ficha)
export function slab(x0, x1, y0, y1, z0, z1, mat, opts) {
  return box(x1 - x0, y1 - y0, z1 - z0, mat, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, opts);
}
// seção da lança: retângulo de cantos arredondados extrudado ao longo de +X
function boomSectionGeo(len, h, w, r) {
  const s = new THREE.Shape();
  const hw = w / 2, hh = h / 2;
  s.moveTo(-hw + r, -hh); s.lineTo(hw - r, -hh); s.quadraticCurveTo(hw, -hh, hw, -hh + r);
  s.lineTo(hw, hh - r * 1.6); s.quadraticCurveTo(hw, hh, hw - r * 1.6, hh);
  s.lineTo(-hw + r * 1.6, hh); s.quadraticCurveTo(-hw, hh, -hw, hh - r * 1.6);
  s.lineTo(-hw, -hh + r); s.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
  const g = new THREE.ExtrudeGeometry(s, { depth: len, bevelEnabled: false, curveSegments: 4 });
  g.rotateY(Math.PI / 2);   // extrusão em +Z -> +X ; a forma fica no plano YZ
  g.computeVertexNormals();
  return g;
}
const _up = new THREE.Vector3(0, 1, 0), _d = new THREE.Vector3(), _q = new THREE.Quaternion();
// cilindro unitário (altura 1, eixo Y) posicionado entre a e b
export function stretch(mesh, a, b) {
  _d.subVectors(b, a);
  const len = _d.length();
  mesh.position.copy(a).addScaledVector(_d, 0.5);
  mesh.quaternion.copy(_q.setFromUnitVectors(_up, _d.multiplyScalar(1 / (len || 1))));
  mesh.scale.set(1, len, 1);
}
export function rod(radius, mat, seg = 10) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, 1, seg, 1), mat);
  m.castShadow = true;
  return m;
}

// ------------------------------------------------------------------ chassi (carrier)
export function buildCarrier() {
  const g = new THREE.Group();
  // longarinas e plataforma
  g.add(slab(REAR_X, FRONT_X - 0.25, 0.95, 1.45, -0.62, 0.62, graphite));
  g.add(slab(REAR_X, CAB.x0 - 0.05, 1.42, DECK_Y, -1.36, 1.36, paint));
  // faixa zebrada na borda da plataforma
  const zb = zebra.clone(); zb.map = zebraTex.clone(); zb.map.repeat.set(26, 1); zb.map.needsUpdate = true;
  for (const s of [-1, 1]) {
    const strip = new THREE.Mesh(new THREE.PlaneGeometry(CAB.x0 - REAR_X - 0.1, 0.16), zb);
    strip.position.set((REAR_X + CAB.x0) / 2, 1.52, s * 1.365); strip.rotation.y = s > 0 ? 0 : Math.PI;
    g.add(strip);
  }
  // caixas laterais (tanques, caixas de ferramentas), em grafite com tampas brancas
  for (const s of [-1, 1]) {
    g.add(slab(0.4, 3.9, 0.82, 1.4, s * 0.66, s * 1.3, paint));
    g.add(slab(-4.6, -3.4, 0.85, 1.4, s * 0.66, s * 1.28, graphite));
  }
  // cabine do motorista: perfil lateral extrudado na largura
  const prof = new THREE.Shape();
  prof.moveTo(CAB.x0, CAB.y0); prof.lineTo(CAB.x1, CAB.y0); prof.lineTo(CAB.x1 + 0.05, 2.05);
  prof.lineTo(CAB.x1 - 0.18, 3.02); prof.quadraticCurveTo(CAB.x1 - 0.3, CAB.y1, CAB.x1 - 0.55, CAB.y1);
  prof.lineTo(CAB.x0, CAB.y1); prof.lineTo(CAB.x0, CAB.y0);
  const cabGeo = new THREE.ExtrudeGeometry(prof, { depth: CAB.hw * 2, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 2 });
  cabGeo.translate(0, 0, -CAB.hw);
  const cab = new THREE.Mesh(cabGeo, paint); cab.castShadow = cab.receiveShadow = true; g.add(cab);
  // para-brisa inclinado
  const ws = new THREE.Mesh(new THREE.PlaneGeometry(CAB.hw * 1.82, 0.98), glass);
  ws.position.set(CAB.x1 + 0.0, 2.55, 0);
  ws.rotation.set(0, Math.PI / 2, 0); ws.rotateX(-0.23);
  g.add(ws);
  // janelas laterais e para-choque, faróis
  for (const s of [-1, 1]) {
    const win = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 0.85), glass);
    win.position.set(CAB.x1 - 0.95, 2.55, s * (CAB.hw + 0.055)); win.rotation.y = s > 0 ? 0 : Math.PI; g.add(win);
    const hl = slab(CAB.x1 + 0.04, CAB.x1 + 0.1, 1.42, 1.62, s * 0.78, s * 1.18, headlight, { cast: false });
    g.add(hl);
  }
  g.add(slab(CAB.x1 - 0.05, CAB.x1 + 0.2, 0.55, 1.05, -1.3, 1.3, graphite));
  for (const s of [-1, 1]) {
    g.add(slab(CAB.x1 - 0.35, CAB.x1 - 0.3, 2.35, 2.4, s * CAB.hw, s * (CAB.hw + 0.38), graphite));
    g.add(slab(CAB.x1 - 0.42, CAB.x1 - 0.32, 1.95, 2.55, s * (CAB.hw + 0.3), s * (CAB.hw + 0.44), graphite));
  }
  // cavalete onde a lança apoia em viagem
  g.add(slab(CAB.x0 - 0.45, CAB.x0 - 0.2, DECK_Y, 3.36, -0.5, -0.38, graphite));
  g.add(slab(CAB.x0 - 0.45, CAB.x0 - 0.2, DECK_Y, 3.36, 0.38, 0.5, graphite));
  g.add(slab(CAB.x0 - 0.5, CAB.x0 - 0.15, 3.3, 3.42, -0.55, 0.55, graphite));
  g.add(slab(CAB.x1 + 0.02, CAB.x1 + 0.08, 1.12, 1.36, -0.55, 0.55, graphite));   // grade
  // logotipo na porta e na grade
  const doorTex = logoDecal(512, 128);
  for (const s of [-1, 1]) {
    const d = decal(doorTex, 1.6, 0.4);
    d.position.set(CAB.x0 + 0.95, 1.55, s * (CAB.hw + 0.056)); d.rotation.y = s > 0 ? 0 : Math.PI; g.add(d);
  }
  const front = decal(logoDecal(512, 128), 1.3, 0.32);
  front.position.set(CAB.x1 + 0.12, 1.86, 0); front.rotation.y = Math.PI / 2; g.add(front);
  // giroflex laranja no teto da cabine (a única luz que pisca em cena)
  const bk = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.16, 16), beacon);
  bk.position.set(CAB.x0 + 0.5, CAB.y1 + 0.1, 0.9); g.add(bk);
  return g;
}

function buildWheels(group) {
  // pneu: perfil girado (lathe) em torno do eixo; aro metálico separado
  const tyreP = [];
  for (let i = 0; i <= 16; i++) {
    const a = (i / 16) * Math.PI;
    tyreP.push([TYRE_R - 0.16 + Math.sin(a) * 0.16, -TYRE_W / 2 + (1 - Math.cos(a)) * TYRE_W / 2]);
  }
  const tyreGeo = lathe([[TYRE_R - 0.2, -TYRE_W / 2], ...tyreP, [TYRE_R - 0.2, TYRE_W / 2]], 40);
  tyreGeo.rotateX(Math.PI / 2);
  const rimGeo = lathe([[0.001, 0.1], [0.12, 0.12], [0.16, 0.08], [0.33, 0.09], [0.36, 0.14], [0.38, 0.14], [0.38, -0.14], [0.001, -0.14]], 32);
  rimGeo.rotateX(Math.PI / 2);
  const kit = new Kit().def('tyre', tyreGeo, rubber).def('rim', rimGeo, rimMat);
  for (const x of AXLES) for (const s of [-1, 1]) {
    const m = new THREE.Matrix4().makeTranslation(x, TYRE_R, s * TRACK);
    kit.add('tyre', m); kit.add('rim', s > 0 ? m.clone() : m.clone().multiply(new THREE.Matrix4().makeRotationY(Math.PI)));
  }
  return kit.build(group);
}

// ------------------------------------------------------------------ patolas (outriggers)
export function buildOutriggers() {
  const legs = [];
  const g = new THREE.Group();
  for (const x of OUTRIGGER_X) {
    g.add(slab(x - 0.35, x + 0.35, 0.95, 1.4, -1.32, 1.32, graphite));   // caixa da viga
    for (const s of [-1, 1]) {
      const beam = new THREE.Group();
      beam.position.set(x, 1.17, 0);
      const arm = slab(-0.2, 0.2, -0.17, 0.17, 0, s * (OUTRIGGER_REACH + 0.25), paint);
      beam.add(arm);
      const jackBody = slab(-0.24, 0.24, -0.25, 0.55, s * (OUTRIGGER_REACH + 0.05), s * (OUTRIGGER_REACH + 0.5), paint);
      beam.add(jackBody);
      const jz = s * (OUTRIGGER_REACH + 0.275);
      const piston = rod(0.11, chrome, 16); beam.add(piston);
      const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.46, 0.09, 24), graphite);
      pad.castShadow = pad.receiveShadow = true; beam.add(pad);
      g.add(beam);
      legs.push({ beam, s, piston, pad, jz });
    }
  }
  return { group: g, legs };
}

// ------------------------------------------------------------------ superestrutura e lança
export function buildSuper() {
  const g = new THREE.Group();
  g.position.y = SUPER_Y;
  const ringM = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, 0.26, 40), graphite);
  ringM.position.y = 0.13; g.add(ringM);
  g.add(slab(-3.5, 1.9, 0.26, 0.62, -1.28, 1.28, paint));
  // contrapeso
  g.add(slab(-4.75, -3.0, 0.3, 1.75, -1.25, 1.25, paint));
  const cw = slab(-4.78, -4.74, 0.45, 1.6, -1.1, 1.1, zebra); g.add(cw);
  // casa de máquinas e guincho
  g.add(slab(-3.3, -0.4, 0.62, 1.72, -1.28, -0.05, paint));
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.9, 24), graphite);
  drum.rotation.x = Math.PI / 2; drum.position.set(-2.9, 2.05, 0); drum.castShadow = true; g.add(drum);
  for (const z of [-0.48, 0.48]) {
    const flange = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.06, 24), red);
    flange.rotation.x = Math.PI / 2; flange.position.set(-2.9, 2.05, z); g.add(flange);
  }
  // suportes do pino da lança
  for (const z of [-0.5, 0.5]) g.add(slab(-2.6, -1.4, 0.62, 2.55, z - 0.07, z + 0.07, paint));
  // cabine do operador (lado direito da lança)
  const op = new THREE.Group();
  op.add(slab(0.0, 2.05, 0.62, 2.5, 0.6, 1.36, paint));
  const opGlass = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 1.4), glass);
  opGlass.position.set(2.06, 1.66, 0.98); opGlass.rotation.y = Math.PI / 2; op.add(opGlass);
  const opSide = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.9), glass);
  opSide.position.set(1.2, 1.85, 1.365); op.add(opSide);
  const opLogo = decal(logoDecal(512, 128), 1.15, 0.29);
  opLogo.position.set(0.68, 1.0, 1.366); op.add(opLogo);
  g.add(op);
  // âncora do cilindro de levantamento
  g.add(slab(-0.3, 0.7, 0.62, 1.0, -0.3, 0.3, graphite));
  return g;
}

export function buildBoom() {
  const pivot = new THREE.Group();          // gira em Z (ângulo de levantamento)
  pivot.position.copy(PIVOT);
  const secs = [];
  let h = 1.12, w = 0.9;
  for (let i = 0; i < SECTIONS; i++) {
    const start = i === 0 ? BOOM_HEEL : BOOM_HEEL + 0.55 + i * 0.05;
    const len = i === 0 ? BASE_LEN : (BOOM_HEEL + BASE_LEN) + 0.07 * i - start;
    const geo = boomSectionGeo(len, h, w, 0.12);
    const m = new THREE.Mesh(geo, paint);
    m.castShadow = m.receiveShadow = true;
    const holder = new THREE.Group();
    holder.add(m);
    m.position.x = start;
    m.position.y = -(1.12 - h) * 0.45;   // seções internas apoiadas por baixo
    pivot.add(holder);
    secs.push({ holder, mesh: m, len, start: m.position.x });
    h -= 0.13; w -= 0.12;
  }
  // logotipo nas laterais da seção base
  const tex = logoDecal(1024, 220);
  for (const s of [-1, 1]) {
    const d = decal(tex, 6.6, 1.42 * 0.55);
    d.position.set(5.3, 0.02, s * 0.452); d.rotation.y = s > 0 ? 0 : Math.PI;
    secs[0].holder.add(d);
  }
  // cabeça da lança: presa à última seção
  const head = new THREE.Group();
  const last = secs[SECTIONS - 1];
  head.position.x = last.start + last.len;
  head.position.y = last.mesh.position.y;
  last.holder.add(head);
  head.add(slab(-0.25, 0.95, -0.42, 0.5, -0.36, 0.36, paint));
  for (const s of [-1, 1]) {
    const zb = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 0.85), zebra);
    zb.position.set(0.37, 0.04, s * 0.362); zb.rotation.y = s > 0 ? 0 : Math.PI; head.add(zb);
  }
  const sheaveGeo = new THREE.CylinderGeometry(0.33, 0.33, 0.08, 28);
  sheaveGeo.rotateX(Math.PI / 2);
  for (const z of [-0.22, -0.08, 0.08, 0.22]) {
    const sh = new THREE.Mesh(sheaveGeo, red); sh.position.set(0.95, -0.12, z); sh.castShadow = true; head.add(sh);
  }
  const tip = new THREE.Object3D(); tip.position.set(1.32, -0.15, 0); head.add(tip);      // onde o cabo desce
  const top = new THREE.Object3D(); top.position.set(0.9, 0.32, 0); head.add(top);        // onde o cabo chega por cima
  const heel = new THREE.Object3D(); heel.position.set(5.6, -0.56, 0); secs[0].holder.add(heel);   // ponto do cilindro
  return { pivot, secs, head, tip, top, heel };
}

// ------------------------------------------------------------------ moitão, gancho, contêiner
export function buildHook() {
  const g = new THREE.Group();
  const block = slab(-0.32, 0.32, -0.55, 0.35, -0.26, 0.26, orange); g.add(block);
  for (const s of [-1, 1]) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.36), zebra);
    p.position.set(0, -0.32, s * 0.262); p.rotation.y = s > 0 ? 0 : Math.PI; g.add(p);
  }
  const shank = rod(0.07, steel, 12); shank.scale.y = 0.5; shank.position.y = -0.8; g.add(shank);
  const hook = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.065, 10, 24, Math.PI * 1.45), steel);
  hook.rotation.z = Math.PI * 0.95; hook.position.y = -1.22; hook.castShadow = true; g.add(hook);
  return g;   // origem = centro do moitão; o olhal do gancho fica em y -1.3
}

const containerTex = canvasTex(1024, 512, (g, w, h) => {
  // chapa corrugada azul-marinho com o nome em branco
  g.fillStyle = BRAND.navy; g.fillRect(0, 0, w, h);
  for (let x = 0; x < w; x += 16) {
    const grd = g.createLinearGradient(x, 0, x + 16, 0);
    grd.addColorStop(0, 'rgba(255,255,255,0.07)'); grd.addColorStop(0.5, 'rgba(0,0,0,0.18)'); grd.addColorStop(1, 'rgba(255,255,255,0.07)');
    g.fillStyle = grd; g.fillRect(x, 0, 16, h);
  }
  g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(0, 0, w, 18); g.fillRect(0, h - 18, w, 18);
});
const containerLogo = logoDecal(1024, 256, { dark: false });

function buildContainer() {
  const { L, H, W } = CONTAINER;
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ map: containerTex, roughness: 0.55, metalness: 0.35 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(L, H, W), mat);
  body.position.y = H / 2; body.castShadow = body.receiveShadow = true; g.add(body);
  for (const s of [-1, 1]) {
    const d = decal(containerLogo, 3.6, 0.9);
    d.position.set(0, H * 0.55, s * (W / 2 + 0.012)); d.rotation.y = s > 0 ? 0 : Math.PI; g.add(d);
  }
  // cantoneiras
  const kit = new Kit().def('corner', new THREE.BoxGeometry(0.18, 0.12, 0.18), graphite);
  for (const x of [-1, 1]) for (const y of [0, 1]) for (const z of [-1, 1]) kit.add('corner', place(x * (L / 2 - 0.08), 0.06 + y * (H - 0.12), z * (W / 2 - 0.08)));
  kit.build(g);
  return g;
}

// ------------------------------------------------------------------ pátio
const concreteTex = canvasTex(1024, 1024, (g, w, h) => {
  const r = rng(5);
  g.fillStyle = '#a49d92'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 9000; i++) {
    g.fillStyle = ['#968f84', '#b3ab9f', '#8b857a', '#bdb5a8'][(r() * 4) | 0];
    g.globalAlpha = 0.05 + r() * 0.08;
    g.beginPath(); g.arc(r() * w, r() * h, 1 + r() * 14, 0, Math.PI * 2); g.fill();
  }
  g.globalAlpha = 0.35; g.strokeStyle = '#6f6a62'; g.lineWidth = 2;
  for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(0, (i * h) / 4); g.lineTo(w, (i * h) / 4); g.stroke(); g.beginPath(); g.moveTo((i * w) / 4, 0); g.lineTo((i * w) / 4, h); g.stroke(); }
  g.globalAlpha = 1;
}, { repeat: [10, 10] });
const grassTex = canvasTex(512, 512, (g, w, h) => {
  const r = rng(9);
  g.fillStyle = '#7a7a4a'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 7000; i++) {
    g.fillStyle = ['#6d7043', '#878552', '#5f663a', '#93895a'][(r() * 4) | 0];
    g.globalAlpha = 0.08 + r() * 0.1;
    g.beginPath(); g.arc(r() * w, r() * h, 1 + r() * 9, 0, Math.PI * 2); g.fill();
  }
  g.globalAlpha = 1;
}, { repeat: [120, 120] });

function buildYard(group, rand) {
  const ground = new THREE.Mesh(new THREE.CircleGeometry(900, 64), new THREE.MeshStandardMaterial({ map: grassTex, roughness: 0.97 }));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; group.add(ground);
  const pad = new THREE.Mesh(new THREE.PlaneGeometry(130, 120), new THREE.MeshStandardMaterial({ map: concreteTex, roughness: 0.92 }));
  pad.rotation.x = -Math.PI / 2; pad.position.set(-2, 0.015, -12); pad.receiveShadow = true; group.add(pad);
  const kerb = new THREE.Mesh(new THREE.BoxGeometry(130.6, 0.12, 120.6), new THREE.MeshStandardMaterial({ color: '#8f887c', roughness: 0.9 }));
  kerb.position.set(-2, 0.0, -12); kerb.receiveShadow = true; group.add(kerb);

  // faixas de sinalização no piso (área de içamento)
  const lineMat = new THREE.MeshStandardMaterial({ color: '#e7c14a', roughness: 0.8 });
  const lines = new Kit().def('line', new THREE.BoxGeometry(1, 0.02, 0.18), lineMat, { cast: false });
  const ring = 15;
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * Math.PI * 2;
    if (i % 2) continue;
    lines.add('line', place(Math.cos(a) * ring, 0.01, Math.sin(a) * ring, -a + Math.PI / 2, 2.2, 1, 1));
  }
  lines.build(group);

  // galpão da Sermavil: branco com faixa azul na base (como na fachada real)
  const white = new THREE.MeshStandardMaterial({ color: '#efede8', roughness: 0.8 });
  const blue = new THREE.MeshStandardMaterial({ color: '#2f5fa8', roughness: 0.7 });
  const roofMat = new THREE.MeshStandardMaterial({ color: '#8d949c', roughness: 0.5, metalness: 0.6 });
  const shed = (x0, x1, z0, z1, h) => {
    group.add(slab(x0, x1, 0, h, z0, z1, white));
    group.add(slab(x0 - 0.02, x1 + 0.02, 0, 1.3, z0 - 0.02, z1 + 0.02, blue));
    const roof = slab(x0 - 0.6, x1 + 0.6, h, h + 0.35, z0 - 0.6, z1 + 0.6, roofMat); group.add(roof);
    // janelas em fita
    const win = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0 - 4, 1.1), glass);
    win.position.set((x0 + x1) / 2, h - 2.2, z1 + 0.02); group.add(win);
  };
  shed(-48, -6, -58, -38, 11);
  shed(6, 40, -62, -44, 9);
  // logo no galpão
  const sign = decal(logoDecal(1024, 256), 14, 3.5);
  sign.position.set(-27, 7.6, -37.97); group.add(sign);

  // pilhas de contêineres ao fundo
  const cKit = new Kit().def('c', new THREE.BoxGeometry(6.06, 2.59, 2.44), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.6, metalness: 0.3 }));
  const cols = [BRAND.navy, BRAND.teal, '#8a8f96', BRAND.orange, '#3d4b5c'].map((c) => new THREE.Color(c));
  for (let row = 0; row < 5; row++) for (let lvl = 0; lvl < 3; lvl++) {
    if (rand() < 0.25 * lvl) continue;
    cKit.add('c', place(30 + row * 0.2, 1.3 + lvl * 2.6, -8 - row * 2.6, Math.PI / 2 + (rand() - 0.5) * 0.02), cols[(rand() * cols.length) | 0]);
  }
  for (let row = 0; row < 4; row++) for (let lvl = 0; lvl < 2; lvl++)
    cKit.add('c', place(-24 - row * 2.7, 1.3 + lvl * 2.6, 14, Math.PI / 2), cols[(rand() * cols.length) | 0]);
  cKit.build(group);

  // postes de iluminação
  const post = lathe([[0.001, 0], [0.22, 0], [0.18, 0.4], [0.12, 0.5], [0.09, 14], [0.001, 14]], 10);
  const lamps = new Kit().def('post', post, graphite).def('head', new THREE.BoxGeometry(1.2, 0.25, 0.6), graphite);
  for (const [x, z] of [[-20, -30], [20, -30], [-36, 6], [38, 10], [12, 34]]) {
    lamps.add('post', place(x, 0, z)); lamps.add('head', place(x, 14, z, Math.atan2(-x, -z)));
  }
  lamps.build(group);

  // palmeiras (o pátio real é cercado delas) e árvores de copa larga
  const trunkGeo = lathe([[0.001, 0], [0.32, 0], [0.24, 0.6], [0.19, 4], [0.17, 8], [0.001, 8.1]], 10);
  const frondGeo = new THREE.PlaneGeometry(0.9, 4.2, 1, 6);
  frondGeo.translate(0, 2.1, 0);
  const fp = frondGeo.attributes.position;
  for (let i = 0; i < fp.count; i++) { const y = fp.getY(i); fp.setZ(i, -Math.pow(y / 4.2, 2) * 1.8); fp.setX(i, fp.getX(i) * Math.sin(Math.PI * Math.min(y / 4.2 + 0.08, 1))); }
  frondGeo.computeVertexNormals();
  const leafMat = new THREE.MeshStandardMaterial({ color: '#56743a', roughness: 0.85, side: THREE.DoubleSide });
  const sway = `
    vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
    float ph = dot(wp.xz, vec2(0.13, 0.17));
    transformed.x += sin(uTime * 1.3 + ph) * 0.05 * uWind * position.y;
    transformed.z += cos(uTime * 1.1 + ph * 1.3) * 0.04 * uWind * position.y;`;
  const patch = (sh) => {
    Object.assign(sh.uniforms, { uTime: U.uTime, uWind: U.uWind });
    sh.vertexShader = 'uniform float uTime, uWind;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>' + sway);
  };
  leafMat.onBeforeCompile = patch;
  const leafDepth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  leafDepth.onBeforeCompile = patch;
  const blobMat = new THREE.MeshStandardMaterial({ color: '#4c6b2d', roughness: 0.9, flatShading: true });
  blobMat.onBeforeCompile = patch;
  const kit = new Kit()
    .def('trunk', trunkGeo, new THREE.MeshStandardMaterial({ color: '#6f6252', roughness: 0.95 }))
    .def('frond', frondGeo, leafMat, { depth: leafDepth })
    .def('blob', new THREE.IcosahedronGeometry(1, 2), blobMat, { depth: leafDepth });
  const greens = ['#4f6e2c', '#5d7a33', '#46632a', '#6a8540'].map((c) => new THREE.Color(c));
  const tmpM = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), tmpE = new THREE.Euler();
  const palm = (x, z, s) => {
    kit.add('trunk', place(x, 0, z, rand() * 6, s, s, s));
    const n = 14;
    for (let k = 0; k < n; k++) {
      const yaw = (k / n) * Math.PI * 2 + rand() * 0.3, pitch = 0.9 + rand() * 0.6;
      tmpE.set(-pitch, yaw, 0, 'YXZ'); tmpQ.setFromEuler(tmpE);
      tmpM.compose(new THREE.Vector3(x, 8 * s, z), tmpQ, new THREE.Vector3(s, s * (0.85 + rand() * 0.3), s));
      kit.add('frond', tmpM.clone(), greens[(rand() * 4) | 0]);
    }
  };
  const clear = (x, z) => Math.hypot(x, z) < 26;
  for (const [x, z] of [[-52, -32], [-8, -34], [4, -40], [44, -38], [-40, 22], [46, 22], [-62, 0], [58, -12]]) palm(x, z, 0.9 + rand() * 0.35);
  for (let i = 0; i < 70; i++) {
    const a = rand() * Math.PI * 2, d = 70 + rand() * 90;
    const x = Math.sin(a) * d, z = Math.cos(a) * d;
    if (clear(x, z)) continue;
    if (rand() < 0.35) { palm(x, z, 1 + rand() * 0.4); continue; }
    const s = 1.6 + rand() * 1.4;
    kit.add('trunk', place(x, 0, z, 0, s * 0.8, s * 0.5, s * 0.8));
    for (let k = 0; k < 5; k++) {
      const ox = (rand() - 0.5) * 2.6 * s, oz = (rand() - 0.5) * 2.6 * s, oy = (2.8 + rand() * 1.6) * s, ls = (1.4 + rand() * 1.1) * s;
      kit.add('blob', place(x + ox, oy, z + oz, rand() * 6.28, ls, ls * 0.8, ls), greens[(rand() * 4) | 0]);
    }
  }
  kit.build(group);
}

// ------------------------------------------------------------------ coreografia
const smooth = (a, b, x) => { const t = THREE.MathUtils.clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
// rampa hidráulica: acelera e desacelera devagar, sem "quique"
const hyd = (a, b, x) => { const t = THREE.MathUtils.clamp((x - a) / (b - a), 0, 1); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };

// estado do guindaste em função do progresso p (0..1)
export const POSE = {
  attach: 0.66,             // gancho engata no contêiner
  luffUp: THREE.MathUtils.degToRad(64),
  slewPick: THREE.MathUtils.degToRad(72),
  slewEnd: THREE.MathUtils.degToRad(18),
  extPick: 0.52,            // fração do curso total na coleta
  extEnd: 0.62,
};
export function poseAt(p) {
  const out = hyd(0.02, 0.16, p);                         // vigas das patolas saem
  const jack = hyd(0.12, 0.22, p);                        // sapatas descem e o chassi sobe
  const luff = POSE.luffUp * hyd(0.2, 0.42, p) - THREE.MathUtils.degToRad(2) * (1 - hyd(0.2, 0.42, p));
  const ext = POSE.extPick * hyd(0.34, 0.52, p) + (POSE.extEnd - POSE.extPick) * hyd(0.7, 0.86, p);
  const slew = POSE.slewPick * hyd(0.44, 0.6, p) + (POSE.slewEnd - POSE.slewPick) * hyd(0.74, 0.92, p);
  return { out, jack, luff, ext, slew, p };
}

// ------------------------------------------------------------------ montagem
export function buildCrane() {
  const group = new THREE.Group();
  const rand = rng(1988);   // ano de fundação da Sermavil
  buildYard(group, rand);

  const crane = new THREE.Group(); group.add(crane);
  const body = new THREE.Group(); crane.add(body);         // tudo que sobe quando as sapatas apoiam
  body.add(buildCarrier());
  buildWheels(body);
  const outriggers = buildOutriggers(); body.add(outriggers.group);
  const sup = buildSuper(); body.add(sup);
  const boom = buildBoom(); sup.add(boom.pivot);

  // cilindro de levantamento (corpo + haste), no referencial da superestrutura
  const luffCyl = { barrel: rod(0.21, paint, 16), rod: rod(0.13, chrome, 16) };
  sup.add(luffCyl.barrel, luffCyl.rod);
  const LIFT_A = new THREE.Vector3(0.2, 0.75, 0);

  // cabos, moitão e contêiner ficam em coordenadas do mundo
  const ropeA = rod(0.022, cable, 6), ropeB = rod(0.022, cable, 6), ropeTop = rod(0.022, cable, 6);
  group.add(ropeA, ropeB, ropeTop);
  const hook = buildHook(); group.add(hook);
  const box = buildContainer(); group.add(box);
  const slings = [0, 1, 2, 3].map(() => { const r = rod(0.018, new THREE.MeshStandardMaterial({ color: BRAND.orange, roughness: 0.7 }), 5); group.add(r); return r; });

  // posição do contêiner no chão: exatamente sob a cabeça da lança na pose de coleta
  const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3(), headW = new THREE.Vector3(), topW = new THREE.Vector3(), winchW = new THREE.Vector3();
  function applyPose(s) {
    // patolas
    for (const L of outriggers.legs) {
      L.beam.position.z = 0;
      L.beam.children[0].scale.z = 1;
      const reach = 1.35 + (OUTRIGGER_REACH - 1.35) * s.out;
      L.beam.position.z = L.s * (reach - OUTRIGGER_REACH);
    }
    const lift = 0.14 * s.jack;
    body.position.y = lift;
    for (const L of outriggers.legs) {
      const beamBottom = 1.17 - 0.25 + lift;              // y do mundo do fundo do macaco
      const padY = THREE.MathUtils.lerp(0.62 + lift, 0.045, s.jack);
      L.pad.position.set(0, padY - 1.17 - lift, L.jz);
      tmp.set(0, -0.25, L.jz); tmp2.set(0, padY - 1.17 - lift + 0.04, L.jz);
      if (tmp.y - tmp2.y > 0.02) { stretch(L.piston, tmp, tmp2); L.piston.visible = true; } else L.piston.visible = false;
      void beamBottom;
    }
    // giro e levantamento
    sup.rotation.y = s.slew;
    boom.pivot.rotation.z = s.luff;
    // telescópio por estágios: cada seção só sai depois da anterior (sequência real de telescopagem)
    const total = s.ext * SEC_MAX * (SECTIONS - 1);
    let acc = 0;
    for (let i = 1; i < SECTIONS; i++) {
      const d = THREE.MathUtils.clamp(total - (i - 1) * SEC_MAX, 0, SEC_MAX);
      acc += d;
      boom.secs[i].holder.position.x = acc;
    }
    // cilindro: de LIFT_A (superestrutura) ao ponto na lança
    crane.updateMatrixWorld(true);
    const heel = sup.worldToLocal(boom.heel.getWorldPosition(tmp.clone()));
    const dir = tmp2.subVectors(heel, LIFT_A); const len = dir.length(); dir.normalize();
    const barrelEnd = LIFT_A.clone().addScaledVector(dir, Math.min(4.3, len - 0.4));
    stretch(luffCyl.barrel, LIFT_A, barrelEnd);
    stretch(luffCyl.rod, barrelEnd.clone().addScaledVector(dir, -0.3), heel);
    boom.tip.getWorldPosition(headW);
    boom.top.getWorldPosition(topW);
    winchW.set(-2.9, 2.4, 0).applyMatrix4(sup.matrixWorld);
  }

  // pose de coleta para posicionar o contêiner
  applyPose(poseAt(POSE.attach));
  const pickHead = headW.clone();
  const boxHome = new THREE.Vector3(pickHead.x, 0, pickHead.z);
  box.position.copy(boxHome); box.rotation.y = POSE.slewPick;
  const hookRestY = CONTAINER.H + SLING_H + 1.3;          // centro do moitão engatado, contêiner no chão

  // física do gancho: pêndulo com cabo rígido (Verlet), integrado em passos fixos
  const hookPos = new THREE.Vector3(), hookPrev = new THREE.Vector3();
  let ropeLen = 2, inited = false, boxYaw = POSE.slewPick, boxYawVel = 0;
  const G = 9.81, STEP = 1 / 120;
  let acc = 0, lastNow = 0;

  function ropeLengthAt(s, head) {
    const p = s.p;
    const hangShort = 1.15;                                 // cabo recolhido (viagem)
    const pickLen = head.y - hookRestY;                    // comprimento pra descer até o contêiner
    if (p < POSE.attach) {
      const lower = hyd(0.56, POSE.attach, p);
      // enquanto a lança sobe o operador libera cabo, pro gancho não subir até a cabeça
      const follow = Math.max(hangShort, (head.y - 3.2) * hyd(0.2, 0.5, p));
      return THREE.MathUtils.lerp(follow, pickLen, lower);
    }
    const hoist = hyd(POSE.attach + 0.02, 0.86, p);
    return THREE.MathUtils.lerp(pickLen, pickLen * 0.42, hoist);
  }

  function step(dt, s) {
    // integração do pêndulo (gravidade + amortecimento) e restrição do comprimento do cabo
    const v = tmp.subVectors(hookPos, hookPrev).multiplyScalar(0.988);
    const vmax = 6 * dt;                                   // no máximo 6 m/s: carga pesada não chicoteia
    if (v.length() > vmax) v.setLength(vmax);
    hookPrev.copy(hookPos);
    hookPos.add(v); hookPos.y -= G * dt * dt;
    // cabo de aço só puxa: se o gancho passar do comprimento, volta; se ficar mais perto, o cabo folga
    const d = tmp2.subVectors(hookPos, headW); const l = d.length();
    if (l > ropeLen && l > 1e-6) hookPos.copy(headW).addScaledVector(d, ropeLen / l);
    // nunca acima da cabeça da lança
    if (hookPos.y > headW.y - 0.8) hookPos.y = headW.y - 0.8;
    // no chão: o contêiner apoia, o moitão não desce abaixo da altura de engate
    const floor = s.p < POSE.attach ? 0.9 : hookRestY;
    const minY = s.p >= POSE.attach ? hookRestY : floor;
    if (s.p >= POSE.attach && box.position.y <= 0.001 && hookPos.y < minY) hookPos.y = minY;
    if (hookPos.y < 0.9) hookPos.y = 0.9;
  }

  const telemetry = { angle: 0, length: 0, radius: 0, hookY: 0, attached: false };
  return {
    group,
    telemetry,
    applyPose,
    POSE,
    update(now, s, { reduced = false } = {}) {
      applyPose(s);
      ropeLen = ropeLengthAt(s, headW);
      if (!inited || reduced) {
        hookPos.copy(headW).y -= ropeLen; hookPrev.copy(hookPos); inited = true;
      }
      let dt = Math.min(now - (lastNow || now), 0.1); lastNow = now;
      acc += dt;
      while (acc >= STEP) { step(STEP, s); acc -= STEP; }
      if (reduced) { hookPos.copy(headW).y -= ropeLen; hookPrev.copy(hookPos); }

      // moitão e gancho
      hook.position.copy(hookPos);
      hook.rotation.y = s.slew;
      // cabos: duas pernas da cabeça ao moitão e um cabo do guincho à cabeça
      const side = tmp.set(0, 0, 0.12).applyAxisAngle(_up, s.slew);
      stretch(ropeA, tmp2.copy(headW).add(side), hookPos.clone().add(side).setY(hookPos.y + 0.3));
      stretch(ropeB, tmp2.copy(headW).sub(side), hookPos.clone().sub(side).setY(hookPos.y + 0.3));
      stretch(ropeTop, winchW, topW);

      // contêiner: no chão até engatar; depois pendurado nas lingas, com giro que acompanha com atraso
      const eye = tmp2.copy(hookPos); eye.y -= 1.3;
      const attached = s.p >= POSE.attach;
      if (attached) {
        const targetY = Math.max(0, eye.y - SLING_H - CONTAINER.H);
        box.position.set(eye.x, targetY, eye.z);
        if (targetY <= 0.001) { box.position.x = boxHome.x; box.position.z = boxHome.z; }
        // giro com mola amortecida: a carga pendurada atrasa e assenta
        const target = s.slew;
        boxYawVel += ((target - boxYaw) * 3.2 - boxYawVel * 2.2) * Math.min(dt, 0.05);
        boxYaw += boxYawVel * Math.min(dt, 0.05);
        if (reduced) boxYaw = target;
        box.rotation.y = targetY > 0.001 ? boxYaw : POSE.slewPick;
        if (targetY <= 0.001) { boxYaw = POSE.slewPick; boxYawVel = 0; }
      } else {
        box.position.copy(boxHome); box.rotation.y = POSE.slewPick; boxYaw = POSE.slewPick; boxYawVel = 0;
      }
      // lingas: do olhal às quatro cantoneiras de cima
      const showSlings = attached || s.p > POSE.attach - 0.03;
      const { L, H, W } = CONTAINER;
      let i = 0;
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        const c = tmp.set(sx * (L / 2 - 0.1), H, sz * (W / 2 - 0.1)).applyAxisAngle(_up, box.rotation.y).add(box.position);
        const from = attached ? eye : c.clone().add(new THREE.Vector3(0, 0.05, 0));
        stretch(slings[i], from, c);
        slings[i].visible = showSlings && attached;
        i++;
      }
      // telemetria pro painel do hero (valores do modelo 3D)
      telemetry.angle = THREE.MathUtils.radToDeg(s.luff);
      telemetry.length = BASE_LEN + s.ext * SEC_MAX * (SECTIONS - 1);
      telemetry.radius = Math.hypot(headW.x, headW.z);
      telemetry.hookY = Math.max(0, hookPos.y - 1.3);
      telemetry.attached = attached && box.position.y > 0.05;
      // giroflex pisca enquanto há movimento de carga
      const blink = Math.max(0, Math.sin(now * 7.5));
      beacon.emissiveIntensity = 0.4 + blink * 6;
    },
    hookPos,
    boxPos: box.position,
    // carga parada (sem balanço visível)
    settled: () => hookPos.distanceToSquared(hookPrev) < 1e-8,
  };
}
