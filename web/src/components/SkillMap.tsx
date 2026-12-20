import { useMemo } from 'react'
import { mapOrder } from '../lib/format.ts'
import { go } from '../lib/router.ts'
import type { GroupRow, SkillRow } from '../lib/types.ts'

// um quadrado por skill, agrupado por modulo. Acende quando o modelo carrega a skill
export const SkillMap = ({
  skills,
  groups,
  loaded,
  highlight,
}: {
  skills: SkillRow[]
  groups: GroupRow[]
  loaded: string[]
  highlight: string | null
}) => {
  const ordered = useMemo(() => mapOrder(skills, groups), [skills, groups])
  const lit = new Set(loaded)
  if (ordered.length === 0) return null

  const cell = (s: SkillRow, i: number) => {
    const isLit = lit.has(s.name)
    const color = isLit ? 'bg-bright animate-cell-lit' : s.group === highlight ? 'bg-soft' : 'bg-line'
    return (
      <button
        key={s.name}
        type="button"
        tabIndex={-1}
        title={`${s.name}: ${s.group}, ${s.tokens.toLocaleString('pt-BR')} tokens`}
        onClick={() => go(`#/skills?q=${encodeURIComponent(s.name)}`)}
        className={`size-2.5 border-0 p-0 transition-colors duration-150 hover:bg-bright ${color} ${isLit ? '' : 'animate-cell-in'}`}
        style={isLit ? undefined : { animationDelay: `${Math.min(i * 3, 900)}ms` }}
      />
    )
  }

  return (
    <section aria-label="Mapa de skills">
      <h2 className="m-0 mb-3 inline-block bg-bright px-3 py-0.5 text-sm font-bold text-ink">mapa de skills</h2>
      <div
        className="flex flex-wrap gap-[3px]"
        role="img"
        aria-label={`${ordered.length} skills, ${loaded.length} carregadas`}
      >
        {ordered.map(cell)}
      </div>
      <p className="mt-3 mb-0 flex flex-wrap gap-x-4 gap-y-1 text-xs text-mute">
        <span>
          <span className="mr-1 inline-block size-2 bg-bright align-middle" />
          carregada
        </span>
        <span>
          <span className="mr-1 inline-block size-2 bg-soft align-middle" />
          módulo sob o cursor
        </span>
        <span>
          <span className="mr-1 inline-block size-2 bg-line align-middle" />
          não usada
        </span>
      </p>
      <p className="mt-1 mb-0 text-xs text-mute">cada quadrado é uma skill, agrupada por módulo. clique para abrir.</p>
    </section>
  )
}
