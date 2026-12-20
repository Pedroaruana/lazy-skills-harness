import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { Boot, Spinner } from '../components/Boot.tsx'
import { ContextMeter } from '../components/ContextMeter.tsx'
import { LineView } from '../components/LineView.tsx'
import { LoopPanel } from '../components/LoopPanel.tsx'
import { SkillMap } from '../components/SkillMap.tsx'
import { fmt } from '../lib/format.ts'
import type { LineInput } from '../lib/types.ts'
import { COMMANDS, type TerminalApi } from '../terminal/useTerminal.ts'
import { Overview } from './Overview.tsx'

export const Terminal = ({ term }: { term: TerminalApi }) => {
  const { lines, running, pending, config, context, skills, overview, events, loaded, submit, reply, recall } = term
  const [value, setValue] = useState('')
  const [hoverGroup, setHoverGroup] = useState<string | null>(null)
  const end = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLInputElement>(null)

  const suggestions =
    value.startsWith('/') && !value.includes(' ') ? COMMANDS.filter(([n]) => n.startsWith(value.toLowerCase())) : []

  const boot: LineInput[] =
    config && context
      ? [
          {
            kind: 'ok',
            text: `${fmt(config.skillCount)} skills lidas${config.profile ? ` (perfil ${config.profile})` : ''}`,
          },
          {
            kind: 'ok',
            text: `catálogo montado: ${fmt(context.catalog)} tokens (${context.method === 'exact' ? 'medido' : 'aproximado'})`,
          },
          ...(overview && overview.groups.some((g) => g.id !== 'outros')
            ? [{ kind: 'ok' as const, text: `${fmt(overview.groups.length)} módulos do ECC` }]
            : []),
          config.allowLive
            ? { kind: 'ok', text: 'modo live ativo' }
            : { kind: 'warn', text: 'modo live desativado, só replay' },
        ]
      : []

  useEffect(() => {
    end.current?.scrollIntoView({ block: 'end' })
  }, [lines, pending])

  // devolve o foco ao campo quando a run termina ou quando pede permissao
  useEffect(() => {
    if (!running || pending) input.current?.focus({ preventScroll: true })
  }, [running, pending])

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault()
      submit(value)
      setValue('')
    } else if (e.key === 'Tab' && suggestions[0]) {
      e.preventDefault()
      setValue(`${suggestions[0][0]} `)
    } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      const recalled = recall(e.key === 'ArrowUp' ? -1 : 1)
      if (recalled !== null) {
        e.preventDefault()
        setValue(recalled)
      }
    }
  }

  return (
    <div className="grid gap-10 xl:grid-cols-[minmax(0,1fr)_23rem]">
      <section aria-label="Terminal" className="min-w-0">
        <div className="mb-6 flex flex-wrap items-center gap-6">
          <img src="/logo.png" alt="lazy-skills-harness" className="h-36 w-auto animate-float" />
          <div className="min-w-0 flex-1 basis-72">
            <h1 className="m-0 text-lg font-bold text-bright">lazy-skills-harness v0.1</h1>
            <p className="m-0 mt-1 mb-3 text-sm text-soft">
              harness mínimo de agente. o modelo recebe só nome e descrição das skills e carrega o corpo quando precisa.
            </p>
            {boot.length > 0 ? <Boot lines={boot} /> : <p className="m-0 text-sm text-mute">conectando à API...</p>}
          </div>
        </div>

        <div className="mb-3 text-sm">
          {COMMANDS.map(([name, args, description]) => (
            <div key={name} className="whitespace-pre-wrap">
              <span className="text-bright">{`${name} ${args}`.padEnd(20)}</span>
              <span className="text-mute">{description}</span>
            </div>
          ))}
          <div className="mt-1 text-mute">tab completa, seta para cima repete.</div>
        </div>

        <div role="log" aria-live="polite" className="border-t border-line pt-3 text-sm">
          {lines.map((l) => (
            <LineView key={l.id} line={l} />
          ))}
        </div>
        {running && !pending && <Spinner label="rodando" />}

        {pending && (
          <div className="my-2 flex flex-wrap items-center gap-3 border border-dashed border-line px-3 py-2 text-sm">
            <span className="text-bright">permitir?</span>
            <button
              type="button"
              onClick={() => void reply(true)}
              className="bg-bright px-2 font-bold text-ink hover:bg-soft"
            >
              [s] permitir
            </button>
            <button
              type="button"
              onClick={() => void reply(false)}
              className="border border-line px-2 text-bright hover:bg-panel"
            >
              [n] negar
            </button>
          </div>
        )}

        <div className="mt-1 flex items-center gap-2 border-t border-line py-2 text-sm">
          <span className="font-bold text-bright" aria-hidden="true">
            {pending ? '?' : '>'}
          </span>
          <input
            ref={input}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            onKeyDown={onKeyDown}
            aria-label={pending ? 'Permitir? s ou n' : 'Comando ou tarefa'}
            placeholder={pending ? 's ou n' : running ? 'rodando...' : 'digite uma tarefa ou /help'}
            autoComplete="off"
            spellCheck={false}
            className="min-w-0 flex-1 border-0 bg-transparent p-0 text-bright caret-white outline-none [caret-shape:block] placeholder:text-faint"
          />
        </div>
        {suggestions.length > 0 && (
          <div className="text-xs text-mute">{suggestions.map(([n, a]) => `${n} ${a}`.trim()).join('   ')}</div>
        )}
        <div ref={end} />
        {overview && <Overview data={overview} context={context} onHover={setHoverGroup} />}
      </section>

      <aside
        className="scroll-term min-w-0 xl:sticky xl:top-20 xl:max-h-[calc(100vh-6rem)] xl:self-start xl:overflow-y-auto xl:pr-2"
        aria-label="Contexto, loop do agente e mapa de skills"
      >
        <ContextMeter context={context} skills={skills} loaded={loaded} />
        <LoopPanel events={events} running={running} waiting={pending !== null} />
        <SkillMap skills={skills} groups={overview?.groups ?? []} loaded={loaded} highlight={hoverGroup} />
      </aside>
    </div>
  )
}
