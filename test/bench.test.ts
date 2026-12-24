import { describe, expect, it } from 'vitest'
import { benchRow, parseTasks, toBenchTable } from '../src/core/bench.ts'
import type { SkillCounts } from '../src/core/tokens.ts'

const counts: SkillCounts = {
  method: 'exact',
  tokenizer: 'tok',
  base: 10,
  catalog: 50,
  bodies: new Map([
    ['alpha', 400],
    ['beta', 600],
  ]),
}
const known = new Set(['alpha', 'beta'])

describe('parseTasks', () => {
  it('aceita tarefas com skills conhecidas', () => {
    expect(parseTasks('[{"id":"a","task":"t","skills":["alpha"]}]', known)).toHaveLength(1)
  })

  it('rejeita skill desconhecida e tarefa incompleta', () => {
    expect(() => parseTasks('[{"id":"a","task":"t","skills":["zzz"]}]', known)).toThrow('zzz')
    expect(() => parseTasks('[{"id":"a","skills":[]}]', known)).toThrow('invalid task')
  })
})

describe('toBenchTable', () => {
  it('soma so as skills da tarefa em B2', () => {
    const row = benchRow(counts, 'a', ['alpha'])
    expect(row.report).toMatchObject({ loaded: 400, lazy: 450, allSkills: 1010 })
  })

  it('diz o tokenizer e a origem das skills', () => {
    const table = toBenchTable([benchRow(counts, 'a', [])], 'cenário X')
    expect(table).toContain('tokenizer tok')
    expect(table).toContain('cenário X')
    expect(table).toContain('| a | nenhuma |')
  })

  it('sem linhas, nao inventa tabela', () => {
    expect(toBenchTable([], 'x')).toBe('Nenhuma tarefa medida.')
  })
})
