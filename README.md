# Site Sermavil

Site estático da Sermavil Locação de Guindastes e Transporte (Serra/ES), com hero 3D em Three.js.

## Rodar

```bash
npm install
npm run dev        # http://127.0.0.1:5173
npm run build      # gera dist/ (HTML estático, pronto pra qualquer hospedagem)
npm run preview    # serve dist/ em http://127.0.0.1:4173
```

## Estrutura

| Caminho | O que é |
| --- | --- |
| `index.html`, `quem-somos/`, `solucoes/...`, `frota/`, `crencas-e-valores/`, `contato/`, `404.html` | Páginas (mesmas URLs do site antigo, pra não perder SEO) |
| `site/layout.ts` | Cabeçalho, rodapé, cards da frota, CTA, dados de contato (`SITE`). Montados no build. |
| `src/data/frota.json` | Fichas técnicas da frota (fonte: site antigo). Editar aqui atualiza todas as páginas. |
| `src/three/crane.js` | Guindaste 3D (modelo XCT80 feito em código), pátio e coreografia do scroll |
| `src/three/hero.js` | Renderizador, pós-processamento, níveis de qualidade e câmera |
| `src/three/env.js`, `kit.js` | Céu, sol, neblina e utilitários (da skill `threejs-scene`) |
| `src/scripts/` | `main.ts` (todas as páginas) e `home.ts` (hero) |
| `src/styles/main.css` | Sistema visual |
| `public/img/` | Fotos em WebP (geradas por `scripts/otimizar-imagens.py` a partir de `assets-originais/`) |
| `lab.html` | Laboratório do 3D (só em dev): `/lab.html?p=0.5&quality=high` congela a cena num ponto do scroll |

## Parâmetros úteis do hero

- `?t=10` congela a animação no segundo indicado (pra prints)
- `?debug=1` mostra no console o tempo por quadro e a densidade de pixels
- `?cam=x,y,z&look=x,y,z&fov=30` câmera de inspeção

## Modelo 3D pré-montado

O site carrega `public/models/guindaste-pronto.glb`, já separado em partes animáveis, pintado e com os
logos aplicados. Ele é gerado a partir do original `public/models/guindaste.glb` pela função
`assemble` de `src/three/corner-glb.js`. Mudou a montagem, a pintura ou os logos? Gere de novo:

```bash
npm run dev
npm run montar-guindaste
```

## Acessibilidade e fallback

- Sem WebGL: o hero vira a foto real do XCA250.
- Com "reduzir movimento" no sistema: cena 3D parada com a carga no ar, sem rolagem presa.

## Publicar (link para compartilhar)

O site é estático: `npm run build` gera a pasta `dist/`, que pode ir para qualquer hospedagem.

**Vercel (recomendado):** em vercel.com, entre com o GitHub → *Add New… → Project* → importe
`cardosogb/serma` → em *Branch*, use o branch do site → *Deploy*. As configurações já estão em
`vercel.json`. Cada `git push` publica de novo automaticamente.
Enquanto o site estiver no branch `claude/wizardly-hypatia-wkf6ye` (e não no `main`), defina esse
branch como produção em *Configurações → Ambientes → Produção → Rastreamento de branch*. A Vercel só
enxerga deploys feitos depois que o projeto foi conectado: se ela disser que não há implantação para o
branch, faça um novo push nele.

**Netlify (alternativa):** em netlify.com, *Add new site → Import an existing project* → GitHub →
`cardosogb/serma`. As configurações já estão em `netlify.toml`.

**Antes de ir para o domínio oficial** (sermavil.com.br): remova o cabeçalho `X-Robots-Tag: noindex`
de `vercel.json` / `netlify.toml`. Ele existe para o link de teste não aparecer no Google como uma
cópia do site da Sermavil.
