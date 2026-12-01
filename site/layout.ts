// Partes comuns das páginas, geradas no build (Vite) e injetadas no HTML.
// Cada página sai como HTML estático completo: o Google indexa tudo, mesmo sem JavaScript.
import frota from '../src/data/frota.json' with { type: 'json' };

export const SITE = {
  url: 'https://sermavil.com.br',
  nome: 'Sermavil',
  razao: 'Sermavil Locação de Guindastes e Transporte',
  tel: '(27) 3203-4050',
  telHref: 'tel:+552732034050',
  wa: 'https://wa.me/552732034050',
  endereco: 'Rua Comendador Alcides Simão Helou, 1055, Civit II',
  cidade: 'Serra – ES',
  cep: '29168-090',
  facebook: 'https://www.facebook.com/sermavillocacao/',
  instagram: 'https://www.instagram.com/sermavil/',
  linkedin: 'https://www.linkedin.com/company/sermavillocacao/',
};

export const waLink = (msg = 'Olá, Sermavil! Gostaria de solicitar um orçamento.') => `${SITE.wa}?text=${encodeURIComponent(msg)}`;

// ------------------------------------------------------------------ ícones (traço, 24x24)
const svg = (d: string, extra = '') => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${extra}>${d}</svg>`;
export const ICON = {
  arrow: svg('<path d="M5 12h14M13 6l6 6-6 6"/>'),
  chevron: svg('<path d="M6 9l6 6 6-6"/>'),
  phone: svg('<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z"/>'),
  pin: svg('<path d="M12 22s7-6.2 7-12a7 7 0 1 0-14 0c0 5.8 7 12 7 12z"/><circle cx="12" cy="10" r="2.6"/>'),
  clock: svg('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'),
  crane: svg('<path d="M4 21h9M6 21V9l12-5v3M6 9h12M18 7v6M16.5 13h3M18 13v2.5"/><path d="M9 21v-4h3v4"/>'),
  truck: svg('<path d="M2 16V7h11v9M13 10h4.5l3.5 3.5V16h-8"/><circle cx="6" cy="17.5" r="2"/><circle cx="17" cy="17.5" r="2"/>'),
  factory: svg('<path d="M3 21V10l6 4V10l6 4V6h6v15z"/><path d="M7 18h2M12 18h2M17 18h2"/>'),
  shield: svg('<path d="M12 3l8 3v6c0 4.6-3.4 8.4-8 9-4.6-.6-8-4.4-8-9V6z"/><path d="M8.5 12l2.5 2.5 4.5-5"/>'),
  users: svg('<circle cx="9" cy="8" r="3.2"/><path d="M3 20c.6-3.3 3-5.2 6-5.2s5.4 1.9 6 5.2"/><path d="M16 4.5a3 3 0 0 1 0 6M18 14.8c1.7.6 2.8 2.4 3.1 5.2"/>'),
  gear: svg('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>'),
  doc: svg('<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6M8 13h8M8 17h5"/>'),
  ruler: svg('<path d="M3 17L17 3l4 4L7 21z"/><path d="M7 13l2 2M10 10l2 2M13 7l2 2"/>'),
  leaf: svg('<path d="M5 21c0-9 5-15 16-16-1 11-7 16-16 16z"/><path d="M5 21c3-5 6-8 10-10"/>'),
  target: svg('<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.2"/>'),
  eye: svg('<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'),
  handshake: svg('<path d="M11 17l2 2a1.4 1.4 0 0 0 2-2M14 14l2.5 2.5a1.4 1.4 0 0 0 2-2L15 11"/><path d="M2 12l5-5 3 1 3-2 3 1 6 5-3 3"/><path d="M5 9l6 6a1.4 1.4 0 0 1-2 2l-1-1M7 14l2 2"/>'),
  whatsapp: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M17.5 14.4c-.3-.1-1.8-.9-2-1-.3-.1-.5-.1-.7.1-.2.3-.8 1-.9 1.2-.2.2-.3.2-.6.1-.3-.1-1.3-.5-2.4-1.5-.9-.8-1.5-1.8-1.7-2.1-.2-.3 0-.5.1-.6l.4-.5c.2-.2.2-.3.3-.5.1-.2 0-.4 0-.5l-.9-2.2c-.2-.6-.5-.5-.7-.5h-.6c-.2 0-.5.1-.8.4-.3.3-1 1-1 2.5s1.1 2.9 1.2 3.1c.1.2 2.1 3.2 5.1 4.5.7.3 1.3.5 1.7.6.7.2 1.4.2 1.9.1.6-.1 1.8-.7 2-1.4.2-.7.2-1.3.2-1.4-.1-.2-.3-.3-.6-.4zM12 21.8c-1.8 0-3.5-.5-5-1.4l-.4-.2-3.7 1 1-3.6-.2-.4A9.8 9.8 0 0 1 2.2 12C2.2 6.6 6.6 2.2 12 2.2c2.6 0 5.1 1 6.9 2.9A9.7 9.7 0 0 1 21.8 12c0 5.4-4.4 9.8-9.8 9.8zm8.3-18.1A11.7 11.7 0 0 0 12 .3C5.5.3.3 5.5.3 12c0 2.1.5 4.1 1.6 5.9L.2 24l6.3-1.6c1.7.9 3.6 1.4 5.5 1.4 6.5 0 11.7-5.2 11.7-11.7 0-3.1-1.2-6.1-3.4-8.4z"/></svg>',
  facebook: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M13.5 22v-8.2h2.8l.4-3.2h-3.2V8.5c0-.9.3-1.6 1.6-1.6h1.7V4.1c-.3 0-1.3-.1-2.5-.1-2.5 0-4.2 1.5-4.2 4.3v2.4H7.3v3.2h2.8V22z"/></svg>',
  instagram: svg('<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r=".6" fill="currentColor"/>'),
  linkedin: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M4.98 3.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5zM3 9.5h4V21H3zM9.5 9.5h3.8v1.6h.1c.5-1 1.8-2 3.8-2 4 0 4.8 2.6 4.8 6V21h-4v-5.3c0-1.3 0-2.9-1.8-2.9s-2 1.4-2 2.8V21h-4z"/></svg>',
};

// ------------------------------------------------------------------ navegação
const SOLUCOES = [
  { href: '/solucoes/locacao-de-guindastes/', nome: 'Locação de Guindastes', desc: 'Guindastes de 30 a 250 t, com operador e projeto de rigging' },
  { href: '/solucoes/transporte-de-cargas-pesadas/', nome: 'Transporte de Cargas Especiais', desc: 'Pranchas, carga seca, extensiva e lagartixa' },
  { href: '/solucoes/servico-de-remocao/', nome: 'Remoção Industrial', desc: 'Remoção e movimentação de máquinas e equipamentos' },
];
export { SOLUCOES };

function cur(path: string, href: string) {
  return path === href ? ' aria-current="page"' : '';
}

export function header(path: string) {
  const inSol = path.startsWith('/solucoes/');
  return `
