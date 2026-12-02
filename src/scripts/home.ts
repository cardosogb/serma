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

// O download do 3D (código, modelo e ambiente) começa junto com a página: o <head> já pede o modelo e o
// HDRI com preload, e o módulo é importado na hora. A montagem é feita em pedaços curtos (sem tarefa
// longa), e a animação do título é só opacidade/deslocamento (GPU), então os dois não disputam quadro.
// Se o visitante já tiver rolado para baixo quando o 3D ficar pronto, a chegada espera ele voltar.
start();
