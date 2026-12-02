// Gera public/models/guindaste-pronto.glb: o guindaste já separado em partes animáveis, pintado,
// e com os logos aplicados. Assim o navegador do visitante não precisa classificar, pintar nem
// projetar logos: só carrega, funde as peças paradas e desenha.
//
// Rode de novo sempre que mudar a montagem em src/three/corner-glb.js (função assemble) ou o modelo
// original public/models/guindaste.glb:
//   npm run dev            (em outro terminal)
//   node scripts/montar-guindaste.cjs [http://127.0.0.1:5173]
const { chromium } = require('playwright');
const { execFileSync } = require('node:child_process');
const { writeFileSync, statSync, mkdtempSync } = require('node:fs');
const { join } = require('node:path');
const os = require('node:os');

const base = process.argv[2] || 'http://127.0.0.1:5173';
const out = join(__dirname, '..', 'public', 'models', 'guindaste-pronto.glb');

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  page.on('console', (m) => m.type() === 'error' && console.error('[página]', m.text()));
  await page.goto(`${base}/?bake=1`);
  await page.waitForFunction(() => typeof window.__bake === 'function', null, { timeout: 120000 });
  const b64 = await page.evaluate(async () => {
    const buf = new Uint8Array(await window.__bake());
    let s = ''; for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode(...buf.subarray(i, i + 0x8000));
    return btoa(s);
  });
  await browser.close();
  const raw = join(mkdtempSync(join(os.tmpdir(), 'guindaste-')), 'cru.glb');
  writeFileSync(raw, Buffer.from(b64, 'base64'));
  // compressão meshopt (quantiza posições/normais e comprime os buffers)
  execFileSync('npx', ['--yes', '@gltf-transform/cli', 'meshopt', raw, out], { stdio: 'inherit' });
  console.log(`ok: ${out} (${(statSync(raw).size / 1e6).toFixed(2)} MB cru -> ${(statSync(out).size / 1e6).toFixed(2)} MB)`);
})();
