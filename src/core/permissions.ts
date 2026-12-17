import type { ToolName } from './events.ts'

// leitura e load_skill passam direto. Rodar comando exige confirmacao humana
export const needsPermission = (tool: ToolName) => tool === 'run_command'

export const describeCall = (tool: ToolName, input: Record<string, string>) => {
  if (tool === 'run_command') return `run_command: ${input.command ?? ''}`
  if (tool === 'read_file') return `read_file: ${input.path ?? ''}`
  return `load_skill: ${input.name ?? ''}`
}
