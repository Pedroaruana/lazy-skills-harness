import type { ContextReport, CountMethod } from './contract.ts'
import { buildSystemPrompt, readSkillBody, type SkillMeta } from './skills.ts'

export type { ContextReport, CountMethod }

export type TokenCounter = (text: string) => number | Promise<number>

// aproximacao sem tokenizer: ~4 caracteres por token. So para uso sem modelo, sempre rotulada como aproximada
export const approxCounter: TokenCounter = (text) => Math.ceil(text.length / 4)

// contagens por skill, feitas uma vez e reaproveitadas (a API calcula o relatorio varias vezes)
export type SkillCounts = {
  method: CountMethod
  // nome do tokenizer, quando a contagem e exata
  tokenizer?: string
  base: number
  catalog: number
  bodies: Map<string, number>
}

export const countSkills = async (
  skills: SkillMeta[],
  count: TokenCounter,
  method: CountMethod,
  tokenizer?: string,
): Promise<SkillCounts> => {
  const bodies = new Map<string, number>()
  for (const skill of skills) bodies.set(skill.name, await count(await readSkillBody(skill)))
  return {
    method,
    tokenizer,
    base: await count(buildSystemPrompt([])),
    catalog: await count(buildSystemPrompt(skills)),
    bodies,
  }
}

export const reportFrom = (counts: SkillCounts, loadedNames: Iterable<string>): ContextReport => {
  const loadedSet = new Set(loadedNames)
  let all = 0
  let loaded = 0
  for (const [name, tokens] of counts.bodies) {
    all += tokens
    if (loadedSet.has(name)) loaded += tokens
  }
  const allSkills = counts.base + all
  const lazy = counts.catalog + loaded
  const savedPct = allSkills === 0 ? 0 : Math.round(((allSkills - lazy) / allSkills) * 1000) / 10
  return {
    method: counts.method,
    tokenizer: counts.tokenizer,
    skillCount: counts.bodies.size,
    loadedCount: [...loadedSet].filter((n) => counts.bodies.has(n)).length,
    allSkills,
    catalog: counts.catalog,
    loaded,
    lazy,
    savedPct,
  }
}

export const measureContext = async (
  skills: SkillMeta[],
  loadedNames: ReadonlySet<string>,
  count: TokenCounter,
  method: CountMethod,
  tokenizer?: string,
): Promise<ContextReport> => reportFrom(await countSkills(skills, count, method, tokenizer), loadedNames)
