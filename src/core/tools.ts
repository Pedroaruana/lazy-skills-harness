import { exec } from 'node:child_process'
import { readFile, realpath } from 'node:fs/promises'
import { isAbsolute, relative, resolve } from 'node:path'
import { promisify } from 'node:util'
import type { ToolName } from './events.ts'
import { readSkillBody, type SkillMeta } from './skills.ts'

const run = promisify(exec)

export type ToolRunner = (tool: ToolName, input: Record<string, string>) => Promise<string>

export const isToolName = (value: string): value is ToolName =>
  value === 'load_skill' || value === 'read_file' || value === 'run_command'

export const toolSpecs = [
  {
    name: 'load_skill',
    description: 'Load the full instructions of a skill from the catalog by its exact name.',
    parameters: { name: 'Exact skill name from the catalog' },
  },
  {
    name: 'read_file',
    description: 'Read a text file inside the workspace.',
    parameters: { path: 'Path relative to the workspace' },
  },
  {
    name: 'run_command',
    description: 'Run a shell command in the workspace. Requires human approval.',
    parameters: { command: 'The command line to run' },
  },
] as const

export type ToolOptions = {
  skills: SkillMeta[]
  root: string
  commandTimeoutMs?: number
  maxOutputChars?: number
}

const truncate = (text: string, max: number) =>
  text.length > max ? `${text.slice(0, max)}\n[truncated ${text.length - max} chars]` : text

export const createToolRunner = ({
  skills,
  root,
  commandTimeoutMs = 30_000,
  maxOutputChars = 8000,
}: ToolOptions): ToolRunner => {
  const loadSkill = async (name: string) => {
    const skill = skills.find((s) => s.name === name)
    if (!skill) throw new Error(`unknown skill: ${name}`)
    return readSkillBody(skill)
  }

  const readInside = async (path: string) => {
    const base = await realpath(root)
    const target = await realpath(resolve(base, path))
    const rel = relative(base, target)
    if (rel.startsWith('..') || isAbsolute(rel)) throw new Error('path outside workspace')
    return truncate(await readFile(target, 'utf8'), maxOutputChars)
  }

  const runCommand = async (command: string) => {
    try {
      const { stdout, stderr } = await run(command, { cwd: root, timeout: commandTimeoutMs, maxBuffer: 1024 * 1024 })
      return truncate(`${stdout}${stderr}`, maxOutputChars)
    } catch (error) {
      const e = error as { code?: number | string; stdout?: string; stderr?: string; message: string }
      const output = truncate(`${e.stdout ?? ''}${e.stderr ?? ''}`, maxOutputChars)
      throw new Error(`exit ${String(e.code ?? 'error')}: ${output || e.message}`, { cause: error })
    }
  }

  return async (tool, input) => {
    if (tool === 'load_skill') return loadSkill(input.name ?? '')
    if (tool === 'read_file') return readInside(input.path ?? '')
    return runCommand(input.command ?? '')
  }
}
