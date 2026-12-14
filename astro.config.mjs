import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

// Project Pages site for CharlesMcGowen/CharlesMcGowenBlog:
// served at https://charlesmcgowen.github.io/CharlesMcGowenBlog/
export default defineConfig({
  site: 'https://charlesmcgowen.github.io',
  base: '/CharlesMcGowenBlog',
  output: 'static',
  trailingSlash: 'always',
  integrations: [sitemap()],
});
