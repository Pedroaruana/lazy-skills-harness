import { useEffect, useRef, useState } from 'react'
import {
  ApiError,
  answerPermission,
  createRun,
  getConfig,
  getContext,
  getMetrics,
  getOverview,
  getRun,
  getSkills,
  openEvents,
} from '../lib/api.ts'
import { loadedFromEvents } from '../../../src/core/events.ts'
import { eventLines, summaryLines } from '../lib/format.ts'
import { go } from '../lib/router.ts'
import { saveLastRun } from '../lib/storage.ts'
import type { AppConfig, ContextReport, Line, LineInput, LoopEvent, Overview, SkillRow } from '../lib/types.ts'

export const COMMANDS: [string, string, string][] = [
  ['/run', '<tarefa>', 'roda o agente (ou digite a tarefa direto)'],
  ['/replay', '', 'reexecuta uma run gravada'],
  ['/skills', '[busca]', 'abre o catálogo de skills'],
  ['/context', '', 'abre a comparação de contexto'],
  ['/clear', '', 'limpa o terminal'],
  ['/help', '', 'mostra os comandos'],
]

type Pending = { runId: string; callId: string; summary: string }

const message = (error: unknown) => (error instanceof Error ? error.message : String(error))

export type TerminalApi = ReturnType<typeof useTerminal>

export const useTerminal = () => {
  const [lines, setLines] = useState<Line[]>([])
  const [running, setRunning] = useState(false)
  const [pending, setPending] = useState<Pending | null>(null)
  const [config, setConfig] = useState<AppConfig | null>(null)
  const [context, setContext] = useState<ContextReport | null>(null)
  const [skills, setSkills] = useState<SkillRow[]>([])
  const [overview, setOverview] = useState<Overview | null>(null)
  // eventos da run atual (ou da ultima): alimentam o mapa, o medidor e o painel do loop
  const [events, setEvents] = useState<LoopEvent[]>([])
  const nextId = useRef(1)
  const closeStream = useRef<(() => void) | null>(null)
  const history = useRef<string[]>([])
  const cursor = useRef(-1)

  const say = (items: LineInput[]) => {
    const added = items.map((l) => ({ ...l, id: nextId.current++ }))
    setLines((prev) => [...prev, ...added])
  }

  useEffect(() => {
    Promise.all([getConfig(), getContext(), getSkills(), getOverview()])
      .then(([c, ctx, rows, ov]) => {
        setConfig(c)
        setContext(ctx)
        setSkills(rows)
        setOverview(ov)
      })
      .catch((error: unknown) => say([{ kind: 'fail', text: `API indisponível: ${message(error)}` }]))
    return () => closeStream.current?.()
  }, [])

  const finish = async (id: string) => {
    closeStream.current = null
    setRunning(false)
    setPending(null)
    try {
      const [state, report] = await Promise.all([getRun(id), getMetrics(id)])
      say(summaryLines(state.loaded, report))
    } catch {
      // o resumo e opcional: a run ja terminou
    }
  }

  const start = async (task: string, mode: 'live' | 'replay') => {
    if (mode === 'live' && config && !config.allowLive) {
      say([{ kind: 'fail', text: 'modo live desativado neste servidor. use /replay' }])
      return
    }
    setRunning(true)
    setEvents([])
    try {
      const { id } = await createRun(task, mode)
      saveLastRun(id)
      const onEvent = (event: LoopEvent) => {
        say(eventLines(event))
        setEvents((prev) => [...prev, event])
        // no replay a permissao ja foi respondida na gravacao: nao ha o que responder
        if (event.type === 'permission_request' && mode === 'live') {
          setPending({ runId: id, callId: event.id, summary: event.summary })
        }
        if (event.type === 'permission_result') setPending(null)
        if (event.type === 'done') void finish(id)
      }
      closeStream.current = openEvents(id, onEvent, () => {
        say([{ kind: 'fail', text: 'conexão com a API interrompida' }])
        setRunning(false)
        setPending(null)
      })
    } catch (error) {
      setRunning(false)
      const live403 = error instanceof ApiError && error.status === 403
      say([{ kind: 'fail', text: live403 ? 'modo live desativado neste servidor. use /replay' : message(error) }])
    }
  }

  const reply = async (allow: boolean) => {
    const current = pending
    if (!current) return
    setPending(null)
    try {
      await answerPermission(current.runId, current.callId, allow)
    } catch (error) {
      say([{ kind: 'fail', text: message(error) }])
    }
  }

  const runCommand = (text: string) => {
    const [command = '', ...rest] = text.split(/\s+/)
    const arg = rest.join(' ')
    if (command === '/help') {
      say(
        COMMANDS.map(([name, args, description]) => ({
          kind: 'normal',
          text: `${`${name} ${args}`.padEnd(20)}${description}`,
        })),
      )
    } else if (command === '/clear') setLines([])
    else if (command === '/skills') go(arg ? `#/skills?q=${encodeURIComponent(arg)}` : '#/skills')
    else if (command === '/context') go('#/contexto')
    else if (command === '/replay') void start('replay', 'replay')
    else if (command === '/run') {
      if (arg) void start(arg, 'live')
      else say([{ kind: 'dim', text: 'uso: /run <tarefa>' }])
    } else if (command.startsWith('/'))
      say([{ kind: 'fail', text: `comando desconhecido: ${command}. /help lista os comandos` }])
    else void start(text, 'live')
  }

  const submit = (raw: string) => {
    const text = raw.trim()
    if (!text) return
    history.current.push(text)
    cursor.current = -1
    say([{ kind: 'cmd', text }])
    if (pending) {
      if (/^(s|sim|y|yes)$/i.test(text)) void reply(true)
      else if (/^(n|nao|não|no)$/i.test(text)) void reply(false)
      else say([{ kind: 'dim', text: 'responda s para permitir ou n para negar' }])
      return
    }
    if (running) say([{ kind: 'dim', text: 'aguarde a run terminar' }])
    else runCommand(text)
  }

  // seta para cima e para baixo: percorre os comandos anteriores
  const recall = (delta: -1 | 1) => {
    const list = history.current
    if (!list.length) return null
    const next = cursor.current === -1 ? (delta === -1 ? list.length - 1 : -1) : cursor.current + delta
    if (next < 0 || next >= list.length) {
      cursor.current = -1
      return ''
    }
    cursor.current = next
    return list[next] ?? null
  }

  const loaded = loadedFromEvents(events)

  return { lines, running, pending, config, context, skills, overview, events, loaded, submit, reply, recall }
}
