import { useEffect, useState } from 'react'

export type Route = { view: 'terminal' | 'skills' | 'context' | 'legal'; query: string; group: string }

export const parseHash = (hash: string): Route => {
  const [path = '', search = ''] = hash.replace(/^#\/?/, '').split('?')
  const params = new URLSearchParams(search)
  if (path === 'skills') return { view: 'skills', query: params.get('q') ?? '', group: params.get('g') ?? '' }
  if (path === 'contexto') return { view: 'context', query: '', group: '' }
  if (path === 'privacidade') return { view: 'legal', query: '', group: '' }
  return { view: 'terminal', query: '', group: '' }
}

export const go = (hash: string) => {
  location.hash = hash
}

export const useRoute = () => {
  const [route, setRoute] = useState(() => parseHash(location.hash))
  useEffect(() => {
    const onChange = () => setRoute(parseHash(location.hash))
    window.addEventListener('hashchange', onChange)
    return () => window.removeEventListener('hashchange', onChange)
  }, [])
  return route
}
