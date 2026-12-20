import { describe, expect, it } from 'vitest'
import { parseHash } from '../src/lib/router.ts'

describe('parseHash', () => {
  it('abre o terminal por padrao', () => {
    expect(parseHash('')).toEqual({ view: 'terminal', query: '', group: '' })
    expect(parseHash('#/')).toEqual({ view: 'terminal', query: '', group: '' })
    expect(parseHash('#/qualquer-coisa')).toEqual({ view: 'terminal', query: '', group: '' })
  })

  it('reconhece skills com e sem busca', () => {
    expect(parseHash('#/skills')).toEqual({ view: 'skills', query: '', group: '' })
    expect(parseHash('#/skills?q=react%20patterns')).toEqual({ view: 'skills', query: 'react patterns', group: '' })
  })

  it('reconhece o filtro por grupo', () => {
    expect(parseHash('#/skills?g=workflow-quality')).toEqual({ view: 'skills', query: '', group: 'workflow-quality' })
    expect(parseHash('#/skills?q=tdd&g=security')).toEqual({ view: 'skills', query: 'tdd', group: 'security' })
  })

  it('reconhece a pagina de privacidade e termos', () => {
    expect(parseHash('#/privacidade')).toEqual({ view: 'legal', query: '', group: '' })
  })

  it('reconhece contexto', () => {
    expect(parseHash('#/contexto')).toEqual({ view: 'context', query: '', group: '' })
  })
})
