import { describe, expect, it } from 'vitest'
import type { LoopEvent } from '../src/core/events.ts'
import { runLoop } from '../src/core/loop.ts'
import { createMockModel, type ModelReply } from '../src/core/model.ts'
import type { ToolRunner } from '../src/core/tools.ts'

const call = (id: string, name: string, args: Record<string, string>): ModelReply => ({
  text: '',
  toolCalls: [{ id, name, args }],
})
const final = (text: string): ModelReply => ({ text, toolCalls: [] })

const setup = (replies: ModelReply[], tools: ToolRunner, allow = true, maxIterations?: number) => {
  const events: LoopEvent[] = []
  const asked: string[] = []
  const result = runLoop({
    model: createMockModel(replies),
    system: 'sys',
    task: 'tarefa',
    tools,
    maxIterations,
    askPermission: async ({ summary }) => {
      asked.push(summary)
      return allow
    },
    onEvent: (e) => events.push(e),
  })
  return { result, events, asked }
}

const echoTools: ToolRunner = async (tool, input) => `${tool}:${JSON.stringify(input)}`

describe('runLoop', () => {
  it('termina quando o modelo responde sem ferramenta', async () => {
    const { result, events } = setup([final('pronto')], echoTools)
    expect(await result).toMatchObject({ reason: 'final', text: 'pronto', loadedSkills: [] })
    expect(events.at(-1)).toEqual({ type: 'done', reason: 'final', text: 'pronto' })
  })

  it('executa load_skill sem pedir permissao e registra a skill', async () => {
    const { result, asked } = setup([call('1', 'load_skill', { name: 'alpha' }), final('ok')], echoTools)
    const r = await result
    expect(asked).toEqual([])
    expect(r.loadedSkills).toEqual(['alpha'])
  })

  it('nao manda o corpo de uma skill duas vezes para o contexto', async () => {
    let reads = 0
    const tools: ToolRunner = async () => {
      reads++
      return 'CORPO'
    }
    const load = (id: string) => call(id, 'load_skill', { name: 'alpha' })
    const { result, events } = setup([load('1'), load('2'), final('ok')], tools)
    expect((await result).loadedSkills).toEqual(['alpha'])
    expect(reads).toBe(1)
    const outputs = events.flatMap((e) => (e.type === 'tool_result' ? [e.output] : []))
    expect(outputs).toEqual(['CORPO', 'skill alpha is already loaded above'])
  })

  it('pede permissao para run_command e executa quando permitido', async () => {
    const { result, asked, events } = setup([call('1', 'run_command', { command: 'ls' }), final('ok')], echoTools)
    await result
    expect(asked).toEqual(['run_command: ls'])
    expect(events.find((e) => e.type === 'tool_result')).toMatchObject({ ok: true })
  })

  it('nao executa quando a permissao e negada e avisa o modelo', async () => {
    let ran = false
    const tools: ToolRunner = async () => {
      ran = true
      return ''
    }
    const { result, events } = setup([call('1', 'run_command', { command: 'rm -rf x' }), final('ok')], tools, false)
    await result
    expect(ran).toBe(false)
    expect(events.find((e) => e.type === 'tool_result')).toMatchObject({ ok: false, output: 'denied by user' })
  })

  it('devolve o erro da ferramenta ao modelo e continua', async () => {
    const tools: ToolRunner = async () => {
      throw new Error('boom')
    }
    const { result, events } = setup([call('1', 'read_file', { path: 'x' }), final('ok')], tools)
    expect((await result).reason).toBe('final')
    expect(events.find((e) => e.type === 'tool_result')).toMatchObject({ ok: false, output: 'boom' })
  })

  it('trata ferramenta desconhecida como erro', async () => {
    const { result, events } = setup([call('1', 'hack', {}), final('ok')], echoTools)
    await result
    expect(events.find((e) => e.type === 'tool_result')).toMatchObject({ ok: false, output: 'unknown tool: hack' })
  })

  it('para no limite de iteracoes', async () => {
    const replies = Array.from({ length: 5 }, (_, i) => call(String(i), 'read_file', { path: 'x' }))
    const { result } = setup(replies, echoTools, true, 3)
    expect(await result).toMatchObject({ reason: 'max_iterations' })
  })

  it('devolve reason error quando o modelo falha', async () => {
    const { result } = setup([], echoTools)
    expect(await result).toMatchObject({ reason: 'error', text: 'mock model has no more replies' })
  })

  it('soma o uso de tokens', async () => {
    const replies: ModelReply[] = [
      { ...call('1', 'read_file', { path: 'x' }), usage: { promptTokens: 10, completionTokens: 2 } },
      { ...final('ok'), usage: { promptTokens: 15, completionTokens: 3 } },
    ]
    const { result } = setup(replies, echoTools)
    expect((await result).usage).toEqual({ promptTokens: 25, completionTokens: 5 })
  })
})
