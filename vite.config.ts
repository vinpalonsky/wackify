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
          "base-uri 'none'",
          "form-action 'none'",
        ].join('; '),
      },
    },
  ],
};

export default defineConfig({
  base: './',
  plugins: [onlyOwnFiles],
  test: { include: ['src/**/*.test.ts'] },
});
