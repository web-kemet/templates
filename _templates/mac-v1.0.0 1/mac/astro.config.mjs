// @ts-check
import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  // set this to your domain (used for canonical URLs and the sitemap, if you add one)
  site: 'https://preview.themewagon.com',
  base: '/mac/',
  output: 'static',
  build: {
    // pages are emitted as index.html / 404.html, so dist/ also works when opened from disk hosting
    format: 'file',
  },
  vite: {
    plugins: [tailwindcss()],
  },
});
