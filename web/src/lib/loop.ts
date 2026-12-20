import type { LoopEvent, ToolName } from './types.ts'

export type Phase = 'idle' | 'model' | 'permission' | 'tool' | 'done'

// em que passo do ciclo a run esta, olhando so o ultimo evento
export const loopPhase = (events: LoopEvent[], running: boolean): Phase => {
  const last = events.at(-1)
  if (!last) return running ? 'model' : 'idle'
  switch (last.type) {
    case 'done':
      return 'done'
    case 'tool_call':
      return last.tool === 'run_command' ? 'permission' : 'tool'
    case 'permission_request':
      return 'permission'
    case 'permission_result':
      return last.allowed ? 'tool' : 'model'
    default:
      // model_turn e tool_result: a vez e do modelo
      return 'model'
  }
}

export const PHASE_LABEL: Record<Phase, string> = {
  idle: 'nenhuma run em andamento',
  model: 'o modelo está decidindo',
  permission: 'aguardando permissão',
  tool: 'executando a ferramenta',
  done: 'run encerrada',
}

export const loopStats = (events: LoopEvent[]) => {
  const calls: Record<ToolName, number> = { load_skill: 0, read_file: 0, run_command: 0 }
  let asked = 0
  let allowed = 0
  let denied = 0
  let failed = 0
  for (const event of events) {
    if (event.type === 'tool_call') calls[event.tool] += 1
    else if (event.type === 'permission_request') asked += 1
    else if (event.type === 'permission_result') {
      if (event.allowed) allowed += 1
      else denied += 1
    } else if (event.type === 'tool_result' && !event.ok) failed += 1
  }
  return { calls, asked, allowed, denied, failed }
}
