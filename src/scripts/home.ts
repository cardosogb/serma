// Hero da home: o guindaste 3D entra pelo canto direito e estaciona; ao rolar, a lança começa a subir.
// Sem WebGL: foto real do XCT80 no mesmo canto. Com "reduzir movimento": caminhão já parado.
const hero = document.querySelector<HTMLElement>('[data-hero]');
const canvas = document.querySelector<HTMLCanvasElement>('[data-hero-canvas]');
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

async function start() {
  if (!hero || !canvas) return;
  const { createCornerTruck, webglAvailable } = await import('../three/corner-glb.js');
  if (!webglAvailable()) { hero.classList.add('hero--photo'); return; }
  let truck: ReturnType<typeof createCornerTruck>;
  try {
    // fim do bloco de texto: o caminhão estaciona sempre depois dele
    const content = hero.querySelector<HTMLElement>('.hero__content h1');
    const safeLeft = () => (content ? content.getBoundingClientRect().left + Math.min(content.offsetWidth, 600) : 0);
    truck = createCornerTruck(canvas, { reduced, safeLeft, onReady: () => hero.classList.add('is-ready') });
  } catch (err) {
    console.warn('3D indisponível, usando foto', err);
    hero.classList.add('hero--photo');
    return;
  }
  const update = () => {
    const r = hero.getBoundingClientRect();
    truck.setScroll(Math.min(Math.max(-r.top / (r.height * 0.8), 0), 1));
  };
  addEventListener('scroll', update, { passive: true });
  update();
  new IntersectionObserver(([e]) => truck.setVisible(e.isIntersecting)).observe(hero);
}

// o 3D só começa depois que a página carregou e o navegador ficou livre: a abertura (texto,
// fontes, animação de entrada) não disputa processador com o carregamento do modelo
const whenIdle = (fn: () => void) => ('requestIdleCallback' in window ? requestIdleCallback(fn, { timeout: 1500 }) : setTimeout(fn, 300));
if (document.readyState === 'complete') whenIdle(start);
else addEventListener('load', () => whenIdle(start), { once: true });
