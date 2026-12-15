export type ToolName = 'load_skill' | 'read_file' | 'run_command'

export type LoopEvent =
  | { type: 'model_turn'; text: string }
  | { type: 'tool_call'; id: string; tool: ToolName; input: Record<string, string> }
  | { type: 'permission_request'; id: string; tool: ToolName; summary: string }
  | { type: 'permission_result'; id: string; allowed: boolean }
  | { type: 'tool_result'; id: string; ok: boolean; output: string }
  | { type: 'done'; reason: 'final' | 'max_iterations' | 'error'; text: string }

// skills realmente carregadas: load_skill que terminou com sucesso
export const loadedFromEvents = (events: LoopEvent[]) => {
  const names = new Map<string, string>()
  const loaded = new Set<string>()
  for (const event of events) {
    if (event.type === 'tool_call' && event.tool === 'load_skill') names.set(event.id, event.input.name ?? '')
    if (event.type === 'tool_result' && event.ok) {
      const name = names.get(event.id)
      if (name) loaded.add(name)
    }
  }
  return [...loaded]
}
