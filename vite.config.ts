import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';

/** Lets the published page load only its own files, so pictures cannot be sent anywhere. */
const onlyOwnFiles: Plugin = {
  name: 'only-own-files',
  apply: 'build',
  transformIndexHtml: () => [
    {
      tag: 'meta',
      injectTo: 'head-prepend',
      attrs: {
        'http-equiv': 'Content-Security-Policy',
        content: [
          "default-src 'none'",
          "script-src 'self'",
          "worker-src 'self'",
          "style-src 'self'",
          "img-src 'self' blob: data:",
          "font-src 'self' data:",
          "manifest-src 'self'",
          "base-uri 'none'",
          "form-action 'none'",
        ].join('; '),
      },
    },
  ],
};

/** Adds src/offline.js to the published app, with the list of files that it has to save. */
const worksOffline: Plugin = {
  name: 'works-offline',
  apply: 'build',
  enforce: 'post',
  generateBundle(_, bundle) {
    // The app has no text in these alphabets, so browsers never ask for them.
    const unused = /-(cyrillic|vietnamese|latin-ext)-/;
    const built = Object.values(bundle).filter(({ fileName }) => !unused.test(fileName));
    const extra = ['favicon.svg', 'app.webmanifest', 'icon-192.png'];
    const code = readFileSync('src/offline.js', 'utf8');
    // Any change in any file gives the copy another name, and browsers then save it again.
    const version = createHash('sha256').update(code);
    for (const file of built) version.update(file.type === 'chunk' ? file.code : file.source);
    for (const name of extra) version.update(readFileSync(`public/${name}`));
    const files = built.map(({ fileName }) => (fileName === 'index.html' ? './' : fileName));
    this.emitFile({
      type: 'asset',
      fileName: 'offline.js',
      source: [
        `const COPY = 'wackify-${version.digest('hex').slice(0, 12)}';`,
        `const FILES = ${JSON.stringify([...files, ...extra])};`,
        code,
      ].join('\n'),
    });
  },
};

export default defineConfig({
  base: './',
  plugins: [onlyOwnFiles, worksOffline],
  test: { include: ['src/**/*.test.ts'] },
});
