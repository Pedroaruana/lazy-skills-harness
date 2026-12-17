import { mkdtemp, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import { needsPermission } from '../src/core/permissions.ts'
import { loadSkillIndex } from '../src/core/skills.ts'
import { createToolRunner, type ToolRunner } from '../src/core/tools.ts'
import { makeSkillsDir, skillFile } from './helpers.ts'

let tools: ToolRunner
let root: string

beforeAll(async () => {
  const skillsDir = await makeSkillsDir({ a: skillFile('alpha', 'primeira', 'CORPO ALPHA') })
  root = await mkdtemp(join(tmpdir(), 'ws-'))
  await writeFile(join(root, 'ok.txt'), 'conteudo')
  const { skills } = await loadSkillIndex(skillsDir)
  tools = createToolRunner({ skills, root, maxOutputChars: 50 })
})

describe('permissoes', () => {
  it('so run_command pede confirmacao', () => {
    expect(needsPermission('run_command')).toBe(true)
    expect(needsPermission('read_file')).toBe(false)
    expect(needsPermission('load_skill')).toBe(false)
  })
})

describe('load_skill', () => {
  it('devolve o corpo completo', async () => {
    expect(await tools('load_skill', { name: 'alpha' })).toContain('CORPO ALPHA')
  })

  it('falha para skill inexistente', async () => {
    await expect(tools('load_skill', { name: 'nope' })).rejects.toThrow('unknown skill')
  })
})

describe('read_file', () => {
  it('le arquivo dentro da pasta', async () => {
    expect(await tools('read_file', { path: 'ok.txt' })).toBe('conteudo')
  })

  it('bloqueia caminho fora da pasta', async () => {
    await expect(tools('read_file', { path: '../../etc/passwd' })).rejects.toThrow()
    await expect(tools('read_file', { path: join(tmpdir()) })).rejects.toThrow()
  })

  it('bloqueia link simbolico que aponta para fora', async () => {
    const outside = await mkdtemp(join(tmpdir(), 'out-'))
    await writeFile(join(outside, 'secret.txt'), 'segredo')
    try {
      await symlink(join(outside, 'secret.txt'), join(root, 'link.txt'))
    } catch {
      return // sem permissao para criar link no Windows
    }
    await expect(tools('read_file', { path: 'link.txt' })).rejects.toThrow('outside workspace')
  })
})

describe('run_command', () => {
  it('devolve a saida', async () => {
    expect(await tools('run_command', { command: 'node -e "console.log(42)"' })).toContain('42')
  })

  it('trunca saida longa', async () => {
    const out = await tools('run_command', { command: 'node -e "console.log(\'x\'.repeat(500))"' })
    expect(out).toContain('[truncated')
  })

  it('falha com codigo de saida diferente de zero', async () => {
    await expect(tools('run_command', { command: 'node -e "process.exit(3)"' })).rejects.toThrow('exit 3')
  })
})
