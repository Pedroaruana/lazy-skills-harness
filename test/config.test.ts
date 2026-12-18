import { mkdtemp, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { loadConfiguredSkills } from '../src/core/config.ts'
import { makeSkillsDir, skillFile } from './helpers.ts'

describe('loadConfiguredSkills', () => {
  it('le todas as skills sem perfil', async () => {
    const dir = await makeSkillsDir({ a: skillFile('alpha', 'd'), b: skillFile('beta', 'd') })
    const r = await loadConfiguredSkills({ SKILLS_DIR: dir })
    expect(r.skills).toHaveLength(2)
    expect(r.profile).toBeNull()
  })

  it('aplica o perfil', async () => {
    const dir = await makeSkillsDir({ a: skillFile('alpha', 'd'), b: skillFile('beta', 'd') })
    const profile = join(await mkdtemp(join(tmpdir(), 'prof-')), 'p.txt')
    await writeFile(profile, 'beta\n')
    const r = await loadConfiguredSkills({ SKILLS_DIR: dir, SKILLS_PROFILE: profile })
    expect(r.skills.map((s) => s.name)).toEqual(['beta'])
  })

  it('falha com nome de perfil inexistente', async () => {
    const dir = await makeSkillsDir({ a: skillFile('alpha', 'd') })
    const profile = join(await mkdtemp(join(tmpdir(), 'prof-')), 'p.txt')
    await writeFile(profile, 'nope\n')
    await expect(loadConfiguredSkills({ SKILLS_DIR: dir, SKILLS_PROFILE: profile })).rejects.toThrow('nope')
  })

  it('falha com mensagem util quando a pasta nao existe', async () => {
    await expect(loadConfiguredSkills({ SKILLS_DIR: join(tmpdir(), 'nao-existe-xyz') })).rejects.toThrow('skills:fetch')
  })
})
