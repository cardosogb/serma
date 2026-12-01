import { defineConfig, type Plugin } from 'vite';
import { readdirSync, statSync } from 'node:fs';
import { resolve, relative, join } from 'node:path';
import { header, footer, headExtras, fleet, ctaBand, pageHero, capacityRuler, timeline, waLink, ICON, SITE } from './site/layout';

const root = __dirname;

// todas as páginas .html do projeto (menos node_modules, dist e o laboratório 3D)
function pages(dir = root, out: Record<string, string> = {}) {
  for (const f of readdirSync(dir)) {
    if (['node_modules', 'dist', 'public', 'assets-originais', '.git', '.claude', 'src', 'site', 'scripts'].includes(f)) continue;
    const p = join(dir, f);
    if (statSync(p).isDirectory()) pages(p, out);
    else if (f.endsWith('.html') && !f.startsWith('lab')) out[relative(root, p).replace(/\.html$/, '').replace(/\\/g, '/')] = p;
  }
  return out;
}

const attrs = (s: string) => Object.fromEntries([...s.matchAll(/(\w+)="([^"]*)"/g)].map((m) => [m[1], m[2]]));

// monta as partes comuns no HTML: <!--@header-->, <!--@fleet cats="..."-->, %WA%, %ICON:nome% ...
function layout(): Plugin {
  return {
    name: 'sermavil-layout',
    transformIndexHtml: {
      order: 'pre',
      handler(html, ctx) {
        const path = ctx.path.replace(/index\.html$/, '').replace(/\.html$/, '/');
        return html
          .replace('<!--@head-->', headExtras(path, html))
          .replace('<!--@header-->', header(path))
          .replace('<!--@footer-->', footer())
          .replace(/<!--@pagehero (\{[\s\S]*?\})-->/g, (_, json) => pageHero(JSON.parse(json)))
          .replace(/<!--@fleet([^>]*)-->/g, (_, a) => { const o = attrs(a); return fleet((o.cats || 'guindastes').split(','), Number(o.limit || 0), o.id || 'frota'); })
          .replace('<!--@ruler-->', capacityRuler())
          .replace(/<!--@timeline-->/g, () => timeline())
          .replace(/<!--@cta([^>]*)-->/g, (_, a) => { const o = attrs(a); return ctaBand(o.title, o.text); })
          .replace(/%WA(?::([^%]+))?%/g, (_, msg) => waLink(msg))
          .replace(/%TEL%/g, SITE.tel)
          .replace(/%TELHREF%/g, SITE.telHref)
          .replace(/%ICON:(\w+)%/g, (_, n) => (ICON as Record<string, string>)[n] ?? '');
      },
    },
  };
}

export default defineConfig({
  plugins: [layout()],
  server: { host: '127.0.0.1', port: 5173 },
  preview: { host: '127.0.0.1', port: 4173 },
  build: {
    rollupOptions: { input: pages() },
    chunkSizeWarningLimit: 900,
  },
});
