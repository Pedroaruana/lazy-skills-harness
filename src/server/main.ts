import { mkdir } from 'node:fs/promises'
import { resolve } from 'node:path'
import { serve } from '@hono/node-server'
import { loadConfiguredSkills, loadCounter, modelFromEnv } from '../core/config.ts'
import { loadGroups } from '../core/groups.ts'
import { countSkills } from '../core/tokens.ts'
import { createApp } from './app.ts'
import { mountStatic } from './static.ts'

const env = process.env
const { skills, profile, dir } = await loadConfiguredSkills(env)
const groups = await loadGroups(dir)
const { count, method, tokenizer } = await loadCounter(env)
const counts = await countSkills(skills, count, method, tokenizer)
const workspace = resolve(env.WORKSPACE_DIR ?? 'workspace')
await mkdir(workspace, { recursive: true })

const app = createApp({
  skills,
  counts,
  groups,
  model: () => modelFromEnv(env),
  workspace,
  runsDir: resolve(env.RUNS_DIR ?? 'runs'),
  replayFile: resolve(env.REPLAY_FILE ?? 'data/replay/default.jsonl'),
  allowLive: env.ALLOW_LIVE !== 'false',
  profile,
})

const servingWeb = mountStatic(app, env.WEB_DIR ?? 'web/dist')

const port = Number(env.PORT ?? 3000)
serve({ fetch: app.fetch, port }, () => {
  console.log(
    `api em http://localhost:${port} (${skills.length} skills${profile ? `, perfil ${profile}` : ''}, front ${servingWeb ? 'servido' : 'nao servido'}, live ${env.ALLOW_LIVE === 'false' ? 'desativado' : 'ativo'})`,
  )
})
