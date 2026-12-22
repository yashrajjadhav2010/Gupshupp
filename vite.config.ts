import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig, Plugin} from 'vite';
import {VitePWA, VitePWAOptions} from 'vite-plugin-pwa';

const pwaManifest: VitePWAOptions['manifest'] = {
  id: '/',
  name: 'Tashaan',
  short_name: 'Tashaan',
  description:
    'Tashaan — A modern Gen-Z social messenger, real-time moments, blinks, sparks, and expressive group chat experience.',
  theme_color: '#05030A',
  background_color: '#05030A',
  display: 'standalone',
  start_url: '/',
  scope: '/',
  icons: [
    {
      src: '/pwa-192x192.png',
      sizes: '192x192',
      type: 'image/png',
      purpose: 'any',
    },
    {
      src: '/pwa-512x512.png',
      sizes: '512x512',
      type: 'image/png',
      purpose: 'any',
    },
    {
      src: '/pwa-maskable-512x512.png',
      sizes: '512x512',
      type: 'image/png',
      purpose: 'maskable',
    },
  ],
};

function pwaSafeDevPlugin(hmrEnabled: boolean): Plugin {
  return {
    name: 'pwa-safe-dev',
    apply: 'serve',
    configureServer(server) {
      if (!hmrEnabled) {
        server.middlewares.use((req, res, next) => {
          if (req.url === '/manifest.webmanifest') {
            res.statusCode = 200;
            res.setHeader('Content-Type', 'application/manifest+json');
            res.end(JSON.stringify(pwaManifest, null, 2));
            return;
          }
          next();
        });
      }
    },
    transformIndexHtml(html) {
      if (!hmrEnabled && !html.includes('manifest.webmanifest')) {
        return html.replace(
          '</head>',
          '    <link rel="manifest" href="/manifest.webmanifest" />\n  </head>',
        );
      }
      return html;
    },
    transform(code, id) {
      if (
        id.includes('pwa-entry-point-loaded') &&
        code.includes('import.meta.hot.send')
      ) {
        return code.replace(
          /import\.meta\.hot\.send\(([^)]+)\);?/g,
          `if (import.meta.hot) {
            import.meta.hot.on('vite:ws:connect', () => {
              Promise.resolve(import.meta.hot?.send($1)).catch(() => {});
            });
          }`,
        );
      }
      return null;
    },
  };
}

export default defineConfig(() => {
  const hmrEnabled = process.env.DISABLE_HMR !== 'true';

  return {
    plugins: [
      react(),
      tailwindcss(),
      pwaSafeDevPlugin(hmrEnabled),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: [
          'icon.svg',
          'apple-touch-icon.png',
          'pwa-192x192.png',
          'pwa-512x512.png',
          'pwa-maskable-512x512.png',
          'og-share.png',
          'push-sw.js',
          'robots.txt',
          'sitemap.xml',
        ],
        manifest: pwaManifest,
        workbox: {
          importScripts: ['/push-sw.js'],
          globPatterns: ['**/*.{js,css,html,ico,png,svg,woff,woff2}'],
          maximumFileSizeToCacheInBytes: 12 * 1024 * 1024,
          navigateFallbackDenylist: [/^\/api\//, /^\/socket\.io/, /^\/robots\.txt$/, /^\/sitemap\.xml$/],
          runtimeCaching: [
            {
              urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'google-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'gstatic-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /^https:\/\/res\.cloudinary\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'gupshup-media-cache',
                expiration: {
                  maxEntries: 150,
                  maxAgeSeconds: 60 * 60 * 24 * 30,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /^https:\/\/api\.dicebear\.com\/.*/i,
              handler: 'StaleWhileRevalidate',
              options: {
                cacheName: 'gupshup-avatars-cache',
                expiration: {
                  maxEntries: 100,
                  maxAgeSeconds: 60 * 60 * 24 * 30,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
          ],
        },
        devOptions: {
          enabled: hmrEnabled,
          type: 'module',
        },
      }),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    build: {
      rollupOptions: {
        output: {
          manualChunks: (id: string) => {
            if (id.includes('node_modules/three')) {
              return 'three';
            }
            return undefined;
          },
        },
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