<a class="skip" href="#conteudo">Pular para o conteúdo</a>
<header class="nav" data-nav>
  <div class="container nav__inner">
    <a class="nav__logo" href="/" aria-label="Sermavil — página inicial"><img src="/brand/logo-branco.svg" alt="Sermavil Locação de Guindaste e Transporte" width="168" height="40"></a>
    <nav aria-label="Principal">
      <ul class="nav__links">
        <li><a href="/quem-somos/"${cur(path, '/quem-somos/')}>Quem somos</a></li>
        <li>
          <button class="nav__sub-toggle${inSol ? ' is-current' : ''}" aria-expanded="false" aria-controls="sub-solucoes" data-sub>Soluções ${ICON.chevron}</button>
          <div class="nav__sub" id="sub-solucoes">
            <a href="/solucoes/"${cur(path, '/solucoes/')}><span>Todas as soluções</span><small>Como trabalhamos, do planejamento à execução</small></a>
            ${SOLUCOES.map((s) => `<a href="${s.href}"${cur(path, s.href)}><span>${s.nome}</span><small>${s.desc}</small></a>`).join('')}
          </div>
        </li>
        <li><a href="/frota/"${cur(path, '/frota/')}>Frota</a></li>
        <li><a href="/crencas-e-valores/"${cur(path, '/crencas-e-valores/')}>Crenças e valores</a></li>
        <li><a href="/contato/"${cur(path, '/contato/')}>Contato</a></li>
      </ul>
    </nav>
    <a class="btn btn--sm nav__cta" href="${waLink()}" target="_blank" rel="noopener">${ICON.whatsapp} Orçamento</a>
    <button class="nav__toggle" aria-expanded="false" aria-controls="menu" aria-label="Abrir menu" data-menu-toggle><span></span><span></span><span></span></button>
  </div>
