import { mkdir, mkdtemp, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

export const makeSkillsDir = async (skills: Record<string, string>) => {
  const dir = await mkdtemp(join(tmpdir(), 'skills-'))
  for (const [folder, content] of Object.entries(skills)) {
    await mkdir(join(dir, folder))
    await writeFile(join(dir, folder, 'SKILL.md'), content)
  }
  return dir
}

export const skillFile = (name: string, description: string, body = 'body') =>
  `---\nname: ${name}\ndescription: ${description}\n---\n\n${body}\n`
