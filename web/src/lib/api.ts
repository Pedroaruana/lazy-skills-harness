import type { AppConfig, ContextReport, LoopEvent, Overview, RunState, SkillRow } from './types.ts'

export class ApiError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

const request = async <T>(path: string, init?: RequestInit): Promise<T> => {
  const res = await fetch(path, init)
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as { error?: string } | null
    throw new ApiError(res.status, body?.error ?? `erro ${res.status}`)
  }
  return (await res.json()) as T
}

const post = <T>(path: string, body: unknown) =>
  request<T>(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })

export const getConfig = () => request<AppConfig>('/api/config')
export const getSkills = () => request<SkillRow[]>('/api/skills')
export const getSkillBody = (name: string) =>
  request<{ name: string; description: string; body: string }>(`/api/skills/${encodeURIComponent(name)}`)
export const getContext = () => request<ContextReport>('/api/context')
export const getOverview = () => request<Overview>('/api/overview')
export const getRun = (id: string) => request<RunState>(`/api/runs/${id}`)
export const getMetrics = (id: string) => request<ContextReport>(`/api/runs/${id}/metrics`)
export const createRun = (task: string, mode: 'live' | 'replay') => post<{ id: string }>('/api/runs', { task, mode })
export const answerPermission = (runId: string, callId: string, allow: boolean) =>
  post<{ ok: boolean }>(`/api/runs/${runId}/permissions/${callId}`, { allow })

const EVENT_TYPES = [
  'model_turn',
  'tool_call',
  'permission_request',
  'permission_result',
  'tool_result',
  'done',
] as const

// fecha sozinho no evento done: sem isso o EventSource reconectaria e repetiria a run inteira
export const openEvents = (runId: string, onEvent: (event: LoopEvent) => void, onError: () => void) => {
  const source = new EventSource(`/api/runs/${runId}/events`)
  for (const type of EVENT_TYPES) {
    source.addEventListener(type, (message) => {
      const event = JSON.parse(String((message as MessageEvent).data)) as LoopEvent
      onEvent(event)
      if (event.type === 'done') source.close()
    })
  }
  source.onerror = () => {
    source.close()
    onError()
  }
  return () => source.close()
}