</header>
<div class="menu" id="menu" data-menu>
  <nav aria-label="Menu">
    <a class="menu__big" href="/">Início</a>
    <a class="menu__big" href="/quem-somos/">Quem somos</a>
    <a class="menu__big" href="/solucoes/">Soluções</a>
    <div class="menu__sub">${SOLUCOES.map((s) => `<a href="${s.href}">${s.nome}</a>`).join('')}</div>
    <a class="menu__big" href="/frota/">Frota</a>
    <a class="menu__big" href="/crencas-e-valores/">Crenças e valores</a>
    <a class="menu__big" href="/contato/">Contato</a>
  </nav>
  <div class="menu__foot">
    <a class="btn" href="${waLink()}" target="_blank" rel="noopener">${ICON.whatsapp} Orçamento pelo WhatsApp</a>
    <a class="btn btn--ghost" href="${SITE.telHref}">${ICON.phone} ${SITE.tel}</a>
  </div>
</div>`;
}

export function footer() {
  const year = new Date().getFullYear();
  return `
<footer class="footer">
  <img class="footer__mark" src="/brand/favicon-192.png" alt="" width="192" height="192" loading="lazy">
  <div class="container">
    <div class="footer__grid">
      <div class="footer__brand">
        <img src="/brand/logo-branco.svg" alt="Sermavil" width="190" height="45" loading="lazy">
        <p>Içamento, locação de guindastes, transporte de cargas especiais e remoção industrial. Desde 1988 em Serra, Espírito Santo.</p>
        <div class="socials">
          <a href="${SITE.instagram}" target="_blank" rel="noopener" aria-label="Instagram da Sermavil">${ICON.instagram}</a>
          <a href="${SITE.facebook}" target="_blank" rel="noopener" aria-label="Facebook da Sermavil">${ICON.facebook}</a>
          <a href="${SITE.linkedin}" target="_blank" rel="noopener" aria-label="LinkedIn da Sermavil">${ICON.linkedin}</a>
        </div>
      </div>
      <div>
        <h4>Empresa</h4>
        <ul>
          <li><a href="/quem-somos/">Quem somos</a></li>
          <li><a href="/frota/">Frota</a></li>
          <li><a href="/crencas-e-valores/">Crenças e valores</a></li>
          <li><a href="/contato/">Contato</a></li>
        </ul>
      </div>
      <div>
        <h4>Soluções</h4>
        <ul>${SOLUCOES.map((s) => `<li><a href="${s.href}">${s.nome}</a></li>`).join('')}</ul>
      </div>
      <div>
        <h4>Contato</h4>
        <ul>
          <li><a href="${SITE.telHref}">Telefone: ${SITE.tel}</a></li>
          <li><a href="${waLink()}" target="_blank" rel="noopener">WhatsApp: ${SITE.tel}</a></li>
          <li>${SITE.endereco}<br>${SITE.cidade} · CEP ${SITE.cep}</li>
        </ul>
      </div>
    </div>
    <div class="footer__bottom">
      <span>© ${year} ${SITE.razao}. Todos os direitos reservados.</span>
      <span>Serra · Espírito Santo · Brasil</span>
      <span class="footer__credit">Modelo 3D do guindaste baseado em <a href="https://sketchfab.com/3d-models/mobile-crane-fb62f04101694627803d5a829b8893f0" target="_blank" rel="noopener">“Mobile crane”</a> de <a href="https://sketchfab.com/l.ferniot" target="_blank" rel="noopener">l.ft</a>, licença <a href="http://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a> · Ambiente HDRI: Poly Haven (CC0)</span>
    </div>
  </div>
