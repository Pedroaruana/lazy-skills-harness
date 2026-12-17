import { toolSpecs } from './tools.ts'

export type ToolCall = { id: string; name: string; args: Record<string, string> }
export type Usage = { promptTokens: number; completionTokens: number }

export type ChatMessage =
  | { role: 'system' | 'user'; content: string }
  | { role: 'assistant'; content: string; toolCalls: ToolCall[] }
  | { role: 'tool'; toolCallId: string; content: string }

export type ModelReply = { text: string; toolCalls: ToolCall[]; usage?: Usage }
export type ModelClient = { chat: (messages: ChatMessage[]) => Promise<ModelReply> }

export type OpenAIConfig = { baseUrl: string; model: string; apiKey?: string }

type Completion = {
  choices?: {
    message?: {
      content?: string | null
      tool_calls?: { id?: string; function?: { name: string; arguments?: string } }[]
    }
  }[]
  usage?: { prompt_tokens?: number; completion_tokens?: number }
}

const parseArgs = (raw: string | undefined): Record<string, string> => {
  try {
    const parsed: unknown = JSON.parse(raw || '{}')
    if (typeof parsed !== 'object' || parsed === null) return {}
    return Object.fromEntries(Object.entries(parsed).map(([k, v]) => [k, String(v)]))
  } catch {
    return {}
  }
}

const toWire = (m: ChatMessage) => {
  if (m.role === 'tool') return { role: 'tool', tool_call_id: m.toolCallId, content: m.content }
  if (m.role === 'assistant' && m.toolCalls.length) {
    return {
      role: 'assistant',
      content: m.content,
      tool_calls: m.toolCalls.map((c) => ({
        id: c.id,
        type: 'function',
        function: { name: c.name, arguments: JSON.stringify(c.args) },
      })),
    }
  }
  return { role: m.role, content: m.content }
}

const toWireTool = (t: (typeof toolSpecs)[number]) => ({
  type: 'function',
  function: {
    name: t.name,
    description: t.description,
    parameters: {
      type: 'object',
      properties: Object.fromEntries(
        Object.entries(t.parameters).map(([k, d]) => [k, { type: 'string', description: d }]),
      ),
      required: Object.keys(t.parameters),
    },
  },
})

// qualquer endpoint compativel com /v1/chat/completions: Ollama, Groq, OpenRouter, Gemini
export const createOpenAIClient = ({ baseUrl, model, apiKey }: OpenAIConfig): ModelClient => ({
  chat: async (messages) => {
    const res = await fetch(`${baseUrl.replace(/\/$/, '')}/chat/completions`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...(apiKey ? { authorization: `Bearer ${apiKey}` } : {}) },
      body: JSON.stringify({ model, messages: messages.map(toWire), tools: toolSpecs.map(toWireTool), stream: false }),
    })
    if (!res.ok) throw new Error(`model request failed: ${res.status} ${(await res.text()).slice(0, 300)}`)
    const data = (await res.json()) as Completion
    const message = data.choices?.[0]?.message
    const toolCalls = (message?.tool_calls ?? []).map((c, i) => ({
      id: c.id || `call_${i}`,
      name: c.function?.name ?? '',
      args: parseArgs(c.function?.arguments),
    }))
    const usage = data.usage
      ? { promptTokens: data.usage.prompt_tokens ?? 0, completionTokens: data.usage.completion_tokens ?? 0 }
      : undefined
    return { text: message?.content ?? '', toolCalls, usage }
  },
})

// respostas roteirizadas, para testes e para rodar sem modelo
export const createMockModel = (replies: ModelReply[]): ModelClient => {
  let i = 0
  return {
    chat: async () => {
      const reply = replies[i++]
      if (!reply) throw new Error('mock model has no more replies')
      return reply
    },
  }
}
