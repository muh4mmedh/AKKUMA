import { defineConfig } from 'vite';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { stones } from './src/stones.js';

const SITE_URL = 'https://celestine-gems.netlify.app';
const root = import.meta.dirname;

// <!-- @include name --> → partials/name.html (shared nav, contact form, footer, icons)
const includePartials = () => ({
  name: 'include-partials',
  transformIndexHtml: {
    order: 'pre',
    handler: (html) =>
      html.replace(/<!--\s*@include\s+([\w-]+)\s*-->/g, (_, name) => readFileSync(resolve(root, 'partials', `${name}.html`), 'utf8')),
  },
});

// Pretty URLs in dev/preview, mirroring the Netlify rewrites in netlify.toml.
const rewrite = (req, _res, next) => {
  if (req.url.startsWith('/stones/')) req.url = '/stone.html';
  else if (/^\/credits\/?(\?|$)/.test(req.url)) req.url = '/credits.html';
  else if (/^\/collection\/?(\?|$)/.test(req.url)) req.url = req.url.replace(/^\/collection\/?/, '/collection.html');
  next();
};
const prettyUrls = () => ({
  name: 'pretty-urls',
  configureServer(server) {
    server.middlewares.use(rewrite);
  },
  configurePreviewServer(server) {
    server.middlewares.use(rewrite);
  },
});

const sitemap = () => ({
  name: 'sitemap',
  generateBundle() {
    const urls = ['/', '/collection', ...stones.map((s) => `/stones/${s.slug}`)];
    this.emitFile({
      type: 'asset',
      fileName: 'sitemap.xml',
      source: `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls
        .map((u) => `  <url><loc>${SITE_URL}${u}</loc></url>`)
        .join('\n')}\n</urlset>\n`,
    });
    this.emitFile({ type: 'asset', fileName: 'robots.txt', source: `User-agent: *\nAllow: /\nSitemap: ${SITE_URL}/sitemap.xml\n` });
  },
});

export default defineConfig({
  base: '/',
  plugins: [includePartials(), prettyUrls(), sitemap()],
  build: {
    chunkSizeWarningLimit: 900,
    rollupOptions: {
      input: {
        home: resolve(root, 'index.html'),
        collection: resolve(root, 'collection.html'),
        stone: resolve(root, 'stone.html'),
        credits: resolve(root, 'credits.html'),
        notFound: resolve(root, '404.html'),
      },
    },
  },
});