</footer>
<a class="wa-float" href="${waLink()}" target="_blank" rel="noopener" aria-label="Falar com a Sermavil no WhatsApp" data-wa-float>${ICON.whatsapp}</a>`;
}

// ------------------------------------------------------------------ <head> comum
export function headExtras(path: string, html: string) {
  const title = /<title>([^<]*)<\/title>/.exec(html)?.[1] ?? SITE.nome;
  const desc = /<meta name="description" content="([^"]*)"/.exec(html)?.[1] ?? '';
  const ogImg = /<meta name="x-og-image" content="([^"]*)"/.exec(html)?.[1] ?? '/img/xcmg-xca250-1600.webp';
  const url = SITE.url + path;
  const org = {
    '@context': 'https://schema.org',
    '@type': 'LocalBusiness',
    name: SITE.razao,
    url: SITE.url,
    logo: SITE.url + '/brand/favicon-192.png',
    image: SITE.url + '/img/xcmg-xca250-1600.webp',
    telephone: '+55 27 3203-4050',
    foundingDate: '1988',
    address: { '@type': 'PostalAddress', streetAddress: SITE.endereco, addressLocality: 'Serra', addressRegion: 'ES', postalCode: SITE.cep, addressCountry: 'BR' },
    areaServed: 'Espírito Santo, Brasil',
    sameAs: [SITE.instagram, SITE.facebook, SITE.linkedin],
  };
  return `
  <link rel="canonical" href="${url}">
  <link rel="icon" href="/brand/favicon-32.png" sizes="32x32">
  <link rel="icon" href="/brand/favicon-192.png" sizes="192x192">
  <link rel="apple-touch-icon" href="/brand/apple-touch-icon.png">
  <meta name="theme-color" content="#131230">
  <meta property="og:type" content="website">
  <meta property="og:locale" content="pt_BR">
  <meta property="og:site_name" content="Sermavil">
  <meta property="og:title" content="${title}">
  <meta property="og:description" content="${desc}">
  <meta property="og:url" content="${url}">
  <meta property="og:image" content="${SITE.url}${ogImg}">
  <meta name="twitter:card" content="summary_large_image">
  ${path === '/' ? `<script type="application/ld+json">${JSON.stringify(org)}</script>` : ''}`;
}

// ------------------------------------------------------------------ frota
type Item = { cat: string; marca: string; modelo: string; tipo?: string; img: string; cap: number; specs: string[][] };
const fmtCap = (n: number) => String(n).replace('.', ',');

export function unitCard(it: Item, i = 0) {
  const msg = `Olá, Sermavil! Gostaria de um orçamento para ${it.marca} ${it.modelo}.`;
  return `
