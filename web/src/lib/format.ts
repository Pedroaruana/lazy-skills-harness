import type { ContextReport, GroupRow, LineInput, LoopEvent, SkillRow } from './types.ts'

export const fmt = (n: number) => n.toLocaleString('pt-BR')

const clip = (text: string, max: number) => (text.length > max ? `${text.slice(0, max - 1)}…` : text)

// resultado de ferramenta pode ser o corpo inteiro de uma skill: mostra a primeira linha e o tamanho
export const summarize = (output: string) => {
  const first = output.split('\n').find((l) => l.trim()) ?? ''
  const short = clip(first.trim(), 100)
  return output.length > short.length ? `${short} (${fmt(output.length)} caracteres)` : short
}

export const eventLines = (event: LoopEvent): LineInput[] => {
  switch (event.type) {
    case 'model_turn':
      return [{ kind: 'model', text: event.text }]
    case 'tool_call': {
      const args = Object.entries(event.input)
        .map(([k, v]) => `${k}=${clip(v, 80)}`)
        .join(' ')
      return [{ kind: 'tool', text: `${event.tool} ${args}`.trim() }]
    }
    case 'permission_request':
      return [{ kind: 'warn', text: event.summary }]
    case 'permission_result':
      return [event.allowed ? { kind: 'ok', text: 'permitido' } : { kind: 'fail', text: 'negado' }]
    case 'tool_result':
      return [{ kind: event.ok ? 'ok' : 'fail', text: summarize(event.output) }]
    case 'done':
      if (event.reason === 'final') return [{ kind: 'dim', text: 'fim' }]
      if (event.reason === 'max_iterations') return [{ kind: 'warn', text: 'limite de iterações atingido' }]
      return [{ kind: 'fail', text: event.text }]
  }
}

export const summaryLines = (loaded: string[], report: ContextReport): LineInput[] => [
  { kind: 'dim', text: `skills carregadas: ${loaded.length ? loaded.join(', ') : 'nenhuma'}` },
  {
    kind: 'dim',
    text: `contexto: A ${fmt(report.allSkills)} tokens, B ${fmt(report.lazy)} tokens (${report.savedPct.toLocaleString('pt-BR')}% a menos, ${report.method === 'exact' ? 'medido' : 'aproximado'}). veja /context`,
  },
]

// barra ASCII no estilo do terminal: [####....]. Valor positivo sempre mostra ao menos 1 bloco
export const bar = (value: number, max: number, width: number) => {
  const filled = value <= 0 || max <= 0 ? 0 : Math.min(width, Math.max(1, Math.round((value / max) * width)))
  return `[${'#'.repeat(filled)}${'.'.repeat(width - filled)}]`
}

export const contextRows = (r: ContextReport, width: number) => {
  const rows: [string, string, number][] = [
    ['A', 'todas as skills', r.allSkills],
    ['B1', 'nome e descrição', r.catalog],
    ['B2', 'skills carregadas', r.loaded],
    ['B', 'B1 + B2', r.lazy],
  ]
  return rows.map(([id, label, value]) => ({ id, label, value, bar: bar(value, r.allSkills, width) }))
}

// contexto durante a run: o catalogo mais o corpo das skills que o modelo ja carregou
export const liveContext = (full: ContextReport, rows: SkillRow[], loaded: string[]) => {
  const tokens = new Map(rows.map((r) => [r.name, r.tokens]))
  const loadedTokens = loaded.reduce((sum, name) => sum + (tokens.get(name) ?? 0), 0)
  const lazy = full.catalog + loadedTokens
  const savedPct = full.allSkills === 0 ? 0 : Math.round(((full.allSkills - lazy) / full.allSkills) * 1000) / 10
  return { allSkills: full.allSkills, catalog: full.catalog, loaded: loadedTokens, lazy, savedPct }
}

// ordem do mapa de skills: modulos do maior para o menor, nomes em ordem alfabetica dentro de cada um
export const mapOrder = (rows: SkillRow[], groups: GroupRow[]) => {
  const order = new Map(groups.map((g, i) => [g.id, i]))
  const rank = (r: SkillRow) => order.get(r.group) ?? groups.length
  return [...rows].sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name))
}
