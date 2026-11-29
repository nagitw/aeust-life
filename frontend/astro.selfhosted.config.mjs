import { defineConfig } from 'astro/config';
import defaults from './astro.config.mjs';

export default defineConfig({
  ...defaults,
  site: 'http://192.168.1.131:8080',
  base: '/',
  outDir: './selfhosted-dist',
  vite: {
    ...defaults.vite,
    define: { 'import.meta.env.PUBLIC_STATIC_ONLY': JSON.stringify('true') },
    // This deployment has no API; do not silently proxy a preview to a local API.
    server: { proxy: {} },
    preview: { proxy: {} },
  },
});
