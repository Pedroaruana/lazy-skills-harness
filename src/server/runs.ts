import type { LoopEvent } from '../core/events.ts'

export type Run = {
  id: string
  mode: 'live' | 'replay'
  events: LoopEvent[]
  finished: boolean
  // permissoes aguardando resposta humana: id da chamada -> resumo
  pending: Map<string, string>
  push: (event: LoopEvent) => void
  waitForMore: () => Promise<void>
  ask: (request: { id: string; summary: string }) => Promise<boolean>
  answer: (callId: string, allow: boolean) => boolean
}

// sem resposta nesse prazo a permissao e negada, para a run nao ficar presa se o navegador fechar
const PERMISSION_TIMEOUT_MS = 5 * 60 * 1000

export const createRun = (id: string, mode: Run['mode'], permissionTimeoutMs = PERMISSION_TIMEOUT_MS): Run => {
  let waiters: (() => void)[] = []
  const resolvers = new Map<string, (allow: boolean) => void>()

  const run: Run = {
    id,
    mode,
    events: [],
    finished: false,
    pending: new Map(),
    push: (event) => {
      run.events.push(event)
      if (event.type === 'done') run.finished = true
      const toWake = waiters
      waiters = []
      for (const wake of toWake) wake()
    },
    waitForMore: () => new Promise((resolve) => waiters.push(resolve)),
    ask: ({ id: callId, summary }) =>
      new Promise((resolve) => {
        const timer = setTimeout(() => run.answer(callId, false), permissionTimeoutMs)
        timer.unref()
        run.pending.set(callId, summary)
        resolvers.set(callId, (allow) => {
          clearTimeout(timer)
          resolve(allow)
        })
      }),
    answer: (callId, allow) => {
      const resolve = resolvers.get(callId)
      if (!resolve) return false
      resolvers.delete(callId)
      run.pending.delete(callId)
      resolve(allow)
      return true
    },
  }
  return run
}
