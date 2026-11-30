import { defineConfig, type Plugin } from 'vite';
import { portfolio } from './src/data/portfolio';
import { zones } from './src/data/zones';
import { renderClassic } from './src/presentation/templates';

/**
 * Pre-renders the classic (2D) view into index.html so the content is in the
 * HTML for crawlers, no-JS visitors and devices without WebGL.
 */
function prerenderClassic(): Plugin {
  return {
    name: 'prerender-classic',
    transformIndexHtml: (html) => html.replace('<!--classic-->', renderClassic(portfolio, zones)),
  };
}

/**
 * Content-Security-Policy for the production build only (the dev server needs
 * inline scripts and websockets for HMR). 'wasm-unsafe-eval' is required by the
 * Rapier physics engine's WebAssembly module.
 */
const CSP = [
  "default-src 'self'",
  "script-src 'self' 'wasm-unsafe-eval'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://img.youtube.com",
  "font-src 'self'",
  "connect-src 'self'",
  "media-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join('; ');

function securityHeaders(): Plugin {
  return {
    name: 'security-meta',
    apply: 'build',
    transformIndexHtml: (html) =>
      html.replace('<!--csp-->', `<meta http-equiv="Content-Security-Policy" content="${CSP}">`),
  };
}

export default defineConfig({
  base: '/',
  plugins: [prerenderClassic(), securityHeaders()],
  // Allow sharing a local preview through a Cloudflare quick tunnel (`cloudflared tunnel --url`).
  preview: { allowedHosts: ['.trycloudflare.com'] },
  build: {
    target: 'es2022',
    assetsInlineLimit: 0,
    // Rapier ships its ~3 MB WebAssembly engine inline; it only loads for the immersive view.
    chunkSizeWarningLimit: 4500,
    rollupOptions: {
      output: {
        manualChunks: {
          three: ['three'],
          physics: ['@dimforge/rapier3d-compat'],
          post: ['postprocessing'],
        },
      },
    },
  },
});
