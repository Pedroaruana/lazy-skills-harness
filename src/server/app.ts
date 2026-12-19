import { randomUUID } from 'node:crypto'
import { appendFile, mkdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { Hono } from 'hono'
import { secureHeaders } from 'hono/secure-headers'
import { streamSSE } from 'hono/streaming'
import { z } from 'zod'
import { loadedFromEvents, type LoopEvent } from '../core/events.ts'
import { buildOverview, groupIndex, type SkillGroup } from '../core/groups.ts'
import { runLoop } from '../core/loop.ts'
import type { ModelClient } from '../core/model.ts'
import { buildSystemPrompt, readSkillBody, type SkillMeta } from '../core/skills.ts'
import { reportFrom, type SkillCounts } from '../core/tokens.ts'
import { createToolRunner } from '../core/tools.ts'
import { createRun, type Run } from './runs.ts'

export type AppDeps = {
  skills: SkillMeta[]
  counts: SkillCounts
  // uma instancia nova por run
  model: () => ModelClient
  // pasta onde run_command e read_file operam
  workspace: string
  runsDir: string
  replayFile: string
  // false no deploy publico: so replay, nenhum comando de visitante
  allowLive: boolean
  // agrupamento oficial do ECC. Sem ele, tudo cai em "outros"
  groups?: SkillGroup[]
  profile?: string | null
  replayDelayMs?: number
  maxIterations?: number
  permissionTimeoutMs?: number
}

const MAX_RUNS_IN_MEMORY = 50

const createRunBody = z.object({
  task: z.string().trim().min(1).max(2000),
  mode: z.enum(['live', 'replay']).default('live'),
})
const permissionBody = z.object({ allow: z.boolean() })

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

export const createApp = (deps: AppDeps) => {
  const app = new Hono()
  // o front so carrega recursos do proprio site. style-src permite inline por causa dos style={} do React
  app.use(
    '*',
    secureHeaders({
      contentSecurityPolicy: {
        defaultSrc: ["'self'"],
        imgSrc: ["'self'", 'data:'],
        // o Vite embute fontes pequenas como data:
        fontSrc: ["'self'", 'data:'],
        styleSrc: ["'self'", "'unsafe-inline'"],
        connectSrc: ["'self'"],
        frameAncestors: ["'none'"],
        objectSrc: ["'none'"],
        baseUri: ["'self'"],
      },
    }),
  )
  const runs = new Map<string, Run>()
  const bodyOf = (name: string) => deps.skills.find((s) => s.name === name)

  const readReplay = () =>
    readFile(deps.replayFile, 'utf8')
      .then((text) =>
        text
          .split('\n')
          .filter(Boolean)
          .map((l) => JSON.parse(l) as LoopEvent),
      )
      .catch(() => null)

  const persist = async (run: Run) => {
    try {
      await mkdir(deps.runsDir, { recursive: true })
      await appendFile(
        join(deps.runsDir, `${run.id}.jsonl`),
        `${run.events.map((e) => JSON.stringify(e)).join('\n')}\n`,
      )
    } catch (error) {
      console.error('could not save run', error)
    }
  }

  const startLive = (run: Run, task: string) => {
    void runLoop({
      model: deps.model(),
      system: buildSystemPrompt(deps.skills),
      task,
      tools: createToolRunner({ skills: deps.skills, root: deps.workspace }),
      askPermission: run.ask,
      maxIterations: deps.maxIterations,
      onEvent: run.push,
    })
      .then(() => persist(run))
      .catch((error: unknown) => {
        run.push({ type: 'done', reason: 'error', text: error instanceof Error ? error.message : String(error) })
      })
  }

  const startReplay = (run: Run, events: LoopEvent[]) => {
    void (async () => {
      for (const event of events) {
        await sleep(deps.replayDelayMs ?? 400)
        run.push(event)
      }
      if (!run.finished) run.push({ type: 'done', reason: 'final', text: '' })
    })()
  }

  app.get('/health', (c) => c.json({ ok: true }))

  app.get('/api/config', (c) =>
    c.json({ allowLive: deps.allowLive, skillCount: deps.skills.length, profile: deps.profile ?? null }),
  )

  const groupOf = groupIndex(deps.groups ?? [])
  const overview = buildOverview(deps.skills, deps.counts, deps.groups ?? [])

  app.get('/api/skills', (c) =>
    c.json(
      deps.skills.map((s) => ({
        name: s.name,
        description: s.description,
        tokens: deps.counts.bodies.get(s.name) ?? 0,
        group: groupOf.get(s.name) ?? 'outros',
      })),
    ),
  )

  app.get('/api/overview', (c) => c.json(overview))

  app.get('/api/skills/:name', async (c) => {
    const skill = bodyOf(c.req.param('name'))
    if (!skill) return c.json({ error: 'skill not found' }, 404)
    return c.json({ name: skill.name, description: skill.description, body: await readSkillBody(skill) })
  })

  // relatorio estatico: todas as skills contra so o catalogo
  app.get('/api/context', (c) => c.json(reportFrom(deps.counts, [])))

  app.post('/api/runs', async (c) => {
    const body = createRunBody.safeParse(await c.req.json().catch(() => null))
    if (!body.success) return c.json({ error: 'invalid body' }, 400)
    const { task, mode } = body.data
    if (mode === 'live' && !deps.allowLive) return c.json({ error: 'live mode is disabled on this server' }, 403)

    const replay = mode === 'replay' ? await readReplay() : null
    if (mode === 'replay' && !replay) return c.json({ error: 'no replay available' }, 404)

    const run = createRun(randomUUID(), mode, deps.permissionTimeoutMs)
    runs.set(run.id, run)
    if (runs.size > MAX_RUNS_IN_MEMORY) runs.delete(runs.keys().next().value ?? '')
    if (replay) startReplay(run, replay)
    else startLive(run, task)
    return c.json({ id: run.id }, 201)
  })

  app.get('/api/runs/:id', (c) => {
    const run = runs.get(c.req.param('id'))
    if (!run) return c.json({ error: 'run not found' }, 404)
    const pending = [...run.pending].map(([id, summary]) => ({ id, summary }))
    return c.json({ id: run.id, mode: run.mode, finished: run.finished, pending, loaded: loadedFromEvents(run.events) })
  })

  app.get('/api/runs/:id/events', (c) => {
    const run = runs.get(c.req.param('id'))
    if (!run) return c.json({ error: 'run not found' }, 404)
    return streamSSE(c, async (stream) => {
      let aborted = false
      stream.onAbort(() => {
        aborted = true
      })
      let next = 0
      while (!aborted) {
        while (next < run.events.length) {
          const event = run.events[next]
          if (event) await stream.writeSSE({ id: String(next), event: event.type, data: JSON.stringify(event) })
          next++
        }
        if (run.finished) return
        await run.waitForMore()
      }
    })
  })

  app.post('/api/runs/:id/permissions/:callId', async (c) => {
    const run = runs.get(c.req.param('id'))
    if (!run) return c.json({ error: 'run not found' }, 404)
    const body = permissionBody.safeParse(await c.req.json().catch(() => null))
    if (!body.success) return c.json({ error: 'invalid body' }, 400)
    if (!run.answer(c.req.param('callId'), body.data.allow)) return c.json({ error: 'no pending permission' }, 404)
    return c.json({ ok: true })
  })

  app.get('/api/runs/:id/metrics', (c) => {
    const run = runs.get(c.req.param('id'))
    if (!run) return c.json({ error: 'run not found' }, 404)
    return c.json(reportFrom(deps.counts, loadedFromEvents(run.events)))
  })

  return app
}
