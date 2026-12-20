import { loopPhase, loopStats, PHASE_LABEL, type Phase } from '../lib/loop.ts'
import type { LoopEvent } from '../lib/types.ts'

const NODES: [Exclude<Phase, 'idle' | 'done'>, string][] = [
  ['model', 'modelo'],
  ['permission', 'permissão'],
  ['tool', 'ferramenta'],
]

const Node = ({ label, active }: { label: string; active: boolean }) => (
  <span
    className={`px-2 py-0.5 text-xs transition-colors duration-200 ${active ? 'animate-node bg-bright font-bold text-ink' : 'border border-line text-mute'}`}
  >
    {label}
  </span>
)

export const LoopPanel = ({
  events,
  running,
  waiting,
}: {
  events: LoopEvent[]
  running: boolean
  // true quando a run espera o clique do usuario
  waiting: boolean
}) => {
  const phase = loopPhase(events, running)
  const { calls, asked, allowed, denied, failed } = loopStats(events)
  const live = phase !== 'idle' && phase !== 'done'

  return (
    <section aria-label="Loop do agente" className="mb-8">
      <h2 className="m-0 mb-3 inline-block bg-bright px-3 py-0.5 text-sm font-bold text-ink">loop do agente</h2>
      <div className="mb-2 flex flex-wrap items-center gap-1.5">
        {NODES.map(([id, label], i) => (
          <span key={id} className="flex items-center gap-1.5">
            {i > 0 && <span className="text-faint">→</span>}
            <Node label={label} active={live && phase === id} />
          </span>
        ))}
        <span className={`ml-1 text-sm ${live ? 'text-bright' : 'text-faint'}`} title="o resultado volta para o modelo">
          ↺
        </span>
      </div>
      <p className="m-0 mb-3 text-sm text-soft" role="status">
        {waiting ? 'aguardando você: [s] permitir, [n] negar' : PHASE_LABEL[phase]}
      </p>
      <div className="grid grid-cols-[1fr_auto] gap-x-4 text-sm">
        <span className="text-mute">load_skill</span>
        <span className="text-right text-bright tabular-nums">{calls.load_skill}</span>
        <span className="text-mute">read_file</span>
        <span className="text-right text-bright tabular-nums">{calls.read_file}</span>
        <span className="text-mute">run_command</span>
        <span className="text-right text-bright tabular-nums">{calls.run_command}</span>
        <span className="mt-1 text-mute">permissões pedidas</span>
        <span className="mt-1 text-right text-bright tabular-nums">{asked}</span>
        <span className="text-mute">permitidas / negadas</span>
        <span className="text-right text-bright tabular-nums">
          {allowed} / {denied}
        </span>
        <span className="text-mute">falhas de ferramenta</span>
        <span className="text-right text-bright tabular-nums">{failed}</span>
      </div>
      <p className="mt-3 mb-0 text-xs text-mute">
        o modelo pede uma ferramenta, o harness checa a permissão, executa e devolve o resultado. só run_command exige
        confirmação.
      </p>
    </section>
  )
}
