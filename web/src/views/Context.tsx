import { useEffect, useState } from 'react'
import { toMarkdownTable } from '../../../src/core/report.ts'
import { getContext, getMetrics } from '../lib/api.ts'
import { contextRows, fmt } from '../lib/format.ts'
import { loadLastRun } from '../lib/storage.ts'
import type { ContextReport } from '../lib/types.ts'

const WIDTH = 28

const Block = ({ title, report }: { title: string; report: ContextReport }) => {
  const [copied, setCopied] = useState(false)
  const copy = () => {
    void navigator.clipboard.writeText(toMarkdownTable(report)).then(() => {
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    })
  }
  return (
    <section className="mb-8" aria-label={title}>
      <h2 className="m-0 mb-3 inline-block bg-bright px-3 py-0.5 text-sm font-bold text-ink">{title}</h2>
      <p className="m-0 mb-3 text-sm text-mute">
        contagem{' '}
        {report.method === 'exact'
          ? `medida com o tokenizer ${report.tokenizer ?? 'do modelo'}`
          : 'aproximada, ~4 caracteres por token'}
      </p>
      <div className="scroll-term overflow-x-auto">
        <pre className="m-0 text-sm text-body">
          {contextRows(report, WIDTH).map((row) => (
            <div key={row.id}>
              <span className="text-bright">{row.id.padEnd(3)}</span>
              {` ${row.label.padEnd(18)} ${row.bar} `}
              <span className="text-bright">{fmt(row.value).padStart(10)}</span>
            </div>
          ))}
        </pre>
      </div>
      <p className="mt-3 mb-0 text-sm">
        <span className="font-bold text-bright">redução de A para B: {report.savedPct.toLocaleString('pt-BR')}%</span>
        <span className="text-mute">{` (${fmt(report.loadedCount)} skills carregadas de ${fmt(report.skillCount)})`}</span>
      </p>
      <button
        type="button"
        onClick={copy}
        className="mt-3 border border-line px-2 py-0.5 text-sm text-bright hover:bg-panel"
      >
        {copied ? 'copiado' : 'copiar tabela em markdown'}
      </button>
    </section>
  )
}

export const Context = () => {
  const [full, setFull] = useState<ContextReport | null>(null)
  const [run, setRun] = useState<ContextReport | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    getContext()
      .then(setFull)
      .catch((e: unknown) => setError(e instanceof Error ? e.message : String(e)))
    const id = loadLastRun()
    if (id) {
      getMetrics(id)
        .then(setRun)
        .catch(() => undefined)
    }
  }, [])

  return (
    <section aria-label="Contexto">
      <p className="mt-0 mb-6 max-w-3xl text-sm text-soft">
        A: prompt base mais o corpo de todas as skills. B1: só nome e descrição. B2: corpo das skills que o modelo pediu
        com load_skill. B: B1 mais B2.
      </p>
      {error && (
        <p className="text-sm">
          <span className="bg-bright px-0.5 font-bold text-ink">[fail]</span> {error}
        </p>
      )}
      {!full && !error && <p className="text-sm text-mute">carregando...</p>}
      {full && <Block title="catálogo completo, sem carregar nenhuma skill" report={full} />}
      {run && <Block title="última run, com as skills que o modelo carregou" report={run} />}
      {full && !run && (
        <p className="text-sm text-mute">rode uma tarefa no terminal para ver B com as skills realmente carregadas.</p>
      )}
    </section>
  )
}
