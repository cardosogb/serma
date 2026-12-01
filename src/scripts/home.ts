// Hero da home: o scroll conduz o guindaste 3D e os capítulos de texto acompanham a cena.
// Sem WebGL: foto real da frota. Com "reduzir movimento": cena 3D parada, sem rolagem presa.
const hero = document.querySelector<HTMLElement>('[data-hero]');
const canvas = document.querySelector<HTMLCanvasElement>('[data-hero-canvas]');
const chapters = [...document.querySelectorAll<HTMLElement>('[data-ch]')];
const dots = [...document.querySelectorAll<HTMLButtonElement>('[data-rail] button')];
const cue = document.querySelector<HTMLElement>('[data-cue]');
const hud = {
  angle: document.querySelector<HTMLElement>('[data-hud="angle"]'),
  length: document.querySelector<HTMLElement>('[data-hud="length"]'),
  radius: document.querySelector<HTMLElement>('[data-hud="radius"]'),
  hook: document.querySelector<HTMLElement>('[data-hud="hook"]'),
  status: document.querySelector<HTMLElement>('[data-hud="status"]'),
};

// janelas de cada capítulo no progresso do scroll [entra, sai]
const RANGES: [number, number][] = [[-1, 0.09], [0.12, 0.3], [0.35, 0.52], [0.56, 0.72], [0.79, 2]];
const FADE = 0.035;
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

function scrollProgress() {
  if (!hero) return 0;
  const r = hero.getBoundingClientRect();
  const total = hero.offsetHeight - innerHeight;
  return total > 0 ? Math.min(Math.max(-r.top / total, 0), 1) : 0;
}

let activeCh = 0;
let photoMode = false;
function paintChapters(p: number) {
  chapters.forEach((el, i) => {
    const [a, b] = RANGES[i];
    const inK = Math.min(Math.max((p - a) / FADE, 0), 1), outK = Math.min(Math.max((b - p) / FADE, 0), 1);
    const o = i === 0 ? outK : Math.min(inK, outK);
    el.style.opacity = o.toFixed(3);
    el.style.transform = `translateY(${((1 - o) * (p < (a + b) / 2 ? 24 : -24)).toFixed(1)}px)`;
    el.classList.toggle('is-active', o > 0.5);
    el.setAttribute('aria-hidden', String(o < 0.5));
    if (o > 0.5) activeCh = i;
  });
  dots.forEach((d, i) => d.classList.toggle('is-on', i === activeCh));
  if (cue) cue.style.opacity = String(Math.max(0, 1 - p / 0.03));
}

// o botão flutuante do WhatsApp sai de cena enquanto o hero (que já tem os botões) está na tela
const waFloat = document.querySelector<HTMLElement>('[data-wa-float]');
if (hero && waFloat) new IntersectionObserver(([e]) => waFloat.classList.toggle('is-hidden', e.intersectionRatio > 0.02 && e.boundingClientRect.bottom > innerHeight * 0.6), { threshold: [0, 0.02, 0.1, 0.5, 1] }).observe(hero);

const fmt = (n: number, d = 1) => n.toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d });
let hudT = 0;
function paintHud(t: { angle: number; length: number; radius: number; hookY: number; attached: boolean }) {
  const now = performance.now();
  if (now - hudT < 80) return;   // ~12 atualizações/s: legível, sem custo
  hudT = now;
  if (hud.angle) hud.angle.textContent = `${fmt(Math.max(0, t.angle), 0)}°`;
  if (hud.length) hud.length.textContent = `${fmt(t.length)} m`;
  if (hud.radius) hud.radius.textContent = `${fmt(t.radius)} m`;
  if (hud.hook) hud.hook.textContent = `${fmt(t.hookY)} m`;
}

// navegação pelos pontos: rola até o meio do capítulo
dots.forEach((d, i) => d.addEventListener('click', () => {
  if (!hero) return;
  const [a, b] = RANGES[i];
  const p = i === 0 ? 0 : Math.min((a + b) / 2, 0.97);
  const top = hero.offsetTop + p * (hero.offsetHeight - innerHeight);
  scrollTo({ top, behavior: reduced ? 'auto' : 'smooth' });
}));

function staticHero(kind: 'static' | 'still' = 'static') {
  hero?.classList.add(`hero--${kind}`);
  chapters.forEach((el, i) => { if (i) el.style.display = 'none'; });
}

async function start() {
  if (!hero || !canvas) return;
  const { webglAvailable } = await import('../three/hero.js');
  if (!webglAvailable()) { staticHero(); return; }
  if (reduced) staticHero('still');
  const { createHero } = await import('../three/hero.js');
  let engine: ReturnType<typeof createHero>;
  try {
    engine = createHero(canvas, {
      reduced,
      onReady: () => hero.classList.add('is-ready'),
      onFrame: (p: number, t: Parameters<typeof paintHud>[0]) => { if (!reduced && !photoMode) paintChapters(p); paintHud(t); },
      // máquina sem fôlego nem no nível mínimo: troca a cena pela foto, mantendo a rolagem e os capítulos
      onTooSlow: () => {
        photoMode = true;
        engine.dispose();
        hero.classList.add('hero--photo');
        paintChapters(scrollProgress());
      },
    });
  } catch (err) {
    console.warn('3D indisponível, usando foto', err);
    staticHero();
    return;
  }
  if (reduced) { engine.setProgress(0.82); return; }   // quadro parado: carga no ar
  const update = () => { const p = scrollProgress(); if (photoMode) paintChapters(p); else engine.setProgress(p); };
  addEventListener('scroll', update, { passive: true });
  addEventListener('resize', update);
  update();
  // pausa a renderização quando o hero sai da tela (economiza bateria e GPU)
  new IntersectionObserver(([e]) => { if (!photoMode) engine.setVisible(e.isIntersecting); }, { rootMargin: '100px' }).observe(hero);
}

paintChapters(0);
start();
