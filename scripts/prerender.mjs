/*
  Writes dist/<route>/index.html for every URL in public/sitemap.xml, with the page's own
  content, title, description, canonical and Open Graph tags. Netlify serves these files
  before the SPA fallback in public/_redirects. A route that fails keeps the SPA shell.
*/
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Writable } from 'node:stream';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');
const { render } = await import(pathToFileURL(path.join(root, 'dist-ssr/entry-server.js')).href);
const template = fs.readFileSync(path.join(dist, 'index.html'), 'utf8');
const routes = [...fs.readFileSync(path.join(root, 'public/sitemap.xml'), 'utf8').matchAll(/<loc>https:\/\/uimitra\.com([^<]*)<\/loc>/g)]
  .map((m) => m[1] || '/');

// head tags the page sets itself through <Seo>; the static copies in index.html are dropped
const STATIC = [
  /<title>[\s\S]*?<\/title>/,
  /<meta name="description"[^>]*>/,
  /<link rel="canonical"[^>]*>/,
  /<meta property="og:(?:url|title|description|image)"[^>]*>/g,
  /<meta name="twitter:(?:title|description|image)"[^>]*>/g,
];

let ok = 0;
for (const route of routes) {
  try {
    const r = await render(route);
    const html = await new Promise((resolve) => {
      let buf = '';
      r.pipe(new Writable({ write(c, _e, cb) { buf += c.toString(); cb(); }, final(cb) { resolve(buf); cb(); } }));
    });
    const helmet = r.helmet();
    if (!html.trim()) throw new Error('empty render');
    let page = template;
    const head = ['title', 'meta', 'link'].map((k) => helmet[k]?.toString() ?? '').join('');
    if (head.includes('<title')) for (const re of STATIC) page = page.replace(re, '');
    page = page.replace('</head>', `${head}</head>`).replace('<div id="root"></div>', `<div id="root">${html}</div>`);
    const out = route === '/' ? path.join(dist, 'index.html') : path.join(dist, route, 'index.html');
    fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.writeFileSync(out, page);
    ok++;
  } catch (e) {
    console.warn(`prerender skipped ${route}: ${e.message}`);
  }
}
fs.rmSync(path.join(root, 'dist-ssr'), { recursive: true, force: true });
console.log(`prerendered ${ok}/${routes.length} routes`);
