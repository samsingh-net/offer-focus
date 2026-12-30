import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

/**
 * Build the whole app into ONE self-contained index.html:
 *  - JS and CSS are inlined, so the file opens straight from disk (file://)
 *    and makes zero network requests.
 *  - A Content-Security-Policy is injected that only allows the exact inline
 *    script (by hash) and blocks every outbound connection. This is what makes
 *    the "nothing is sent" promise checkable by anyone in DevTools.
 */
/**
 * `npm run build:deploy` sets OFFER_DEPLOY_OUT to the folder the upload copy is built into.
 * The page uses only relative paths and has no external files, so it works from any
 * address, including a subpath such as /offer-focus/.
 */
const DEPLOY = Boolean(process.env.OFFER_DEPLOY_OUT);
/** Public address of the deploy copy, with a trailing slash. Used only for link and preview tags. */
const SITE_URL = process.env.OFFER_SITE_URL || '';
const SHARE_TITLE = 'Offer Focus: first-offer clarity you can check';
const SHARE_TEXT =
  'Four offers, years 1 to 4, after tax and cost of living, with sources named and linked. Free, runs in your browser, saved only in your browser, never sent.';
/** The feedback page's address (one setting, empty until there is one). Empty means no link. */
const { feedbackUrl = '' } = JSON.parse(readFileSync(new URL('./site.config.json', import.meta.url), 'utf8'));

function singleFileWithCsp() {
  return {
    name: 'offer-focus:single-file-csp',
    apply: 'build',
    enforce: 'post',
    generateBundle(_options, bundle) {
      const htmlName = Object.keys(bundle).find((name) => name.endsWith('.html'));
      if (!htmlName) throw new Error('single-file: no HTML asset in bundle');
      const htmlAsset = bundle[htmlName];
      let html = String(htmlAsset.source);
      const scriptHashes = [];

      for (const [name, item] of Object.entries(bundle)) {
        if (item.type === 'chunk') {
          const code = item.code.replace(/<\/script/gi, '<\\/script');
          const tag = new RegExp(`<script[^>]*src="[^"]*${escapeRegExp(name)}"[^>]*></script>`);
          if (!tag.test(html)) throw new Error(`single-file: no <script> tag found for ${name}`);
          html = html.replace(tag, () => `<script type="module">${code}</script>`);
          scriptHashes.push(`'sha256-${createHash('sha256').update(code).digest('base64')}'`);
          delete bundle[name];
        } else if (name.endsWith('.css')) {
          const css = String(item.source);
          const tag = new RegExp(`<link[^>]*href="[^"]*${escapeRegExp(name)}"[^>]*>`);
          if (!tag.test(html)) throw new Error(`single-file: no <link> tag found for ${name}`);
          html = html.replace(tag, () => `<style>${css}</style>`);
          delete bundle[name];
        }
      }

      const leftovers = Object.keys(bundle).filter((name) => name !== htmlName);
      if (leftovers.length > 0) {
        throw new Error(`single-file: assets were not inlined: ${leftovers.join(', ')}`);
      }

      const csp = [
        "default-src 'none'",
        `script-src ${scriptHashes.join(' ')}`,
        "style-src 'unsafe-inline'",
        'img-src data: blob:',
        'font-src data:',
        "connect-src 'none'",
        "form-action 'none'",
        "base-uri 'none'",
      ].join('; ');
      // Local builds ask search engines not to index them. The deploy build allows it.
      if (!html.includes('<!--ROBOTS-->')) throw new Error('single-file: <!--ROBOTS--> marker missing');
      html = html.replace(
        '<!--ROBOTS-->',
        () =>
          [
            `<meta name="robots" content="${DEPLOY ? 'index, follow' : 'noindex, nofollow'}" />`,
            // The canonical link and preview tags exist only in the deploy copy. Crawlers and chat
            // apps read them; the page itself never loads the preview image.
            ...(DEPLOY && SITE_URL
              ? [
                  `<link rel="canonical" href="${SITE_URL}" />`,
                  `<meta property="og:type" content="website" />`,
                  `<meta property="og:url" content="${SITE_URL}" />`,
                  `<meta property="og:title" content="${SHARE_TITLE}" />`,
                  `<meta property="og:description" content="${SHARE_TEXT}" />`,
                  `<meta property="og:image" content="${SITE_URL}social-preview.png" />`,
                  `<meta property="og:image:width" content="1200" />`,
                  `<meta property="og:image:height" content="630" />`,
                  `<meta property="og:image:alt" content="Offer Focus. Compare job offers after tax and cost of living." />`,
                  `<meta name="twitter:card" content="summary_large_image" />`,
                ]
              : []),
          ].join('\n    '),
      );
      if (!html.includes('<!--CSP-->')) throw new Error('single-file: <!--CSP--> marker missing');
      html = html.replace(
        '<!--CSP-->',
        () => `<meta http-equiv="Content-Security-Policy" content="${csp}" />`,
      );
      htmlAsset.source = html;
    },
  };
}

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export default defineConfig({
  base: './',
  define: { __FEEDBACK_URL__: JSON.stringify(feedbackUrl) },
  plugins: [react(), singleFileWithCsp()],
  build: {
    outDir: process.env.OFFER_DEPLOY_OUT || 'dist',
    emptyOutDir: true,
    target: 'es2022',
    // Inline fonts (woff2) as data: URIs so the single file needs no other files.
    assetsInlineLimit: 1_000_000,
    cssCodeSplit: false,
    modulePreload: false,
    reportCompressedSize: false,
  },
  server: { host: '127.0.0.1', port: 5173, strictPort: false },
  preview: { host: '127.0.0.1', port: 4173, strictPort: false },
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
  },
});
