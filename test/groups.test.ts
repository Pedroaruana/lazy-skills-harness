import { mkdir, mkdtemp, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { buildOverview, groupIndex, loadGroups, parseGroups } from '../src/core/groups.ts'
import type { SkillMeta } from '../src/core/skills.ts'
import type { SkillCounts } from '../src/core/tokens.ts'

const manifest = JSON.stringify({
  modules: [
    { id: 'rules-core', paths: ['rules/common'] },
    { id: 'lang', paths: ['skills/alpha', 'skills/beta', 'scripts/x.js'] },
    { id: 'quality', paths: ['skills/gamma'] },
  ],
})

const skills: SkillMeta[] = ['alpha', 'beta', 'gamma', 'delta'].map((name) => ({ name, description: 'd', file: name }))
const counts: SkillCounts = {
  method: 'approx',
  base: 10,
  catalog: 50,
  bodies: new Map([
    ['alpha', 100],
    ['beta', 300],
    ['gamma', 200],
    ['delta', 400],
  ]),
}

describe('parseGroups', () => {
  it('le so modulos com skills e extrai o nome da pasta', () => {
    expect(parseGroups(manifest)).toEqual([
      { id: 'lang', skills: ['alpha', 'beta'] },
      { id: 'quality', skills: ['gamma'] },
    ])
  })

  it('aceita manifesto sem modulos', () => {
    expect(parseGroups('{}')).toEqual([])
  })
})

describe('loadGroups', () => {
  it('le o manifesto ao lado da pasta skills', async () => {
    const root = await mkdtemp(join(tmpdir(), 'ecc-'))
    await mkdir(join(root, 'skills'))
    await mkdir(join(root, 'manifests'))
    await writeFile(join(root, 'manifests', 'install-modules.json'), manifest)
    expect((await loadGroups(join(root, 'skills'))).map((g) => g.id)).toEqual(['lang', 'quality'])
  })

  it('devolve lista vazia sem manifesto', async () => {
    expect(await loadGroups(join(tmpdir(), 'nao-existe-xyz', 'skills'))).toEqual([])
  })
})

describe('groupIndex', () => {
  it('mapeia nome da skill para o id do modulo', () => {
    expect(groupIndex(parseGroups(manifest)).get('beta')).toBe('lang')
  })
})

describe('buildOverview', () => {
  const overview = buildOverview(skills, counts, parseGroups(manifest))

  it('soma skills e tokens por grupo, do maior para o menor', () => {
    expect(overview.groups.map((g) => [g.id, g.count, g.tokens])).toEqual([
      ['lang', 2, 400],
      ['quality', 1, 200],
      ['outros', 1, 400],
    ])
  })

  it('usa o id como nome quando nao ha traducao', () => {
    expect(overview.groups[0]?.label).toBe('lang')
  })

  it('calcula as medias e o maior corpo', () => {
    expect(overview.stats).toEqual({
      skills: 4,
      avgBody: 250,
      avgCatalogEntry: 10,
      maxBody: { name: 'delta', tokens: 400 },
    })
  })

  it('traduz o nome de modulos conhecidos', () => {
    const o = buildOverview(skills, counts, [{ id: 'security', skills: ['alpha'] }])
    expect(o.groups.find((g) => g.id === 'security')?.label).toBe('segurança')
  })
})
