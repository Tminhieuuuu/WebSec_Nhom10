import { resolve } from 'node:path'
import { createRequire } from 'node:module'
import { pathToFileURL } from 'node:url'

const root = resolve(import.meta.dirname, '..')
const backend = resolve(root, 'backend')
const frontend = resolve(root, 'frontend')

// Nest loads its local .env relative to the current directory.
process.chdir(backend)
const { createApp } = await import('../backend/dist/bootstrap.js')
const requireBackend = createRequire(resolve(backend, 'package.json'))
const requireFrontend = createRequire(resolve(frontend, 'package.json'))
const { ConfigService } = requireBackend('@nestjs/config')
const { createServer } = await import(pathToFileURL(requireFrontend.resolve('vite')).href)
const app = await createApp()
let web
try {
  const port = app.get(ConfigService).getOrThrow('PORT')
  await app.listen(port, '127.0.0.1')
  web = await createServer({ root: frontend, configLoader: 'native', envDir: frontend })
  await web.listen()
  web.printUrls()
  console.log('SecureDocs API http://127.0.0.1:' + port + '/api')
} catch (error) {
  await web?.close()
  await app.close()
  throw error
}
const stop = async () => {
  await web.close()
  await app.close()
}
process.once('SIGINT', stop)
process.once('SIGTERM', stop)
