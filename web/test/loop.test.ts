import { describe, expect, it } from 'vitest'
import { loopPhase, loopStats } from '../src/lib/loop.ts'
import type { LoopEvent } from '../src/lib/types.ts'

const call = (tool: 'load_skill' | 'read_file' | 'run_command', id = '1'): LoopEvent => ({
  type: 'tool_call',
  id,
  tool,
  input: {},
})

describe('loopPhase', () => {
  it('sem eventos: parado ou esperando o modelo', () => {
    expect(loopPhase([], false)).toBe('idle')
    expect(loopPhase([], true)).toBe('model')
  })

  it('chamada de run_command vai para a permissao, as outras direto para a ferramenta', () => {
    expect(loopPhase([call('run_command')], true)).toBe('permission')
    expect(loopPhase([call('load_skill')], true)).toBe('tool')
    expect(loopPhase([call('read_file')], true)).toBe('tool')
  })

  it('pedido de permissao espera o humano', () => {
    const e: LoopEvent = { type: 'permission_request', id: '1', tool: 'run_command', summary: 'x' }
    expect(loopPhase([call('run_command'), e], true)).toBe('permission')
  })

  it('permitida executa, negada volta para o modelo', () => {
    expect(loopPhase([{ type: 'permission_result', id: '1', allowed: true }], true)).toBe('tool')
    expect(loopPhase([{ type: 'permission_result', id: '1', allowed: false }], true)).toBe('model')
  })

  it('depois do resultado a vez e do modelo, e done encerra', () => {
    expect(loopPhase([{ type: 'tool_result', id: '1', ok: true, output: '' }], true)).toBe('model')
    expect(loopPhase([{ type: 'model_turn', text: 'oi' }], true)).toBe('model')
    expect(loopPhase([{ type: 'done', reason: 'final', text: '' }], false)).toBe('done')
  })
})

describe('loopStats', () => {
  it('conta chamadas por ferramenta, permissoes e falhas', () => {
    const events: LoopEvent[] = [
      call('load_skill', '1'),
      call('run_command', '2'),
      { type: 'permission_request', id: '2', tool: 'run_command', summary: 'x' },
      { type: 'permission_result', id: '2', allowed: true },
      call('run_command', '3'),
      { type: 'permission_request', id: '3', tool: 'run_command', summary: 'y' },
      { type: 'permission_result', id: '3', allowed: false },
      { type: 'tool_result', id: '3', ok: false, output: 'denied by user' },
    ]
    expect(loopStats(events)).toEqual({
      calls: { load_skill: 1, read_file: 0, run_command: 2 },
      asked: 2,
      allowed: 1,
      denied: 1,
      failed: 1,
    })
  })

  it('lista vazia zera tudo', () => {
    expect(loopStats([])).toEqual({
      calls: { load_skill: 0, read_file: 0, run_command: 0 },
      asked: 0,
      allowed: 0,
      denied: 0,
      failed: 0,
    })
  })
})
