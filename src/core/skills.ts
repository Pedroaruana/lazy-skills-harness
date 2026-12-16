import { readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'

export type SkillMeta = { name: string; description: string; file: string }
export type SkillIndex = { skills: SkillMeta[]; skipped: string[] }

const unquote = (value: string) => {
  const quoted = (value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))
  return value.length >= 2 && quoted ? value.slice(1, -1) : value
}

// le so o cabecalho YAML. Aceita descricao em varias linhas e marcadores de bloco (> e |)
export const parseFrontmatter = (text: string): { name: string; description: string } | null => {
  const match = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text)
  if (!match?.[1]) return null
  const fields: Record<string, string> = {}
  let key: string | null = null
  for (const line of match[1].split(/\r?\n/)) {
    const kv = /^([A-Za-z_][\w-]*):\s*(.*)$/.exec(line)
    if (kv?.[1] !== undefined) {
      key = kv[1]
      const value = kv[2] ?? ''
      fields[key] = /^[>|][+-]?$/.test(value) ? '' : value
    } else if (key && /^\s+\S/.test(line)) {
      fields[key] = `${fields[key] ?? ''} ${line.trim()}`
    }
  }
  const name = unquote((fields.name ?? '').trim())
  const description = unquote((fields.description ?? '').trim())
  return name && description ? { name, description } : null
}

export const loadSkillIndex = async (dir: string): Promise<SkillIndex> => {
  const entries = await readdir(dir, { withFileTypes: true })
  const skills: SkillMeta[] = []
  const skipped: string[] = []
  for (const entry of entries) {
    if (!entry.isDirectory()) continue
    const file = join(dir, entry.name, 'SKILL.md')
    const meta = await readFile(file, 'utf8')
      .then(parseFrontmatter)
      .catch(() => null)
    if (meta) skills.push({ ...meta, file })
    else skipped.push(entry.name)
  }
  skills.sort((a, b) => a.name.localeCompare(b.name))
  return { skills, skipped }
}

// perfil: lista fixa de nomes, um por linha. Linhas vazias e comentarios (#) sao ignorados
export const applyProfile = (skills: SkillMeta[], profileText: string) => {
  const wanted = profileText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('#'))
  const byName = new Map(skills.map((s) => [s.name, s]))
  const picked = wanted.flatMap((n) => byName.get(n) ?? [])
  const missing = wanted.filter((n) => !byName.has(n))
  return { skills: picked, missing }
}

export const readSkillBody = (skill: SkillMeta) => readFile(skill.file, 'utf8')

export const buildSystemPrompt = (skills: SkillMeta[]) =>
  [
    'You are a coding agent with three tools: load_skill, read_file and run_command.',
    'Below is a catalog of skills. Each entry has only a name and a short description.',
    'When the task matches a skill, call load_skill with its exact name to get the full instructions before acting.',
    'Do not guess the content of a skill you have not loaded. Answer directly when no skill is needed.',
    '',
    'Skills:',
    ...skills.map((s) => `- ${s.name}: ${s.description}`),
  ].join('\n')
