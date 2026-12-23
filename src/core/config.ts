import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import type { CountMethod } from './contract.ts'
import { createOpenAIClient } from './model.ts'
import { applyProfile, loadSkillIndex, type SkillIndex } from './skills.ts'
import { loadTokenizerCounter, TOKENIZER_NAME } from './tokenizer.ts'
import { approxCounter, type TokenCounter } from './tokens.ts'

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

export type Counter = { count: TokenCounter; method: CountMethod; tokenizer?: string }

// usa o tokenizer do Qwen2.5 quando os arquivos existem. Sem eles, cai na aproximacao e o relatorio diz isso.
// Qualquer outro erro (arquivo corrompido, por exemplo) sobe: nao vira "aproximado" em silencio
export const loadCounter = async (env: Env): Promise<Counter> => {
  const dir = resolve(env.TOKENIZER_DIR ?? 'vendor/tokenizer/qwen2.5-7b-instruct')
  try {
    return { count: await loadTokenizerCounter(dir), method: 'exact', tokenizer: TOKENIZER_NAME }
  } catch (error) {
    if ((error as { code?: string }).code === 'ENOENT') return { count: approxCounter, method: 'approx' }
    throw error
  }
}

export const modelFromEnv = (env: Env) =>
  createOpenAIClient({
    baseUrl: env.LLM_BASE_URL || 'http://localhost:11434/v1',
    model: env.LLM_MODEL || 'qwen2.5:7b',
    apiKey: env.LLM_API_KEY || undefined,
  })
