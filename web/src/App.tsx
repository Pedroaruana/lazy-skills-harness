import { useEffect } from 'react'
import { useRoute, type Route } from './lib/router.ts'
import { useTerminal } from './terminal/useTerminal.ts'
import { Context } from './views/Context.tsx'
import { Skills } from './views/Skills.tsx'
import { Terminal } from './views/Terminal.tsx'

const NAV: [Route['view'], string, string][] = [
  ['terminal', '#/', 'terminal'],
  ['skills', '#/skills', 'skills'],
  ['context', '#/contexto', 'contexto'],
]

const TITLES: Record<Route['view'], string> = {
  terminal: 'lazy-skills-harness',
  skills: 'skills | lazy-skills-harness',
  context: 'contexto | lazy-skills-harness',
}

const WIDTH: Record<Route['view'], string> = {
  terminal: 'max-w-[88rem]',
  skills: 'max-w-5xl',
  context: 'max-w-5xl',
}

export const App = () => {
  const route = useRoute()
  // o estado do terminal fica aqui para sobreviver a troca de tela
  const term = useTerminal()

  useEffect(() => {
    document.title = TITLES[route.view]
  }, [route.view])

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-10 flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-edge bg-panel px-4 py-2">
        <a href="#/" className="flex items-center gap-2 text-bright no-underline">
          <img src="/logo.png" alt="" className="h-8 w-auto" />
          <span className="text-sm font-bold">lazy-skills-harness</span>
        </a>
        <nav className="ml-auto flex gap-0.5" aria-label="Telas">
          {NAV.map(([view, href, label]) => (
            <a
              key={view}
              href={href}
              aria-current={route.view === view ? 'page' : undefined}
              className={`inline-flex min-h-8 items-center px-2.5 py-1.5 text-xs no-underline ${route.view === view ? 'bg-bright text-ink' : 'text-mute hover:text-bright'}`}
            >
              {label}
            </a>
          ))}
        </nav>
      </header>
      <main className={`mx-auto w-full flex-1 px-4 py-6 ${WIDTH[route.view]}`}>
        {route.view === 'terminal' && <Terminal term={term} />}
        {route.view === 'skills' && (
          <Skills key={`${route.query}|${route.group}`} initialQuery={route.query} group={route.group} />
        )}
        {route.view === 'context' && <Context />}
      </main>
    </div>
  )
}
