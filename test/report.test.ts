import { describe, expect, it } from 'vitest'
import { toMarkdownTable } from '../src/core/report.ts'

const base = { skillCount: 328, loadedCount: 2, allSkills: 1000, catalog: 100, loaded: 50, lazy: 150, savedPct: 85 }

describe('toMarkdownTable', () => {
  it('rotula contagem aproximada', () => {
    expect(toMarkdownTable({ ...base, method: 'approx' })).toContain('aproximado')
  })

  it('rotula contagem medida', () => {
    expect(toMarkdownTable({ ...base, method: 'exact' })).toContain('medido com o tokenizer')
  })

  it('traz os quatro cenarios e a reducao', () => {
    const table = toMarkdownTable({ ...base, method: 'approx' })
    for (const label of ['A:', 'B1:', 'B2:', 'B:', 'Redução']) expect(table).toContain(label)
    expect(table).toContain('85%')
  })
})
