// ============================================================
// build-casamentos — converte design/casamentos.html em página Astro
// ============================================================
// Uso:  node tools/build-casamentos.mjs
// Saída: src/pages/casamentos.astro · src/styles/casamentos.css · src/scripts/casamentos.js
//
// O que faz:
//  - fotos: imagens/<nome>.jpg -> CDN em photos/casamentos/<nome>.webp (os nomes repetem os da LP
//    de debutantes, por isso a subpasta). Logos e favicons são os mesmos das outras páginas (photos/).
//  - <style>  -> src/styles/casamentos.css
//  - <script> -> src/scripts/casamentos.js (sem a lógica de formulário)
//  - os 2 <form> do design -> <FormContato /> (padrão Dmove)
//
// Os arquivos gerados são ponto de partida; rodar de novo sobrescreve tudo.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const slug = 'casamentos';

const write = (p, content) => {
  fs.writeFileSync(path.join(root, p), content);
  console.log('✓', p, `(${(content.length / 1024).toFixed(1)} KB)`);
};

const html = fs.readFileSync(path.join(root, `design/${slug}.html`), 'utf8').replace(/\r\n/g, '\n');
const pick = (re, nome) => {
  const m = html.match(re);
  if (!m) throw new Error(`Não encontrei ${nome} em design/${slug}.html`);
  return m[1];
};
const trocar = (texto, re, por, nome) => {
  if (!re.test(texto)) throw new Error(`Não encontrei ${nome}`);
  return texto.replace(re, () => por);
};

const head = pick(/<head>([\s\S]*?)<\/head>/, '<head>');
const title = pick(/<title>([\s\S]*?)<\/title>/, '<title>').trim();
const description = head.match(/<meta name="description" content="([^"]*)"/)?.[1] ?? '';
const themeColor = head.match(/<meta name="theme-color" content="([^"]*)"/)?.[1] ?? '';
const fontsHref = head.match(/<link href="(https:\/\/fonts\.googleapis\.com\/css2[^"]+)"/)?.[1] ?? '';
const css = pick(/<style>([\s\S]*?)<\/style>/, '<style>');
const js = pick(/<script>([\s\S]*?)<\/script>/, '<script>');
let body = pick(/<body>([\s\S]*?)<\/body>/, '<body>').replace(/<script>[\s\S]*?<\/script>/, '');

// ---------- formulários ----------
body = trocar(
  body,
  /[ \t]*<!-- Formulário da hero:[\s\S]*?<\/form>/,
  `    <FormContato
      id="form-hero"
      formId="lead-form-hero"
      prefixo="hero-"
      variante="form-hero"
      tipoPadrao="Casamento"
      omitir={['detalhes_adicionais']}
      botao="Quero conhecer o Fairbanks"
    />`,
  'o formulário da hero',
);
body = trocar(
  body,
  /[ \t]*<!-- Envio e integração[\s\S]*?<\/form>/,
  `    <FormContato tipoPadrao="Casamento" placeholderDetalhes="Conte o que vocês imaginam para o casamento" />`,
  'o formulário final',
);

// ---------- imagens ----------
body = body.replace(/src="imagens\/(logo-[a-z]+)\.(svg|webp)"/g, (_, nome, ext) => 'src={`${cdn}/' + nome + '.' + ext + '`}');
body = body.replace(/src="imagens\/([^"]+?)\.jpe?g"/g, (_, nome) => 'src={`${fotos}/' + nome + '.webp`}');
if (/imagens\//.test(body)) throw new Error('Sobrou referência a "imagens/" no corpo.');
if (/imagens\//.test(css)) throw new Error('Sobrou referência a "imagens/" no CSS.');

// ---------- CSS ----------
const cssOut = `/* GERADO por tools/build-casamentos.mjs a partir de design/${slug}.html */

/* --- ajustes para coexistir com o global.css do template --- */
:root{--font-display:var(--fonte-titulo);--font-body:var(--fonte-texto)}
p{color:inherit;line-height:inherit}

${css.trim()}

/* --- correção sobre o design: com o formulário ao lado, "casamentos" era cortado no fim da linha --- */
@media (min-width:901px){ .hero h1{font-size:clamp(30px, 3.3vw, 52px)} }
@media (min-width:901px) and (max-width:1060px){ .hero h1 .linha>span{white-space:normal} }
`;

// ---------- JS ----------
const formJsRe = /\n  \/\* ---------- formulário ----------[\s\S]*?addEventListener\('submit'[^\n]*\n/;
if (!formJsRe.test(js)) throw new Error('Bloco de formulário do script não encontrado.');
const jsOut = `/* GERADO por tools/build-casamentos.mjs a partir de design/${slug}.html
   Interações visuais da LP. O envio do formulário NÃO está aqui: vive em src/scripts/forms.ts. */${js.replace(formJsRe, '\n').trimEnd()}\n`;

// ---------- página ----------
const page = `---
// GERADO por tools/build-casamentos.mjs a partir de design/${slug}.html
import Base from '../layouts/Base.astro';
import FormContato from '../components/FormContato.astro';
import config from '../../config.json';
import '../styles/${slug}.css';

const cdn = \`\${config.media.cdn_base}/photos\`;
const fotos = \`\${cdn}/${slug}\`;
const canonical = \`https://\${config.domain}/${slug}/\`;
---

<Base
  title=${JSON.stringify(title)}
  description=${JSON.stringify(description)}
  ogImage={\`\${fotos}/hero.webp\`}
  canonical={canonical}
  favicon={\`\${cdn}/favicon.webp\`}
  appleTouchIcon={\`\${cdn}/apple-touch-icon.webp\`}
  hideWhatsApp={true}
>
  <Fragment slot="head">
${themeColor ? `    <meta name="theme-color" content="${themeColor}" />\n` : ''}    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link href="${fontsHref}" rel="stylesheet" />
  </Fragment>
${body.trimEnd()}

  <script>
    import '../scripts/${slug}.js';
  </script>
</Base>
`;

write(`src/styles/${slug}.css`, cssOut);
write(`src/scripts/${slug}.js`, jsOut);
write(`src/pages/${slug}.astro`, page);
