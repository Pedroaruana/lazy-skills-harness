import { useEffect, useRef, useState } from 'react'
import type { LineInput } from '../lib/types.ts'
import { LineView } from './LineView.tsx'

const STEP_MS = 260
const KEY = 'booted'

// as linhas de inicializacao aparecem uma a uma na primeira visita da sessao. Depois, ja vem prontas
export const Boot = ({ lines }: { lines: LineInput[] }) => {
  const instant = useRef(sessionStorage.getItem(KEY) === '1' || matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [shown, setShown] = useState(0)
  const count = instant.current ? lines.length : shown

  useEffect(() => {
    if (lines.length === 0) return
    if (shown >= lines.length) {
      sessionStorage.setItem(KEY, '1')
      return
    }
    const timer = setTimeout(() => setShown((s) => s + 1), STEP_MS)
    return () => clearTimeout(timer)
  }, [shown, lines.length])

  return (
    <div className="text-sm">
      {lines.slice(0, count).map((line, i) => (
        <LineView key={i} line={{ ...line, id: i }} />
      ))}
    </div>
  )
}

const FRAMES = ['|', '/', '-', '\\']

export const Spinner = ({ label }: { label: string }) => {
  const [frame, setFrame] = useState(0)
  useEffect(() => {
    const timer = setInterval(() => setFrame((f) => (f + 1) % FRAMES.length), 110)
    return () => clearInterval(timer)
  }, [])
  return (
    <div className="text-sm text-mute" role="status">
      <span className="inline-block w-4 text-bright">{FRAMES[frame]}</span>
      {label}
    </div>
  )
}
