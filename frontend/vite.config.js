import fs from 'node:fs'
import path from 'node:path'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { Scanner } from '@tailwindcss/oxide'

function touchFallbackStyles(root) {
  try {
    const now = new Date()
    fs.utimesSync(path.join(root, 'src/index.css'), now, now)
    return true
  } catch {
    return false
  }
}

function tailwindSourceFallback() {
  let root = ''
  let needsFallback = false

  const collectCandidateFiles = () => {
    const files = []

    const walk = (dir) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        if (entry.name === 'node_modules' || entry.name === 'dist' || entry.name.startsWith('.')) continue

        const fullPath = path.join(dir, entry.name)
        if (entry.isDirectory()) {
          walk(fullPath)
        } else if (/\.(jsx?|tsx?|html)$/.test(entry.name)) {
          files.push(fullPath)
        }
      }
    }

    const srcDir = path.join(root, 'src')
    if (fs.existsSync(srcDir)) walk(srcDir)

    const indexPath = path.join(root, 'index.html')
    if (fs.existsSync(indexPath)) files.push(indexPath)

    return files
  }

  return {
    name: 'tailwind-source-fallback',
    enforce: 'pre',

    configResolved(config) {
      root = config.root

      const scanner = new Scanner({
        sources: [{ base: root, pattern: '**/*', negated: false }],
      })
      scanner.scan()
      needsFallback = scanner.files.length === 0
    },

    transform(code, id) {
      if (!needsFallback) return

      const cleanId = id.split('?')[0].replace(/\\/g, '/')
      if (!cleanId.endsWith('/src/index.css')) return

      const files = collectCandidateFiles()
      const scanner = new Scanner({ sources: [] })
      const candidates = new Set()

      for (const file of files) {
        const contents = fs.readFileSync(file, 'utf8')
        const extension = path.extname(file).slice(1)
        for (const candidate of scanner.scanFiles([{ content: contents, extension }])) {

          if (candidate && !/[\s"\\]/.test(candidate)) candidates.add(candidate)
        }
      }

      for (const file of files) this.addWatchFile(file)

      return {
        code: `${code}\n@source inline("${[...candidates].join(' ')}");\n`,
        map: null,
      }
    },

    handleHotUpdate({ file, modules, server }) {
      if (!needsFallback) return

      const normalized = file.replace(/\\/g, '/')
      if (normalized.endsWith('/src/index.css')) return
      if (!normalized.includes('/src/') && !normalized.endsWith('/index.html')) return

      const cssModules = [...server.moduleGraph.idToModuleMap.values()].filter(
        (module) => module.id && module.id.replace(/\\/g, '/').endsWith('/src/index.css'),
      )
      if (cssModules.length === 0) return

      for (const cssModule of cssModules) server.moduleGraph.invalidateModule(cssModule)

      touchFallbackStyles(root)

      return [...new Set([...modules, ...cssModules])]
    },
  }
}

export default defineConfig({
  plugins: [
    tailwindSourceFallback(),
    react(),
    tailwindcss(),
  ],
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:8081',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api/, ''),
      },
      '/uploads': {
        target: 'http://localhost:8081',
        changeOrigin: true,
      },
    },
  },
})
