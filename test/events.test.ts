import { describe, expect, it } from 'vitest'
import { loadedFromEvents, type LoopEvent } from '../src/core/events.ts'

const load = (id: string, name: string): LoopEvent => ({ type: 'tool_call', id, tool: 'load_skill', input: { name } })
const result = (id: string, ok: boolean): LoopEvent => ({ type: 'tool_result', id, ok, output: '' })

describe('loadedFromEvents', () => {
  it('lista as skills carregadas com sucesso, sem repetir', () => {
    const events = [
      load('1', 'a'),
      result('1', true),
      load('2', 'a'),
      result('2', true),
      load('3', 'b'),
      result('3', true),
    ]
    expect(loadedFromEvents(events)).toEqual(['a', 'b'])
  })

  it('ignora load_skill que falhou ou ainda nao terminou', () => {
    expect(loadedFromEvents([load('1', 'a'), result('1', false), load('2', 'b')])).toEqual([])
  })

  it('ignora resultado de outras ferramentas', () => {
    const events: LoopEvent[] = [
      { type: 'tool_call', id: '1', tool: 'read_file', input: { path: 'x' } },
      result('1', true),
    ]
    expect(loadedFromEvents(events)).toEqual([])
  })
})
