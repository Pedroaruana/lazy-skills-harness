import type { ContextReport } from './contract.ts'

const fmt = (n: number) => n.toLocaleString('pt-BR')

const methodLabel = (r: ContextReport) =>
  r.method === 'exact' ? `medido com o tokenizer ${r.tokenizer ?? 'do modelo'}` : 'aproximado (~4 caracteres por token)'

export const toMarkdownTable = (r: ContextReport) =>
  [
    `Contagem: ${methodLabel(r)}.`,
    '',
    '| Cenário | Tokens |',
    '|---|---|',
    `| A: todas as skills no contexto (${fmt(r.skillCount)}) | ${fmt(r.allSkills)} |`,
    `| B1: só nome e descrição | ${fmt(r.catalog)} |`,
    `| B2: skills carregadas na tarefa (${fmt(r.loadedCount)}) | ${fmt(r.loaded)} |`,
    `| B: B1 + B2 | ${fmt(r.lazy)} |`,
    `| Redução de A para B | ${r.savedPct.toLocaleString('pt-BR')}% |`,
  ].join('\n')
