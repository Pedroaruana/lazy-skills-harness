import { useEffect, useMemo, useState } from 'react'
import { getRun, getSkillBody, getSkills } from '../lib/api.ts'
import { fmt } from '../lib/format.ts'
import { loadLastRun } from '../lib/storage.ts'
import type { SkillRow } from '../lib/types.ts'

type Sort = 'name' | 'tokens'

const message = (error: unknown) => (error instanceof Error ? error.message : String(error))

export const Skills = ({ initialQuery, group }: { initialQuery: string; group: string }) => {
  const [rows, setRows] = useState<SkillRow[] | null>(null)
  const [error, setError] = useState('')
  const [query, setQuery] = useState(initialQuery)
  const [sort, setSort] = useState<Sort>('name')
  const [open, setOpen] = useState<string | null>(null)
  const [bodies, setBodies] = useState<Record<string, string>>({})
  const [loaded, setLoaded] = useState<Set<string>>(new Set())

  useEffect(() => {
    getSkills()
      .then(setRows)
      .catch((e: unknown) => setError(message(e)))
    const id = loadLastRun()
    if (id) {
      getRun(id)
        .then((state) => setLoaded(new Set(state.loaded)))
        .catch(() => undefined)
    }
  }, [])

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase()
    const list = (rows ?? []).filter(
      (r) => (!group || r.group === group) && (!q || `${r.name} ${r.description}`.toLowerCase().includes(q)),
    )
    return list.sort((a, b) => (sort === 'tokens' ? b.tokens - a.tokens : a.name.localeCompare(b.name)))
  }, [rows, query, sort, group])

  const toggle = (name: string) => {
    setOpen((current) => (current === name ? null : name))
    if (bodies[name] === undefined) {
      getSkillBody(name)
        .then((s) => setBodies((prev) => ({ ...prev, [name]: s.body })))
        .catch((e: unknown) => setBodies((prev) => ({ ...prev, [name]: `[fail] ${message(e)}` })))
    }
  }

  return (
    <section aria-label="Skills">
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <label className="flex min-w-0 flex-1 basis-64 items-center gap-2 border border-line px-3 py-1.5 text-sm">
          <span className="font-bold text-bright" aria-hidden="true">
            /
          </span>
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Buscar skill"
            placeholder="buscar por nome ou descrição"
            spellCheck={false}
            className="min-w-0 flex-1 border-0 bg-transparent p-0 text-bright outline-none placeholder:text-faint"
          />
        </label>
        <div className="text-sm text-mute">
          {rows
            ? `${fmt(shown.length)} de ${fmt(rows.length)} skills, ${fmt(shown.reduce((sum, r) => sum + r.tokens, 0))} tokens`
            : 'carregando...'}
        </div>
      </div>

      {group && (
        <p className="mt-0 mb-3 text-sm text-soft">
          módulo do ECC: <span className="bg-bright px-1 font-bold text-ink">{group}</span>{' '}
          <a href="#/skills" className="text-mute">
            limpar filtro
          </a>
        </p>
      )}

      {error && (
        <p className="text-sm">
          <span className="bg-bright px-0.5 font-bold text-ink">[fail]</span> {error}
        </p>
      )}

      <div className="text-sm">
        <div className="grid grid-cols-[1.25rem_minmax(0,1fr)_5.5rem] gap-3 bg-bright px-3 py-1 font-bold text-ink sm:grid-cols-[1.25rem_minmax(0,16rem)_minmax(0,1fr)_5.5rem]">
          <span aria-hidden="true" />
          <button type="button" onClick={() => setSort('name')} className="text-left font-bold">
            nome{sort === 'name' ? ' v' : ''}
          </button>
          <span className="hidden sm:block">descrição</span>
          <button type="button" onClick={() => setSort('tokens')} className="text-right font-bold">
            tokens{sort === 'tokens' ? ' v' : ''}
          </button>
        </div>
        {shown.map((row) => {
          const isLoaded = loaded.has(row.name)
          return (
            <div key={row.name} className="border-b border-edge">
              <button
                type="button"
                onClick={() => toggle(row.name)}
                aria-expanded={open === row.name}
                className="grid w-full grid-cols-[1.25rem_minmax(0,1fr)_5.5rem] gap-3 px-3 py-1 text-left hover:bg-panel sm:grid-cols-[1.25rem_minmax(0,16rem)_minmax(0,1fr)_5.5rem]"
              >
                <span className="text-bright" title={isLoaded ? 'carregada na última run' : undefined}>
                  {isLoaded ? '●' : ''}
                  {isLoaded && <span className="sr-only">carregada na última run</span>}
                </span>
                <span className="truncate text-bright">{row.name}</span>
                <span className="hidden truncate text-mute sm:block">{row.description}</span>
                <span className="text-right text-soft">{fmt(row.tokens)}</span>
              </button>
              {open === row.name && (
                <div className="bg-well px-3 py-3">
                  <p className="m-0 mb-2 text-mute">{row.description}</p>
                  <pre className="scroll-term m-0 max-h-96 overflow-auto text-xs whitespace-pre-wrap text-body">
                    {bodies[row.name] ?? 'carregando...'}
                  </pre>
                </div>
              )}
            </div>
          )
        })}
      </div>
      <p className="mt-3 text-xs text-mute">
        ● carregada na última run. tokens: corpo completo da skill. O método de contagem está na tela Contexto.
      </p>
    </section>
  )
}
