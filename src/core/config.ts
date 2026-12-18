import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { createOpenAIClient } from './model.ts'
import { applyProfile, loadSkillIndex, type SkillIndex } from './skills.ts'

type Env = Record<string, string | undefined>

export const loadConfiguredSkills = async (env: Env): Promise<SkillIndex & { profile: string | null; dir: string }> => {
  const dir = resolve(env.SKILLS_DIR ?? 'vendor/ecc/skills')
  const index = await loadSkillIndex(dir).catch((cause: unknown) => {
    throw new Error(`skills not found in ${dir}. Run: npm run skills:fetch`, { cause })
  })
  const profile = env.SKILLS_PROFILE || null
  if (!profile) return { ...index, profile, dir }
  const { skills, missing } = applyProfile(index.skills, await readFile(profile, 'utf8'))
  if (missing.length) throw new Error(`profile skills not found: ${missing.join(', ')}`)
  return { skills, skipped: index.skipped, profile, dir }
}

export const modelFromEnv = (env: Env) =>
  createOpenAIClient({
    baseUrl: env.LLM_BASE_URL || 'http://localhost:11434/v1',
    model: env.LLM_MODEL || 'qwen2.5:7b',
    apiKey: env.LLM_API_KEY || undefined,
  })
