/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';

/** The Content Security Policy of the built app: only its own scripts, images from itself and from data: and blob: (motifs,
 *  3D textures, the quote's 3D image), inline styles (React's style attributes). Not in the dev server, whose hot reload
 *  runs inline scripts. */
const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "connect-src 'self'",
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'none'",
].join('; ');

const csp = (): Plugin => ({
  name: 'csp',
  apply: 'build',
  transformIndexHtml: () => [{ tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: CSP }, injectTo: 'head-prepend' }],
});

// GitHub Pages serves the app under /<repo>/. BASE_PATH is set by the deploy workflow.
export default defineConfig({
  base: process.env.BASE_PATH ?? '/',
  plugins: [react(), csp()],
  build: {
    // three.js alone is 600 kB and loads only with 3D; warn when a chunk grows past it
    chunkSizeWarningLimit: 700,
    rolldownOptions: {
      output: {
        // Named chunks that change at their own pace, so a browser keeps what did not change: three.js (only with 3D),
        // the calc with the rules, the Foga engine and the cost model (the stand logic), and the rest of the app.
        codeSplitting: {
          groups: [
            { name: 'three', test: /node_modules[\\/]three[\\/]/ },
            { name: 'calc', test: /src[\\/](calc|cost|domain|foga|pricing|rules|catalog)[\\/]/ },
          ],
        },
      },
    },
  },
  test: {
    projects: [
      // Calc, domain, file format, 3D logic: plain node
      { extends: true, test: { name: 'logic', include: ['src/**/*.test.ts'], environment: 'node' } },
      // Components, in a DOM without layout (jsdom): what they show and what a press does, never where it stands
      { extends: true, test: { name: 'ui', include: ['src/**/*.test.tsx'], environment: 'jsdom', setupFiles: ['src/test/setupDom.ts'] } },
    ],
  },
});
