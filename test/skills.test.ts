import { describe, expect, it } from 'vitest'
import { applyProfile, buildSystemPrompt, loadSkillIndex, parseFrontmatter } from '../src/core/skills.ts'
import { makeSkillsDir, skillFile } from './helpers.ts'

describe('parseFrontmatter', () => {
  it('le name e description', () => {
    expect(parseFrontmatter(skillFile('abc', 'Faz algo'))).toEqual({ name: 'abc', description: 'Faz algo' })
  })

  it('ignora chaves aninhadas e outras chaves', () => {
    const text = '---\nname: abc\ndescription: Faz algo\nmetadata:\n  origin: ECC\ntools: Read, Write\n---\n# T'
    expect(parseFrontmatter(text)).toEqual({ name: 'abc', description: 'Faz algo' })
  })

  it('junta descricao em varias linhas', () => {
    const text = '---\nname: abc\ndescription: >\n  primeira linha\n  segunda linha\n---\n'
    expect(parseFrontmatter(text)?.description).toBe('primeira linha segunda linha')
  })

  it('remove aspas', () => {
    expect(parseFrontmatter('---\nname: "abc"\ndescription: \'x y\'\n---\n')).toEqual({
      name: 'abc',
      description: 'x y',
    })
  })

  it('aceita CRLF', () => {
    expect(parseFrontmatter('---\r\nname: abc\r\ndescription: d\r\n---\r\ncorpo')).toEqual({
      name: 'abc',
      description: 'd',
    })
  })

  it('devolve null sem cabecalho ou sem descricao', () => {
    expect(parseFrontmatter('# so titulo')).toBeNull()
    expect(parseFrontmatter('---\nname: abc\n---\n')).toBeNull()
  })
})

describe('loadSkillIndex', () => {
  it('lista skills ordenadas e separa as invalidas', async () => {
    const dir = await makeSkillsDir({
      b: skillFile('beta', 'segunda'),
      a: skillFile('alpha', 'primeira'),
      c: '# sem cabecalho',
    })
    const { skills, skipped } = await loadSkillIndex(dir)
    expect(skills.map((s) => s.name)).toEqual(['alpha', 'beta'])
    expect(skipped).toEqual(['c'])
  })
})

describe('applyProfile', () => {
  const all = ['alpha', 'beta', 'gamma'].map((name) => ({ name, description: 'd', file: name }))

  it('mantem so as skills da lista, na ordem da lista', () => {
    const { skills, missing } = applyProfile(all, 'gamma\nalpha\n')
    expect(skills.map((s) => s.name)).toEqual(['gamma', 'alpha'])
    expect(missing).toEqual([])
  })

  it('ignora comentarios e linhas vazias e aponta nomes inexistentes', () => {
    const { skills, missing } = applyProfile(all, '# demo\n\nbeta\nnope\n')
    expect(skills.map((s) => s.name)).toEqual(['beta'])
    expect(missing).toEqual(['nope'])
  })
})

describe('buildSystemPrompt', () => {
  it('lista so nome e descricao', () => {
    const prompt = buildSystemPrompt([{ name: 'alpha', description: 'primeira', file: 'x' }])
    expect(prompt).toContain('- alpha: primeira')
    expect(prompt).not.toContain('x/SKILL.md')
  })
})
