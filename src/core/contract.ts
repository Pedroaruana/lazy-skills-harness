// tipos do contrato da API, sem imports de Node: o front importa este arquivo direto

export type CountMethod = 'approx' | 'exact'

export type ContextReport = {
  method: CountMethod
  // tokenizer usado quando a contagem e exata
  tokenizer?: string
  skillCount: number
  loadedCount: number
  // (A) prompt base mais o corpo de todas as skills
  allSkills: number
  // (B1) prompt com so nome e descricao
  catalog: number
  // (B2) corpo das skills carregadas na tarefa
  loaded: number
  // (B) B1 mais B2
  lazy: number
  savedPct: number
}

export type SkillRow = { name: string; description: string; tokens: number; group: string }

export type GroupRow = { id: string; label: string; count: number; tokens: number }

export type Overview = {
  groups: GroupRow[]
  stats: {
    skills: number
    // tokens medios do corpo de uma skill e da linha dela no catalogo (nome mais descricao)
    avgBody: number
    avgCatalogEntry: number
    maxBody: { name: string; tokens: number }
  }
}

export type RunState = {
  id: string
  mode: 'live' | 'replay'
  finished: boolean
  pending: { id: string; summary: string }[]
  loaded: string[]
}

export type AppConfig = { allowLive: boolean; skillCount: number; profile: string | null }
