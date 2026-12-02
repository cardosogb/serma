// Comportamento comum a todas as páginas: navegação, menu, revelação ao rolar, abas da frota,
// contadores e formulário de orçamento (envia pelo WhatsApp).
import '../styles/main.css';

document.documentElement.classList.remove('no-js');

// recarregar a página volta ao topo (o navegador, por padrão, devolve à posição anterior e o
// visitante perde a abertura). Links com âncora (/frota/#guindautos) continuam indo para a seção.
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
if (!location.hash) scrollTo(0, 0);
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

// ------------------------------------------------------------ navegação
const nav = document.querySelector<HTMLElement>('[data-nav]');
// cabeçalho sempre fixo e visível; só o fundo aparece depois que a página começa a rolar
function onScroll() {
  nav?.classList.toggle('is-solid', scrollY > 24);
}
addEventListener('scroll', onScroll, { passive: true });
onScroll();

// submenu "Soluções" (teclado e toque)
document.querySelectorAll<HTMLButtonElement>('[data-sub]').forEach((btn) => {
  const panel = document.getElementById(btn.getAttribute('aria-controls')!);
  const set = (open: boolean) => { btn.setAttribute('aria-expanded', String(open)); panel?.classList.toggle('is-open', open); };
  btn.addEventListener('click', (e) => { e.stopPropagation(); set(btn.getAttribute('aria-expanded') !== 'true'); });
  document.addEventListener('click', (e) => { if (!panel?.contains(e.target as Node)) set(false); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') set(false); });
});

// menu do celular
const toggle = document.querySelector<HTMLButtonElement>('[data-menu-toggle]');
const menu = document.querySelector<HTMLElement>('[data-menu]');
const waFloat = document.querySelector<HTMLElement>('[data-wa-float]');
function setMenu(open: boolean) {
  if (!toggle || !menu) return;
  toggle.setAttribute('aria-expanded', String(open));
  toggle.setAttribute('aria-label', open ? 'Fechar menu' : 'Abrir menu');
  menu.classList.toggle('is-open', open);
  document.body.classList.toggle('menu-open', open);
  document.body.style.overflow = open ? 'hidden' : '';
  waFloat?.classList.toggle('is-hidden', open);
  nav?.classList.add('is-solid');
  if (open) menu.querySelectorAll<HTMLElement>('.menu__big').forEach((a, i) => (a.style.transitionDelay = `${60 + i * 45}ms`));
  if (open) menu.querySelector<HTMLElement>('a')?.focus(); else onScroll();
}
toggle?.addEventListener('click', () => setMenu(toggle.getAttribute('aria-expanded') !== 'true'));
menu?.addEventListener('click', (e) => { if ((e.target as HTMLElement).closest('a')) setMenu(false); });
addEventListener('keydown', (e) => { if (e.key === 'Escape' && menu?.classList.contains('is-open')) { setMenu(false); toggle?.focus(); } });
addEventListener('resize', () => { if (innerWidth > 1080 && menu?.classList.contains('is-open')) setMenu(false); });

// ------------------------------------------------------------ revelação ao rolar
const revealEls = document.querySelectorAll<HTMLElement>('[data-reveal]');
if (reduced || !('IntersectionObserver' in window)) revealEls.forEach((el) => el.classList.add('is-in'));
else {
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); }
  }, { rootMargin: '0px 0px -10% 0px', threshold: 0.08 });
  revealEls.forEach((el) => {
    // filhos de um grupo entram em sequência
    const group = el.parentElement?.closest('[data-reveal-group]');
    if (group) el.style.setProperty('--d', `${[...group.querySelectorAll('[data-reveal]')].indexOf(el) * 90}ms`);
    io.observe(el);
  });
}

