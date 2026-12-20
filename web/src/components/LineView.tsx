import type { Line, LineKind } from '../lib/types.ts'

const PREFIX: Partial<Record<LineKind, string>> = {
  cmd: '> ',
  ok: '[ ok ] ',
  warn: '[ !! ] ',
  fail: '[fail] ',
  model: 'ia',
  tool: '  + ',
}

// cada tipo de linha tem seu visual, sempre em tons de cinza
const PREFIX_STYLE: Partial<Record<LineKind, string>> = {
  cmd: 'font-bold text-bright',
  ok: 'font-bold text-bright',
  warn: 'font-bold text-bright underline',
  fail: 'bg-bright px-0.5 font-bold text-ink',
  model: 'mr-2 bg-bright px-1 font-bold text-ink',
  tool: 'text-mute',
}

const TEXT_STYLE: Partial<Record<LineKind, string>> = {
  cmd: 'text-bright',
  dim: 'text-mute',
  tool: 'text-soft',
  model: 'text-bright',
  fail: 'text-bright',
  title: 'mt-3 inline-block font-bold text-bright',
}

export const LineView = ({ line }: { line: Line }) => (
  <div className="min-h-[1.6em] animate-line-in break-words whitespace-pre-wrap">
    {PREFIX[line.kind] && <span className={PREFIX_STYLE[line.kind]}>{PREFIX[line.kind]}</span>}
    <span className={TEXT_STYLE[line.kind]}>{line.text}</span>
  </div>
)