<article class="unit" style="animation-delay:${Math.min(i, 8) * 50}ms">
  <div class="unit__img">
    <img src="/img/${it.img}-800.webp" srcset="/img/${it.img}-800.webp 800w, /img/${it.img}-1600.webp 1600w" sizes="(max-width: 700px) 92vw, 400px" alt="${it.marca} ${it.modelo} da frota Sermavil" width="800" height="533" loading="lazy" decoding="async">
    <span class="unit__cap">${fmtCap(it.cap)}<small>t</small></span>
  </div>
  <div class="unit__body">
    <div>
      <span class="unit__brand">${it.marca}</span>
      <h3>${it.modelo}</h3>
      ${it.tipo ? `<p class="unit__type">${it.tipo}</p>` : ''}
    </div>
    <dl class="specs">${it.specs.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>
    <div class="unit__cta"><a href="${waLink(msg)}" target="_blank" rel="noopener">Solicitar orçamento ${ICON.arrow}</a></div>
  </div>
</article>`;
}

/** Abas + grade da frota. cats: categorias a mostrar; limit: máximo por categoria (prévia na home). */
export function fleet(cats: string[], limit = 0, id = 'frota') {
  const list = frota.categorias.filter((c) => cats.includes(c.id));
  const items = frota.itens as Item[];
  const tabs = list.length > 1 ? `
<div class="tabs" role="tablist" aria-label="Categorias da frota">
  ${list.map((c, i) => `<button role="tab" id="${id}-tab-${c.id}" aria-controls="${id}-${c.id}" aria-selected="${i === 0}" tabindex="${i === 0 ? 0 : -1}">${c.nome} <span>${items.filter((x) => x.cat === c.id).length}</span></button>`).join('')}
</div>` : '';
  const panels = list.map((c, i) => {
    let its = items.filter((x) => x.cat === c.id);
    if (limit) its = its.slice(-limit).reverse();   // prévia: os maiores primeiro
    return `<div class="fleet" role="${list.length > 1 ? 'tabpanel' : 'list'}" id="${id}-${c.id}" ${list.length > 1 ? `aria-labelledby="${id}-tab-${c.id}"` : ''} ${i > 0 ? 'hidden' : ''}>${its.map((x, k) => unitCard(x, k)).join('')}</div>`;
  }).join('');
  return `<div class="fleet-block" data-tabs>${tabs}${panels}</div>`;
}

export function ctaBand(title = 'Qual é a carga?', text = 'Peso, dimensões, raio e altura de içamento. Com isso nossa equipe técnica indica o equipamento e monta o plano.') {
  return `
<section class="closing" aria-label="Solicitar orçamento">
  <img class="closing__img" src="/img/icamento-conteiner-1600.webp" srcset="/img/icamento-conteiner-800.webp 800w, /img/icamento-conteiner-1600.webp 850w" sizes="(max-width: 860px) 100vw, 55vw" alt="Guindaste Sermavil içando um contêiner no pátio" loading="lazy" width="850" height="637">
  <div class="container closing__inner">
    <h2 class="closing__title" data-reveal>${title}</h2>
    <p class="closing__text" data-reveal>${text}</p>
    <a class="closing__phone" href="${SITE.telHref}" data-reveal><span>Ligue</span>${SITE.tel}</a>
    <div class="actions" data-reveal>
      <a class="btn" href="${waLink()}" target="_blank" rel="noopener">${ICON.whatsapp} Falar no WhatsApp</a>
      <a class="btn btn--ghost" href="/contato/">Enviar mensagem</a>
    </div>
  </div>
</section>`;
}

// ------------------------------------------------------------------ régua de capacidade (dados reais da frota)
/** Espalha rótulos em até `levels` alturas para não colidirem (posições em 0..1). */
function stagger(xs: number[], minGap: number, levels = 3) {
  const lastAt: number[] = Array(levels).fill(-1);
  return xs.map((x) => {
    let lvl = lastAt.findIndex((l) => x - l >= minGap);
    if (lvl < 0) lvl = lastAt.indexOf(Math.min(...lastAt));
    lastAt[lvl] = x;
    return lvl;
  });
}

export function capacityRuler() {
  const MAX = 250;
  const cranes = (frota.itens as Item[]).filter((x) => x.cat === 'guindastes').sort((a, b) => a.cap - b.cap);
  const xs = cranes.map((c) => c.cap / MAX);
  const lv = stagger(xs, 0.085);
  const ticks = Array.from({ length: MAX / 10 + 1 }, (_, i) => i * 10);
  return `
<figure class="ruler" aria-label="Capacidade nominal dos guindastes da frota, de 30 a 250 toneladas">
  <div class="ruler__marks">
    ${cranes.map((c, i) => `<div class="ruler__mark${i === cranes.length - 1 ? ' is-end' : ''}" style="--x:${xs[i].toFixed(4)};--lv:${lv[i]}" title="${c.marca} ${c.modelo}"><b>${fmtCap(c.cap)} t</b><span>${c.modelo.replace('_', ' ')}</span></div>`).join('')}
  </div>
  <div class="ruler__scale" aria-hidden="true">
    ${ticks.map((t) => `<i style="--x:${(t / MAX).toFixed(4)}"${t % 50 === 0 ? ` class="is-major" data-t="${t}"` : ''}></i>`).join('')}
  </div>
  <figcaption>Capacidade nominal (t) · guindastes da frota própria</figcaption>
</figure>`;
}

// ------------------------------------------------------------------ linha do tempo proporcional
const MARCOS: [number, string, string][] = [
  [1988, '1988', 'Fundação da Sermavil Serviços e Montagens: sistemas hidráulicos para guindastes veiculares.'],
  [1990, '1990', 'Peças, equipamentos hidráulicos e implementos rodoviários entram no portfólio.'],
  [1994, '1994', 'Começa a locação de guindastes e guindautos hidráulicos.'],
  [2002, '2002', 'Primeiro conjunto de transporte: cavalo mecânico 1634 e carreta carga seca Randon.'],
  [new Date().getFullYear(), 'Hoje', 'Mais de 50 veículos e equipamentos numa sede de 15 mil m² no Civit II, em Serra.'],
];
export function timeline() {
  const y0 = MARCOS[0][0], y1 = MARCOS[MARCOS.length - 1][0];
  const xs = MARCOS.map(([y]) => (y - y0) / (y1 - y0));
  const lv = stagger(xs, 0.09, 2);
  const years = Array.from({ length: y1 - y0 + 1 }, (_, i) => y0 + i);
  return `
<div class="years">
  <div class="years__axis" aria-hidden="true">
    ${years.map((y) => `<i style="--x:${((y - y0) / (y1 - y0)).toFixed(4)}"${y % 10 === 0 ? ' class="is-major"' : ''}></i>`).join('')}
    ${MARCOS.map(([, label], i) => `<b style="--x:${xs[i].toFixed(4)};--lv:${lv[i]}">${label}</b>`).join('')}
  </div>
  <ol class="years__list">
    ${MARCOS.map(([, label, text]) => `<li data-reveal><strong>${label}</strong><p>${text}</p></li>`).join('')}
  </ol>
</div>`;
}

export function pageHero({ crumbs, title, lead, img }: { crumbs: [string, string][]; eyebrow?: string; title: string; lead: string; img: string }) {
  return `
<section class="page-hero">
  <img class="page-hero__img" src="/img/${img}-1600.webp" srcset="/img/${img}-800.webp 800w, /img/${img}-1600.webp 1600w" sizes="100vw" alt="" fetchpriority="high" width="1600" height="1000">
  <div class="container">
    <ol class="crumbs" aria-label="Você está em"><li><a href="/">Início</a></li>${crumbs.map(([h, t], i) => `<li>${i === crumbs.length - 1 ? `<span aria-current="page">${t}</span>` : `<a href="${h}">${t}</a>`}</li>`).join('')}</ol>
    <h1 class="h1">${title}</h1>
    <p class="lead">${lead}</p>
  </div>
  <div class="page-hero__stripe" aria-hidden="true"></div>
</section>`;
}
