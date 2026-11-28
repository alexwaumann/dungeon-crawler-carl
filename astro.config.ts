import preact from '@astrojs/preact';
import { defineConfig } from 'astro/config';
import { dccData } from './src/lib/vite-plugin';

// Set BASE_PATH (e.g. "/dcc/") to serve from a sub-path. Default: domain root.
const base = process.env.BASE_PATH || '/';

export default defineConfig({
  base,
  output: 'static',
  trailingSlash: 'ignore',
  build: { format: 'directory' },
  integrations: [preact()],
  vite: { plugins: [dccData()] },
  devToolbar: { enabled: false },
});
