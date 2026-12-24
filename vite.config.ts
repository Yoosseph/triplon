import { defineConfig, type Plugin } from 'vite'
import { parse } from 'yaml'
import { product } from './app/config.ts'
import { knowledgePlugin } from './scripts/vite-knowledge.ts'

/** Fills %PRODUCT_NAME%, %TAGLINE% and %LINE% in index.html from app/config.ts. */
function productPlugin(): Plugin {
  return {
    name: 'product',
    transformIndexHtml: (html) =>
      html.replaceAll('%PRODUCT_NAME%', product.name).replaceAll('%TAGLINE%', product.tagline).replaceAll('%LINE%', product.line),
  }
}

/** Lets the app import the photo credits as data. */
function creditsPlugin(): Plugin {
  return {
    name: 'credits',
    transform: (code, id) =>
      id.endsWith('/images/credits.yaml') ? { code: `export default ${JSON.stringify(parse(code))}`, map: null } : undefined,
  }
}

export default defineConfig({
  root: 'app',
  // The site is served from https://yoosseph.github.io/tripwise/
  base: '/tripwise/',
  plugins: [knowledgePlugin(), productPlugin(), creditsPlugin()],
  server: { fs: { allow: ['..'] } },
  build: { outDir: '../dist', emptyOutDir: true },
})
