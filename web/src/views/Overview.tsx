import type { ReactNode } from 'react'
import { bar, fmt } from '../lib/format.ts'
import { go } from '../lib/router.ts'
import type { ContextReport, Overview as OverviewData } from '../lib/types.ts'

const BAR_WIDTH = 20

const Title = ({ children }: { children: ReactNode }) => (
  <h2 className="m-0 mb-3 inline-block bg-bright px-3 py-0.5 text-sm font-bold text-ink">{children}</h2>
)

const Step = ({ n, name, children }: { n: number; name: string; children: ReactNode }) => (
  <div className="grid grid-cols-[1.5rem_6rem_minmax(0,1fr)] gap-x-3 py-1 text-sm">
    <span className="font-bold text-bright">{n}</span>
    <span className="font-bold text-bright">{name}</span>
    <span className="text-soft">{children}</span>
  </div>
)

const EXAMPLE = `---
name: typescript-patterns
description: TypeScript patterns for strict, type-safe code...
---

# TypeScript Patterns

(instruções completas da skill)`

export const Overview = ({
  data,
  context,
  onHover,
}: {
  data: OverviewData
  context: ContextReport | null
  onHover: (groupId: string | null) => void
}) => {
  const { stats, groups } = data
  const maxTokens = Math.max(...groups.map((g) => g.tokens), 1)
  const grouped = groups.some((g) => g.id !== 'outros')

  return (
    <div className="mt-10 border-t border-line pt-8">
      <section className="mb-10" aria-label="Como o harness usa as skills">
        <Title>como o harness usa as skills</Title>
        <Step n={1} name="catálogo">
          cada skill entra no prompt só com nome e descrição: em média {fmt(stats.avgCatalogEntry)} tokens por skill
          {context ? `, ${fmt(context.catalog)} no total` : ''}.
        </Step>
        <Step n={2} name="pedido">
          quando a tarefa casa com uma skill, o modelo chama load_skill com o nome dela.
        </Step>
        <Step n={3} name="corpo">
          o texto completo entra no contexto só nessa hora: em média {fmt(stats.avgBody)} tokens por skill, e a maior (
          {stats.maxBody.name}) tem {fmt(stats.maxBody.tokens)}.
        </Step>
        <p className="mt-2 mb-0 text-xs text-mute">
          {context?.method === 'exact'
            ? `contagem medida com o tokenizer ${context.tokenizer ?? 'do modelo'}.`
            : 'contagem aproximada, ~4 caracteres por token.'}
        </p>
      </section>

      <section className="mb-10" aria-label="Anatomia de uma skill">
        <Title>anatomia de uma skill</Title>
        <div className="grid gap-4 text-sm md:grid-cols-2">
          <pre className="scroll-term m-0 overflow-x-auto bg-well p-3 text-xs text-body">{`skills/
  typescript-patterns/
    SKILL.md`}</pre>
          <pre className="scroll-term m-0 overflow-x-auto bg-well p-3 text-xs text-body">{EXAMPLE}</pre>
        </div>
        <p className="mt-2 mb-0 text-xs text-mute">
          as duas primeiras linhas do cabeçalho (name e description) formam o catálogo. o resto é o corpo, que só entra
          com load_skill.
        </p>
      </section>

      <section aria-label="Como as skills se dividem">
        <Title>como as skills se dividem</Title>
        <p className="mt-0 mb-3 max-w-3xl text-sm text-soft">
          {grouped
            ? `o ECC agrupa as ${fmt(stats.skills)} skills em ${fmt(groups.length)} módulos (manifests/install-modules.json). o id é do ECC, o nome em português é meu. clique para ver as skills do módulo.`
            : 'agrupamento do ECC indisponível: rode npm run skills:fetch para baixar o manifesto.'}
        </p>
        <div className="text-sm">
          <div className="grid grid-cols-[minmax(0,1fr)_3rem_6rem] gap-3 bg-bright px-3 py-1 font-bold text-ink md:grid-cols-[minmax(0,1fr)_3rem_minmax(0,auto)_6rem]">
            <span>módulo</span>
            <span className="text-right">skills</span>
            <span className="hidden md:block">tokens do corpo</span>
            <span className="text-right md:hidden">tokens</span>
            <span className="hidden text-right md:block">tokens</span>
          </div>
          {groups.map((g) => (
            <button
              key={g.id}
              type="button"
              onClick={() => go(`#/skills?g=${encodeURIComponent(g.id)}`)}
              onMouseEnter={() => onHover(g.id)}
              onMouseLeave={() => onHover(null)}
              onFocus={() => onHover(g.id)}
              onBlur={() => onHover(null)}
              className="grid w-full grid-cols-[minmax(0,1fr)_3rem_6rem] gap-3 border-b border-edge px-3 py-1 text-left hover:bg-panel md:grid-cols-[minmax(0,1fr)_3rem_minmax(0,auto)_6rem]"
            >
              <span className="truncate">
                <span className="text-bright">{g.label}</span>
                {g.label !== g.id && <span className="text-faint"> {g.id}</span>}
              </span>
              <span className="text-right text-bright">{fmt(g.count)}</span>
              <span className="hidden text-soft md:block">{bar(g.tokens, maxTokens, BAR_WIDTH)}</span>
              <span className="text-right text-soft">{fmt(g.tokens)}</span>
            </button>
          ))}
        </div>
      </section>
    </div>
  )
}
