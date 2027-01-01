import type { LoopEvent } from './events.ts'
import type { ChatMessage, ModelClient, Usage } from './model.ts'
import { describeCall, needsPermission } from './permissions.ts'
import { isToolName, type ToolRunner } from './tools.ts'

export type LoopOptions = {
  model: ModelClient
  system: string
  task: string
  tools: ToolRunner
  askPermission: (request: { id: string; summary: string }) => Promise<boolean>
  maxIterations?: number
  onEvent?: (event: LoopEvent) => void
}

export type LoopResult = {
  reason: 'final' | 'max_iterations' | 'error'
  text: string
  loadedSkills: string[]
  usage: Usage
}

export const runLoop = async ({
  model,
  system,
  task,
  tools,
  askPermission,
  maxIterations = 10,
  onEvent = () => {},
}: LoopOptions): Promise<LoopResult> => {
  const messages: ChatMessage[] = [
    { role: 'system', content: system },
    { role: 'user', content: task },
  ]
  const loaded = new Set<string>()
  const usage: Usage = { promptTokens: 0, completionTokens: 0 }

  const finish = (reason: LoopResult['reason'], text: string): LoopResult => {
    onEvent({ type: 'done', reason, text })
    return { reason, text, loadedSkills: [...loaded], usage }
  }

  for (let i = 0; i < maxIterations; i++) {
    let reply
    try {
      reply = await model.chat(messages)
    } catch (error) {
      return finish('error', error instanceof Error ? error.message : String(error))
    }
    usage.promptTokens += reply.usage?.promptTokens ?? 0
    usage.completionTokens += reply.usage?.completionTokens ?? 0
    if (reply.text) onEvent({ type: 'model_turn', text: reply.text })
    messages.push({ role: 'assistant', content: reply.text, toolCalls: reply.toolCalls })
    if (reply.toolCalls.length === 0) return finish('final', reply.text)

    for (const call of reply.toolCalls) {
      const respond = (ok: boolean, output: string) => {
        onEvent({ type: 'tool_result', id: call.id, ok, output })
        messages.push({ role: 'tool', toolCallId: call.id, content: ok ? output : `error: ${output}` })
      }
      if (!isToolName(call.name)) {
        respond(false, `unknown tool: ${call.name}`)
        continue
      }
      onEvent({ type: 'tool_call', id: call.id, tool: call.name, input: call.args })
      if (needsPermission(call.name)) {
        onEvent({
          type: 'permission_request',
          id: call.id,
          tool: call.name,
          summary: describeCall(call.name, call.args),
        })
        const allowed = await askPermission({ id: call.id, summary: describeCall(call.name, call.args) })
        onEvent({ type: 'permission_result', id: call.id, allowed })
        if (!allowed) {
          respond(false, 'denied by user')
          continue
        }
      }
      // o corpo ja esta no contexto: repetir dobraria o custo e a medicao contaria uma vez so
      if (call.name === 'load_skill' && loaded.has(call.args.name ?? '')) {
        respond(true, `skill ${call.args.name} is already loaded above`)
        continue
      }
      try {
        const output = await tools(call.name, call.args)
        if (call.name === 'load_skill') loaded.add(call.args.name ?? '')
        respond(true, output)
      } catch (error) {
        respond(false, error instanceof Error ? error.message : String(error))
      }
    }
  }
  return finish('max_iterations', `stopped after ${maxIterations} iterations`)
}
