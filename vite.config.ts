import { defineConfig, type Plugin } from 'vite'
import { product } from './app/config.ts'
import { knowledgePlugin } from './scripts/vite-knowledge.ts'

/** Fills %PRODUCT_NAME% and %TAGLINE% in index.html from app/config.ts. */
function productPlugin(): Plugin {
  return {
    name: 'product',
    transformIndexHtml: (html) =>
      html.replaceAll('%PRODUCT_NAME%', product.name).replaceAll('%TAGLINE%', product.tagline),
  }
}

export default defineConfig({
  root: 'app',
  // The site is served from https://yoosseph.github.io/tripwise/
  base: '/tripwise/',
  plugins: [knowledgePlugin(), productPlugin()],
  server: { fs: { allow: ['..'] } },
  build: { outDir: '../dist', emptyOutDir: true },
})
