import { existsSync } from 'node:fs'
import { relative, resolve } from 'node:path'
import { serveStatic } from '@hono/node-server/serve-static'
import type { Hono } from 'hono'

// serve o front compilado (web/dist). Sem a pasta, a API roda sozinha e o Vite cuida do front em desenvolvimento.
// Deve ser chamado depois de createApp: as rotas da API ja registradas tem prioridade
export const mountStatic = (app: Hono, dir: string) => {
  const root = resolve(dir)
  if (!existsSync(resolve(root, 'index.html'))) return false
  app.use('/*', serveStatic({ root: relative(process.cwd(), root) || '.' }))
  return true
}
