import { defineConfig } from 'astro/config';
import cloudflare from '@astrojs/cloudflare';

const SITE_URL = process.env.SITE_URL || 'https://media.world360hub.com';

export default defineConfig({
  site: SITE_URL,
  output: 'server',
  adapter: cloudflare({
    platformProxy: {
      enabled: true,
    },
    imageService: 'passthrough',
  }),
  build: {
    inlineStylesheets: 'auto',
  },
});
