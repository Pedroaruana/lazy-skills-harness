import type { ReactNode } from 'react'
import { fmt, liveContext } from '../lib/format.ts'
import type { ContextReport, SkillRow } from '../lib/types.ts'
import { useCountUp } from '../lib/useCountUp.ts'

const pct = (value: number, max: number) => (value <= 0 || max <= 0 ? 0 : Math.max(0.6, (value / max) * 100))

const Row = ({ id, label, value, children }: { id: string; label: string; value: number; children: ReactNode }) => {
  const shown = useCountUp(value)
  return (
    <div className="mb-3">
      <div className="mb-1 flex items-baseline gap-2 text-sm">
        <span className="w-6 font-bold text-bright">{id}</span>
        <span className="flex-1 truncate text-mute">{label}</span>
        <span className="text-bright tabular-nums">{fmt(shown)}</span>
      </div>
      <div className="flex h-2 bg-edge">{children}</div>
    </div>
  )
}

const Segment = ({ width, className }: { width: number; className: string }) => (
  <div className={`h-full transition-[width] duration-700 ease-out ${className}`} style={{ width: `${width}%` }} />
)

export const ContextMeter = ({
  context,
  skills,
  loaded,
}: {
  context: ContextReport | null
  skills: SkillRow[]
  loaded: string[]
}) => {
  const live = context ? liveContext(context, skills, loaded) : null
  const saved = useCountUp(Math.round((live?.savedPct ?? 0) * 10))
  if (!live) return null
  return (
    <section aria-label="Contexto agora" className="mb-8">
      <h2 className="m-0 mb-3 inline-block bg-bright px-3 py-0.5 text-sm font-bold text-ink">contexto agora</h2>
      <Row id="A" label="todas as skills" value={live.allSkills}>
        <Segment width={100} className="bg-faint" />
      </Row>
      <Row id="B" label="catálogo + carregadas" value={live.lazy}>
        <Segment width={pct(live.catalog, live.allSkills)} className="bg-soft" />
        <Segment width={pct(live.loaded, live.allSkills)} className="bg-bright" />
      </Row>
      <p className="m-0 text-sm">
        <span className="font-bold text-bright">{(saved / 10).toLocaleString('pt-BR')}% a menos</span>
        <span className="text-mute">
          {` com ${fmt(loaded.length)} ${loaded.length === 1 ? 'skill carregada' : 'skills carregadas'}`}
        </span>
      </p>
      <p className="mt-1 mb-0 text-xs text-mute">
        {context?.method === 'exact' ? 'medido' : 'aproximado'}. a barra B cresce quando o modelo chama load_skill.
      </p>
    </section>
  )
}
