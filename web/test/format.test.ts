import { describe, expect, it } from 'vitest'
import { bar, contextRows, eventLines, liveContext, mapOrder, summarize, summaryLines } from '../src/lib/format.ts'
import type { ContextReport } from '../src/lib/types.ts'

const report: ContextReport = {
  method: 'approx',
  skillCount: 328,
  loadedCount: 2,
  allSkills: 1000,
  catalog: 100,
  loaded: 50,
  lazy: 150,
  savedPct: 85,
}

describe('bar', () => {
  it('escala pelo maximo', () => {
    expect(bar(50, 100, 10)).toBe('[#####.....]')
    expect(bar(100, 100, 10)).toBe('[##########]')
  })

  it('valor positivo pequeno mostra ao menos um bloco', () => {
    expect(bar(1, 1000, 10)).toBe('[#.........]')
  })

  it('zero e maximo invalido ficam vazios', () => {
    expect(bar(0, 100, 5)).toBe('[.....]')
    expect(bar(10, 0, 5)).toBe('[.....]')
  })

  it('nunca passa da largura', () => {
    expect(bar(500, 100, 5)).toBe('[#####]')
  })
})

describe('summarize', () => {
  it('mostra a primeira linha e o tamanho quando ha mais texto', () => {
    const out = summarize(`# Titulo\n${'x'.repeat(2000)}`)
    expect(out.startsWith('# Titulo')).toBe(true)
    expect(out).toContain('caracteres')
  })

  it('deixa texto curto como esta', () => {
    expect(summarize('ok')).toBe('ok')
  })

  it('corta primeira linha muito longa', () => {
    expect(summarize('y'.repeat(300)).length).toBeLessThan(150)
  })
})

describe('eventLines', () => {
  it('formata chamada de ferramenta com argumentos', () => {
    expect(eventLines({ type: 'tool_call', id: '1', tool: 'load_skill', input: { name: 'abc' } })).toEqual([
      { kind: 'tool', text: 'load_skill name=abc' },
    ])
  })

  it('marca permissao pedida, permitida e negada', () => {
    expect(
      eventLines({ type: 'permission_request', id: '1', tool: 'run_command', summary: 'run_command: ls' })[0],
    ).toEqual({
      kind: 'warn',
      text: 'run_command: ls',
    })
    expect(eventLines({ type: 'permission_result', id: '1', allowed: true })[0]?.kind).toBe('ok')
    expect(eventLines({ type: 'permission_result', id: '1', allowed: false })[0]?.kind).toBe('fail')
  })

  it('marca resultado com erro como fail', () => {
    expect(eventLines({ type: 'tool_result', id: '1', ok: false, output: 'boom' })[0]).toEqual({
      kind: 'fail',
      text: 'boom',
    })
  })

  it('formata cada motivo de fim', () => {
    expect(eventLines({ type: 'done', reason: 'final', text: '' })[0]?.kind).toBe('dim')
    expect(eventLines({ type: 'done', reason: 'max_iterations', text: '' })[0]?.kind).toBe('warn')
    expect(eventLines({ type: 'done', reason: 'error', text: 'falhou' })[0]).toEqual({ kind: 'fail', text: 'falhou' })
  })
})

describe('summaryLines', () => {
  it('lista skills carregadas e rotula a contagem', () => {
    const [skills, context] = summaryLines(['a', 'b'], report)
    expect(skills?.text).toContain('a, b')
    expect(context?.text).toContain('aproximado')
  })

  it('avisa quando nenhuma skill foi carregada', () => {
    expect(summaryLines([], report)[0]?.text).toContain('nenhuma')
  })
})

describe('contextRows', () => {
  it('devolve A, B1, B2 e B com a barra de A cheia', () => {
    const rows = contextRows(report, 10)
    expect(rows.map((r) => r.id)).toEqual(['A', 'B1', 'B2', 'B'])
    expect(rows[0]?.bar).toBe('[##########]')
  })
})

describe('liveContext', () => {
  const rows = [
    { name: 'a', description: '', tokens: 200, group: 'g' },
    { name: 'b', description: '', tokens: 300, group: 'g' },
  ]

  it('soma o catalogo e so as skills carregadas', () => {
    const r = liveContext(report, rows, ['a'])
    expect(r).toMatchObject({ catalog: 100, loaded: 200, lazy: 300, allSkills: 1000, savedPct: 70 })
  })

  it('sem skills carregadas, B e o catalogo', () => {
    expect(liveContext(report, rows, []).lazy).toBe(100)
  })

  it('ignora nome desconhecido', () => {
    expect(liveContext(report, rows, ['x']).loaded).toBe(0)
  })
})

describe('mapOrder', () => {
  const rows = [
    { name: 'z', description: '', tokens: 1, group: 'small' },
    { name: 'b', description: '', tokens: 1, group: 'big' },
    { name: 'a', description: '', tokens: 1, group: 'big' },
    { name: 'o', description: '', tokens: 1, group: 'outros' },
  ]
  const groups = [
    { id: 'big', label: 'big', count: 2, tokens: 2 },
    { id: 'small', label: 'small', count: 1, tokens: 1 },
  ]

  it('agrupa pela ordem dos modulos e ordena por nome dentro de cada um', () => {
    expect(mapOrder(rows, groups).map((r) => r.name)).toEqual(['a', 'b', 'z', 'o'])
  })

  it('nao altera a lista original', () => {
    mapOrder(rows, groups)
    expect(rows[0]?.name).toBe('z')
  })
})
