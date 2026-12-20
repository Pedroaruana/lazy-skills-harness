export type { AppConfig, ContextReport, GroupRow, Overview, RunState, SkillRow } from '../../../src/core/contract.ts'
export type { LoopEvent, ToolName } from '../../../src/core/events.ts'

export type LineKind = 'cmd' | 'ok' | 'warn' | 'fail' | 'dim' | 'title' | 'model' | 'tool' | 'normal'
export type LineInput = { kind: LineKind; text: string }
export type Line = LineInput & { id: number }
