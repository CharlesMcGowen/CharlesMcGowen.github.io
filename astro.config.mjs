import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

// User Pages site for CharlesMcGowen/CharlesMcGowen.github.io:
// served at https://charlesmcgowen.github.io/
export default defineConfig({
  site: 'https://charlesmcgowen.github.io',
  output: 'static',
  trailingSlash: 'always',
  integrations: [sitemap()],
});
