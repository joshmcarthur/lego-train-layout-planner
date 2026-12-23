// @ts-check
import { defineConfig } from 'astro/config';
import lit from '@astrojs/lit';
import { VitePWA } from 'vite-plugin-pwa';

const pwa = VitePWA({
  // Ask before updating: a new version must not reload the page mid-edit.
  registerType: 'prompt',
  manifest: false,
  workbox: {
    globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2,webmanifest}'],
    // Pages are static, so editor/?s=… is still the editor page.
    ignoreURLParametersMatching: [/.*/],
    navigateFallback: '/lego-train-layout-planner/index.html',
    navigateFallbackDenylist: [/^\/api\//],
  },
  devOptions: {
    enabled: true,
  },
});

/**
 * Write the service worker once every page exists. The plugin normally does this
 * when Vite's client build ends, which Astro does not trigger.
 *
 * @type {import('astro').AstroIntegration}
 */
const serviceWorker = {
  name: 'service-worker',
  hooks: {
    'astro:build:done': async () => {
      const plugin = pwa.find(({ name }) => name === 'vite-plugin-pwa');
      if (!plugin) {
        throw new Error('vite-plugin-pwa changed: cannot generate the service worker');
      }
      await plugin.api.generateSW();
    },
  },
};

// https://astro.build/config
export default defineConfig({
  srcDir: './src/apps/web',
  publicDir: './public',
  site: 'https://joshmcarthur.github.io',
  base: '/lego-train-layout-planner',
  trailingSlash: 'always',
  integrations: [lit(), serviceWorker],
  vite: {
    plugins: [pwa],
  },
});
