import { existsSync } from 'node:fs'
import { mkdtemp, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import type { LoopEvent } from '../src/core/events.ts'
import { createMockModel, type ModelReply } from '../src/core/model.ts'
import { loadSkillIndex } from '../src/core/skills.ts'
import { approxCounter, countSkills } from '../src/core/tokens.ts'
import { createApp, type AppDeps } from '../src/server/app.ts'
import { makeSkillsDir, skillFile } from './helpers.ts'

const call = (id: string, name: string, args: Record<string, string>): ModelReply => ({
  text: '',
  toolCalls: [{ id, name, args }],
})
const final = (text: string): ModelReply => ({ text, toolCalls: [] })

const setup = async (replies: ModelReply[] = [], overrides: Partial<AppDeps> = {}) => {
  const skillsDir = await makeSkillsDir({
    a: skillFile('alpha', 'primeira', 'x'.repeat(400)),
    b: skillFile('beta', 'segunda', 'y'.repeat(400)),
  })
  const { skills } = await loadSkillIndex(skillsDir)
  const base = await mkdtemp(join(tmpdir(), 'api-'))
  const app = createApp({
    skills,
    counts: await countSkills(skills, approxCounter, 'approx'),
    model: () => createMockModel(replies),
    workspace: base,
    runsDir: join(base, 'runs'),
    replayFile: join(base, 'replay.jsonl'),
    allowLive: true,
    replayDelayMs: 0,
    ...overrides,
  })
  const post = (path: string, body: unknown) =>
    app.request(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
  const startRun = async (task = 'faca algo', mode = 'live') => {
    const res = await post('/api/runs', { task, mode })
    return { res, id: ((await res.json()) as { id: string }).id }
  }
  const state = async (id: string) =>
    (await (await app.request(`/api/runs/${id}`)).json()) as {
      finished: boolean
      pending: { id: string; summary: string }[]
    }
  const sse = async (id: string) => (await app.request(`/api/runs/${id}/events`)).text()
  return { app, base, post, startRun, state, sse }
}

const eventsOf = (sse: string) =>
  sse
    .split('\n\n')
    .map((block) => /^data: (.*)$/m.exec(block)?.[1])
    .filter((d): d is string => Boolean(d))
    .map((d) => JSON.parse(d) as LoopEvent)

describe('catalogo', () => {
  it('responde health', async () => {
    const { app } = await setup()
    expect(await (await app.request('/health')).json()).toEqual({ ok: true })
  })

  it('envia cabecalhos de seguranca em todas as respostas', async () => {
    const { app } = await setup()
    const res = await app.request('/health')
    expect(res.headers.get('x-content-type-options')).toBe('nosniff')
    expect(res.headers.get('content-security-policy')).toContain("default-src 'self'")
    expect(res.headers.get('content-security-policy')).toContain("frame-ancestors 'none'")
    expect(res.headers.get('content-security-policy')).toContain("font-src 'self' data:")
  })

  it('informa a configuracao', async () => {
    const { app } = await setup([], { allowLive: false, profile: 'demo' })
    expect(await (await app.request('/api/config')).json()).toEqual({
      allowLive: false,
      skillCount: 2,
      profile: 'demo',
    })
  })

  it('lista skills com tokens', async () => {
    const { app } = await setup()
    const list = (await (await app.request('/api/skills')).json()) as { name: string; tokens: number }[]
    expect(list.map((s) => s.name)).toEqual(['alpha', 'beta'])
    expect(list.every((s) => s.tokens > 0)).toBe(true)
  })

  it('inclui o grupo de cada skill e o resumo por grupo', async () => {
    const { app } = await setup([], { groups: [{ id: 'security', skills: ['alpha'] }] })
    const list = (await (await app.request('/api/skills')).json()) as { name: string; group: string }[]
    expect(list.map((s) => s.group)).toEqual(['security', 'outros'])
    const overview = (await (await app.request('/api/overview')).json()) as {
      groups: { id: string; count: number }[]
      stats: { skills: number }
    }
    expect(overview.groups.map((g) => g.id).sort()).toEqual(['outros', 'security'])
    expect(overview.stats.skills).toBe(2)
  })

  it('devolve o corpo de uma skill e 404 para inexistente', async () => {
    const { app } = await setup()
    const ok = (await (await app.request('/api/skills/alpha')).json()) as { body: string }
    expect(ok.body).toContain('xxxx')
    expect((await app.request('/api/skills/nope')).status).toBe(404)
  })

  it('devolve o relatorio de contexto estatico', async () => {
    const { app } = await setup()
    const r = (await (await app.request('/api/context')).json()) as {
      skillCount: number
      lazy: number
      allSkills: number
    }
    expect(r.skillCount).toBe(2)
    expect(r.lazy).toBeLessThan(r.allSkills)
  })
})

describe('runs', () => {
  it('rejeita corpo invalido', async () => {
    const { post } = await setup()
    expect((await post('/api/runs', { task: '' })).status).toBe(400)
    expect((await post('/api/runs', { mode: 'live' })).status).toBe(400)
  })

  it('bloqueia modo live quando desabilitado', async () => {
    const { startRun } = await setup([], { allowLive: false })
    expect((await startRun()).res.status).toBe(403)
  })

  it('retorna 404 para run inexistente', async () => {
    const { app, post } = await setup()
    expect((await app.request('/api/runs/x')).status).toBe(404)
    expect((await app.request('/api/runs/x/events')).status).toBe(404)
    expect((await post('/api/runs/x/permissions/1', { allow: true })).status).toBe(404)
  })

  it('roda sem ferramenta e transmite os eventos por SSE', async () => {
    const { app, startRun } = await setup([final('pronto')])
    const { id } = await startRun()
    const events = eventsOf(await (await app.request(`/api/runs/${id}/events`)).text())
    expect(events.map((e) => e.type)).toEqual(['model_turn', 'done'])
  })

  it('pausa em run_command ate a permissao e executa quando permitida', async () => {
    const { post, startRun, state, sse } = await setup([
      call('1', 'run_command', { command: 'node -e "console.log(123)"' }),
      final('ok'),
    ])
    const { id } = await startRun()
    const stream = sse(id)

    await vi.waitFor(async () => expect((await state(id)).pending).toHaveLength(1))
    expect((await state(id)).pending[0]?.summary).toContain('run_command')
    expect((await post(`/api/runs/${id}/permissions/1`, { allow: true })).status).toBe(200)

    const events = eventsOf(await stream)
    expect(events.find((e) => e.type === 'permission_result')).toMatchObject({ allowed: true })
    expect(events.find((e) => e.type === 'tool_result')).toMatchObject({ ok: true })
    expect(events.at(-1)).toMatchObject({ type: 'done', reason: 'final' })
  })

  it('nao executa quando a permissao e negada', async () => {
    const { post, startRun, state, sse } = await setup([call('1', 'run_command', { command: 'echo oi' }), final('ok')])
    const { id } = await startRun()
    const stream = sse(id)
    await vi.waitFor(async () => expect((await state(id)).pending).toHaveLength(1))
    await post(`/api/runs/${id}/permissions/1`, { allow: false })
    const events = eventsOf(await stream)
    expect(events.find((e) => e.type === 'tool_result')).toMatchObject({ ok: false, output: 'denied by user' })
  })

  it('nega sozinha quando ninguem responde a tempo', async () => {
    const { app, startRun } = await setup([call('1', 'run_command', { command: 'echo oi' }), final('ok')], {
      permissionTimeoutMs: 20,
    })
    const { id } = await startRun()
    const events = eventsOf(await (await app.request(`/api/runs/${id}/events`)).text())
    expect(events.find((e) => e.type === 'permission_result')).toMatchObject({ allowed: false })
  })

  it('rejeita resposta para permissao inexistente ou corpo invalido', async () => {
    const { post, startRun } = await setup([final('ok')])
    const { id } = await startRun()
    expect((await post(`/api/runs/${id}/permissions/zzz`, { allow: true })).status).toBe(404)
    expect((await post(`/api/runs/${id}/permissions/zzz`, { allow: 'sim' })).status).toBe(400)
  })

  it('calcula as metricas com as skills realmente carregadas e grava a run', async () => {
    const { app, base, startRun } = await setup([call('1', 'load_skill', { name: 'alpha' }), final('ok')])
    const { id } = await startRun()
    await (await app.request(`/api/runs/${id}/events`)).text()
    const m = (await (await app.request(`/api/runs/${id}/metrics`)).json()) as { loadedCount: number; loaded: number }
    expect(m.loadedCount).toBe(1)
    expect((await (await app.request(`/api/runs/${id}`)).json()) as { loaded: string[] }).toMatchObject({
      loaded: ['alpha'],
    })
    expect(m.loaded).toBeGreaterThan(0)
    await vi.waitFor(() => expect(existsSync(join(base, 'runs', `${id}.jsonl`))).toBe(true))
  })

  it('nao conta como carregada uma skill que falhou ao carregar', async () => {
    const { app, startRun } = await setup([call('1', 'load_skill', { name: 'nope' }), final('ok')])
    const { id } = await startRun()
    await (await app.request(`/api/runs/${id}/events`)).text()
    const m = (await (await app.request(`/api/runs/${id}/metrics`)).json()) as { loadedCount: number }
    expect(m.loadedCount).toBe(0)
  })
})

describe('replay', () => {
  it('responde 404 sem arquivo de replay', async () => {
    const { startRun } = await setup()
    expect((await startRun('x', 'replay')).res.status).toBe(404)
  })

  it('reexecuta os eventos gravados', async () => {
    const { app, base, startRun } = await setup()
    const recorded: LoopEvent[] = [
      { type: 'tool_call', id: '1', tool: 'load_skill', input: { name: 'alpha' } },
      { type: 'tool_result', id: '1', ok: true, output: 'corpo' },
      { type: 'done', reason: 'final', text: 'fim' },
    ]
    await writeFile(join(base, 'replay.jsonl'), recorded.map((e) => JSON.stringify(e)).join('\n'))
    const { id } = await startRun('qualquer', 'replay')
    expect(eventsOf(await (await app.request(`/api/runs/${id}/events`)).text())).toEqual(recorded)
    const m = (await (await app.request(`/api/runs/${id}/metrics`)).json()) as { loadedCount: number }
    expect(m.loadedCount).toBe(1)
  })
})
