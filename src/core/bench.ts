import type { ContextReport } from './contract.ts'
import { reportFrom, type SkillCounts } from './tokens.ts'

export type BenchTask = { id: string; task: string; skills: string[] }
export type BenchRow = { id: string; loaded: string[]; report: ContextReport }

export const parseTasks = (text: string, known: ReadonlySet<string>): BenchTask[] => {
  const tasks = JSON.parse(text) as BenchTask[]
  for (const t of tasks) {
    if (!t.id || !t.task || !Array.isArray(t.skills)) throw new Error(`invalid task: ${JSON.stringify(t)}`)
    const missing = t.skills.filter((s) => !known.has(s))
    if (missing.length) throw new Error(`task ${t.id} cites unknown skills: ${missing.join(', ')}`)
  }
  return tasks
}

export const benchRow = (counts: SkillCounts, id: string, loaded: string[]): BenchRow => ({
  id,
  loaded,
  report: reportFrom(counts, loaded),
})

const fmt = (n: number) => n.toLocaleString('pt-BR')

// source diz de onde vieram as skills carregadas: sem isso um cenario montado pareceria medicao do modelo
export const toBenchTable = (rows: BenchRow[], source: string) => {
  const first = rows[0]?.report
  if (!first) return 'Nenhuma tarefa medida.'
  const method =
    first.method === 'exact' ? `tokenizer ${first.tokenizer ?? 'do modelo'}` : 'aproximado (~4 caracteres por token)'
  return [
    `Contagem: ${method}. Skills carregadas: ${source}.`,
    `A (todas as ${fmt(first.skillCount)} skills): ${fmt(first.allSkills)} tokens. B1 (só catálogo): ${fmt(first.catalog)}.`,
    '',
    '| Tarefa | Skills carregadas | B2 | B (B1 + B2) | Redução de A para B |',
    '|---|---|---|---|---|',
    ...rows.map(
      (r) =>
        `| ${r.id} | ${r.loaded.join(', ') || 'nenhuma'} | ${fmt(r.report.loaded)} | ${fmt(r.report.lazy)} | ${r.report.savedPct.toLocaleString('pt-BR')}% |`,
    ),
  ].join('\n')
}
