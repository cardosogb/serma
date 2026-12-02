// Guindaste realista a partir do modelo "Mobile crane" de l.ft (Sketchfab, CC-BY-4.0),
// otimizado em public/models/guindaste.glb. O modelo vem como ~470 peças soltas sob um nó só;
// aqui elas são separadas em grupos animáveis (lança, gancho, cabos, rodas, patolas, cilindro)
// pela posição de cada peça, e repintadas com o visual da Sermavil.
//
// Eixos do modelo: Y para cima, a cabine do motorista em -Z (frente), largura em X. Metros.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

export const MODEL_URL = '/models/guindaste.glb';          // original otimizado (só para montar)
export const BAKED_URL = '/models/guindaste-pronto.glb';   // já montado: é o que o site carrega

const box = new THREE.Box3(), c = new THREE.Vector3(), s = new THREE.Vector3();

/** Classifica uma peça pela caixa que ela ocupa no modelo parado. */
export function classify(mesh) {
  box.setFromObject(mesh); box.getCenter(c); box.getSize(s);
  const { min, max } = box;
  const name = mesh.name || '';
  if (/^Cylinder6(3[3-9]|4[0-6])/.test(name)) return 'wheel';
  // cabos de içamento: finos, altos, descendo da cabeça da lança até o gancho estacionado
  if (max.z < -12.5 && min.z > -16.6 && s.y > 2.4 && s.x < 0.5 && min.y < 3) return 'rope';
  // moitão e gancho estacionados na frente da cabine, abaixo da cabeça da lança
  if (max.z < -14.25 && min.z > -16.6 && max.y < 3.05 && min.x > -0.7 && max.x < 0.9) return 'hook';
  // lança: tudo que está acima do deck, estreito em X, entre a cabeça e o pé
  if (min.y > 3.75 && min.x > -1.85 && max.x < 1.8 && min.z > -16.7 && max.z < 11.6) return 'boom';
  // acessórios no topo da lança (luzes, roldanas, suportes) que passam da largura dela; a
  // superestrutura começa em z ≈ 4,1 e o teto da cabine vai até ~5,3 m
  if (min.y > 4.5 && max.z < 4.1 && min.z > -16.7 && !(max.z < -10.6 && max.y < 5.3)) return 'boom';
  return 'body';
}

/** Carrega o modelo e devolve os grupos. */
export function loadCrane() {
  const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
  return loader.loadAsync(MODEL_URL).then((gltf) => {
    const src = gltf.scene; src.updateMatrixWorld(true);
    const groups = { body: [], boom: [], hook: [], rope: [], wheel: [] };
    src.traverse((o) => { if (o.isMesh) groups[classify(o)].push(o); });
    return { scene: src, groups };
  });
}
