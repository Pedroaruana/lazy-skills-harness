import { useEffect, useRef, useState } from 'react'

// anima o numero exibido ate o valor novo, com desaceleracao no fim
export const useCountUp = (target: number, ms = 700) => {
  const [value, setValue] = useState(0)
  const from = useRef(0)

  useEffect(() => {
    const begin = from.current
    const start = performance.now()
    let frame = 0
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / ms)
      const next = Math.round(begin + (target - begin) * (1 - (1 - t) ** 3))
      from.current = next
      setValue(next)
      if (t < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [target, ms])

  return value
}