// ------------------------------------------------------------ contadores
const counters = document.querySelectorAll<HTMLElement>('[data-count]');
const countIO = new IntersectionObserver((entries) => {
  for (const e of entries) {
    if (!e.isIntersecting) continue;
    const el = e.target as HTMLElement; countIO.unobserve(el);
    const end = Number(el.dataset.count), dec = Number(el.dataset.dec || 0), t0 = performance.now(), dur = 1600;
    const fmt = (v: number) => v.toLocaleString('pt-BR', { minimumFractionDigits: dec, maximumFractionDigits: dec });
    if (reduced) { el.textContent = fmt(end); continue; }
    const tick = (now: number) => {
      const k = Math.min((now - t0) / dur, 1), ease = 1 - Math.pow(1 - k, 4);
      el.textContent = fmt(end * ease);
      if (k < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }
}, { threshold: 0.4 });
counters.forEach((el) => countIO.observe(el));

// ------------------------------------------------------------ abas da frota (padrão WAI-ARIA)
document.querySelectorAll<HTMLElement>('[data-tabs]').forEach((block) => {
  const tabs = [...block.querySelectorAll<HTMLButtonElement>('[role="tab"]')];
  const select = (tab: HTMLButtonElement, focus = false) => {
    for (const t of tabs) {
      const on = t === tab;
      t.setAttribute('aria-selected', String(on)); t.tabIndex = on ? 0 : -1;
      const panel = document.getElementById(t.getAttribute('aria-controls')!);
      if (panel) {
        panel.hidden = !on;
        if (on) panel.querySelectorAll<HTMLElement>('.unit').forEach((u) => { u.style.animation = 'none'; void u.offsetWidth; u.style.animation = ''; });
      }
    }
    if (focus) tab.focus();
  };
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => select(t));
    t.addEventListener('keydown', (e) => {
      const k = e.key;
      if (k === 'ArrowRight' || k === 'ArrowLeft' || k === 'Home' || k === 'End') {
        e.preventDefault();
        const n = k === 'Home' ? 0 : k === 'End' ? tabs.length - 1 : (i + (k === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
        select(tabs[n], true);
      }
    });
  });
  // link direto pra uma categoria: /frota/#guindautos
  const hash = location.hash.slice(1);
  const fromHash = tabs.find((t) => t.getAttribute('aria-controls')?.endsWith('-' + hash));
  if (fromHash) select(fromHash);
});

// ------------------------------------------------------------ formulário de orçamento
const form = document.querySelector<HTMLFormElement>('[data-quote-form]');
form?.addEventListener('submit', (e) => {
  e.preventDefault();
  let ok = true;
  form.querySelectorAll<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>('[required]').forEach((f) => {
    const bad = !f.value.trim() || (f.type === 'email' && !/^\S+@\S+\.\S+$/.test(f.value));
    f.setAttribute('aria-invalid', String(bad));
    if (bad && ok) { f.focus(); ok = false; }
  });
  if (!ok) return;
  const d = new FormData(form);
  const lines = [
    'Olá, Sermavil! Gostaria de um orçamento.',
    '',
    `*Nome:* ${d.get('nome')}`,
    d.get('empresa') ? `*Empresa:* ${d.get('empresa')}` : '',
    `*Contato:* ${d.get('contato')}`,
    `*Serviço:* ${d.get('servico')}`,
    d.get('local') ? `*Local da operação:* ${d.get('local')}` : '',
    '',
    String(d.get('mensagem') || ''),
  ].filter((l, i, a) => l !== '' || a[i - 1] !== '');
  const url = `${form.dataset.wa}?text=${encodeURIComponent(lines.join('\n'))}`;
  window.open(url, '_blank', 'noopener');
  const note = form.querySelector('[data-form-status]');
  if (note) note.textContent = 'Abrimos o WhatsApp com a sua mensagem pronta. É só tocar em enviar.';
});

// Índice de soluções: a linha em foco (mouse ou teclado) revela a foto correspondente
const list = document.querySelector<HTMLElement>('[data-services]');
const media = document.querySelectorAll<HTMLImageElement>('.services__media img');
if (list && media.length) {
  const links = [...list.querySelectorAll<HTMLAnchorElement>('a[data-img]')];
  const show = (key: string) => {
    media.forEach((img) => img.classList.toggle('is-on', img.dataset.for === key));
    links.forEach((a) => a.classList.toggle('is-on', a.dataset.img === key));
  };
  links.forEach((a) => {
    a.addEventListener('mouseenter', () => show(a.dataset.img!));
    a.addEventListener('focus', () => show(a.dataset.img!));
  });
  show(links[0].dataset.img!);
}
