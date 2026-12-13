import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import react from '@vitejs/plugin-react'
import { build, defineConfig, type Plugin, type ResolvedConfig } from 'vite'
import { runtimeName, scriptFile, startMarker } from './src/runtime/integration.ts'

function portableRide(): Plugin {
  let config: ResolvedConfig
  let pending: Promise<string> | undefined

  async function compile() {
    const [license, threeLicense, result] = await Promise.all([
      readFile(resolve(config.root, 'LICENSE'), 'utf8'),
      readFile(resolve(config.root, 'node_modules/three/LICENSE'), 'utf8'),
      build({
        root: config.root,
        configFile: false,
        mode: config.mode,
        publicDir: false,
        logLevel: 'error',
        build: {
          write: false,
          copyPublicDir: false,
          reportCompressedSize: false,
          lib: { entry: resolve(config.root, 'src/runtime/entry.ts'), name: runtimeName, formats: ['iife'] },
        },
      }),
    ])
    const bundle = Array.isArray(result) ? result[0] : result
    const script = 'output' in bundle ? bundle.output.find(asset => asset.type === 'chunk') : undefined
    if (!script) throw new Error('The standalone railway could not be built.')
    return '/*!\n' + license.trim() + '\n\n' + threeLicense.trim() + '\n*/\n' +
      'if (typeof ' + runtimeName + ' === "undefined") {\n' + script.code + '}\n' + startMarker + '{});\n'
  }

  return {
    name: 'standalone-new-year-railway',
    configResolved(resolved) { config = resolved },
    configureServer(server) {
      server.watcher.on('all', (_event, file) => {
        if (file.startsWith(resolve(config.root, 'src') + '/')) pending = undefined
      })
      server.middlewares.use(async (request, response, next) => {
        if (request.url?.split('?')[0] !== config.base + scriptFile) { next(); return }
        try {
          pending ??= compile()
          response.setHeader('Content-Type', 'text/javascript; charset=utf-8')
          response.setHeader('Cache-Control', 'no-cache')
          response.end(await pending)
        } catch (error) {
          pending = undefined
          next(error)
        }
      })
    },
    async generateBundle() {
      this.emitFile({ type: 'asset', fileName: scriptFile, source: await compile() })
    },
  }
}

export default defineConfig({
  plugins: [react(), portableRide()],
  build: {
    license: true,
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: 'three-core', test: /\/three\/build\/three\.core\.js$/ },
            { name: 'three-webgl', test: /\/three\/build\/three\.module\.js$/ },
          ],
        },
      },
    },
  },
})
