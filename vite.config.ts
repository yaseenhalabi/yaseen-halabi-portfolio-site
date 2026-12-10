import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { defineConfig, type PreviewServer, type ViteDevServer } from 'vite'
import tailwindcss from '@tailwindcss/vite'
import App from './src/App.tsx'
import Life from './src/Life.tsx'
import Projects from './src/Projects.tsx'

function galleryRoutes(server: ViteDevServer | PreviewServer) {
  server.middlewares.use((req, _res, next) => {
    req.url = req.url?.replace(/^\/(projects|life)(?=\?|$)/, '/$1/index.html')
    next()
  })
}

export default defineConfig({
  appType: 'mpa',
  plugins: [
    tailwindcss(),
    {
      name: 'portfolio-pages',
      configureServer: galleryRoutes,
      configurePreviewServer: galleryRoutes,
      transformIndexHtml: {
        order: 'pre',
        handler(html, { path }) {
          if (html.includes('<!-- gallery -->')) {
            const Page = path.split('/').includes('life') ? Life : Projects
            return html.replace('<!-- gallery -->', () => renderToStaticMarkup(createElement(Page)))
          }
          return html.replace('<!-- parked drive and timeline -->', () => renderToStaticMarkup(createElement(App)))
        },
      },
    },
  ],
  build: {
    assetsInlineLimit: (path) => path.endsWith('/drive-title.woff2'),
    rolldownOptions: {
      input: ['index.html', 'life/index.html', 'projects/index.html'],
      output: { codeSplitting: { groups: [{ name: 'three', test: /node_modules\/three\// }] } },
    },
  },
})
