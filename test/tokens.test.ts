import { describe, expect, it } from 'vitest'
import { loadSkillIndex } from '../src/core/skills.ts'
import { approxCounter, measureContext } from '../src/core/tokens.ts'
import { makeSkillsDir, skillFile } from './helpers.ts'

describe('measureContext', () => {
  it('compara todas as skills contra descricoes mais as carregadas', async () => {
    const dir = await makeSkillsDir({
      a: skillFile('alpha', 'primeira', 'x'.repeat(4000)),
      b: skillFile('beta', 'segunda', 'y'.repeat(4000)),
    })
    const { skills } = await loadSkillIndex(dir)
    const r = await measureContext(skills, new Set(['alpha']), approxCounter, 'approx')
    expect(r.method).toBe('approx')
    expect(r.skillCount).toBe(2)
    expect(r.loadedCount).toBe(1)
    expect(r.lazy).toBe(r.catalog + r.loaded)
    expect(r.lazy).toBeLessThan(r.allSkills)
    expect(r.savedPct).toBeGreaterThan(0)
  })

  it('sem skills carregadas, B e so o catalogo', async () => {
    const dir = await makeSkillsDir({ a: skillFile('alpha', 'primeira', 'x'.repeat(400)) })
    const { skills } = await loadSkillIndex(dir)
    const r = await measureContext(skills, new Set(), approxCounter, 'approx')
    expect(r.loaded).toBe(0)
    expect(r.lazy).toBe(r.catalog)
  })

  it('usa o contador injetado', async () => {
    const dir = await makeSkillsDir({ a: skillFile('alpha', 'primeira') })
    const { skills } = await loadSkillIndex(dir)
    const r = await measureContext(skills, new Set(), () => 1, 'exact')
    expect(r).toMatchObject({ method: 'exact', allSkills: 2, catalog: 1, lazy: 1 })
  })
})
