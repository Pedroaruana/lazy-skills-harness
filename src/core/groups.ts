import { readFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import type { GroupRow, Overview } from './contract.ts'
import type { SkillMeta } from './skills.ts'
import type { SkillCounts } from './tokens.ts'

// agrupamento oficial do ECC: manifests/install-modules.json lista os caminhos skills/<nome> de cada modulo
export type SkillGroup = { id: string; skills: string[] }

type Manifest = { modules?: { id: string; paths?: string[] }[] }

export const parseGroups = (manifestText: string): SkillGroup[] => {
  const manifest = JSON.parse(manifestText) as Manifest
  return (manifest.modules ?? [])
    .map((m) => ({
      id: m.id,
      skills: (m.paths ?? []).filter((p) => p.startsWith('skills/')).map((p) => p.split('/')[1] ?? ''),
    }))
    .filter((g) => g.skills.length > 0)
}

// o manifesto fica ao lado da pasta skills (vendor/ecc/manifests). Sem ele, sem agrupamento
export const loadGroups = (skillsDir: string): Promise<SkillGroup[]> =>
  readFile(join(dirname(skillsDir), 'manifests', 'install-modules.json'), 'utf8')
    .then(parseGroups)
    .catch(() => [])

// nomes em portugues escolhidos por mim a partir da descricao de cada modulo. O id e o do ECC
const LABELS: Record<string, string> = {
  'framework-language': 'linguagens e frameworks',
  database: 'bancos de dados',
  'skill-unified-memory': 'memória unificada',
  'documentation-context': 'contexto e ADRs',
  'workflow-quality': 'qualidade e fluxo de trabalho',
  'documentation-governance': 'governança de documentação',
  'optimization-workflows': 'otimização e benchmarks',
  security: 'segurança',
  'research-apis': 'pesquisa e APIs',
  'business-content': 'negócios e conteúdo',
  'operator-workflows': 'fluxos de operador',
  'prediction-market-skills': 'mercados de previsão',
  'operator-desk-patterns': 'padrões de mesa de operação',
  'ito-compute': 'GPU Itô',
  'nasiko-control-plane': 'Nasiko (experimental)',
  'social-distribution': 'redes sociais',
  'media-generation': 'geração de mídia',
  orchestration: 'orquestração',
  'swift-apple': 'Swift e Apple',
  'config-health': 'saúde da configuração',
  'agentic-patterns': 'agentes e harness',
  'devops-infra': 'devops e infraestrutura',
  'machine-learning': 'machine learning',
  'supply-chain-domain': 'cadeia de suprimentos',
  'document-processing': 'processamento de documentos',
  'documentation-change-impact': 'impacto de mudanças',
  'documentation-module-governance': 'governança de módulos',
  'documentation-test-regression': 'testes e regressão',
  'ecc-contribution-review': 'revisão de contribuição',
}

const OTHER = 'outros'

export const groupIndex = (groups: SkillGroup[]) => {
  const byName = new Map<string, string>()
  for (const g of groups) for (const name of g.skills) byName.set(name, g.id)
  return byName
}

export const buildOverview = (skills: SkillMeta[], counts: SkillCounts, groups: SkillGroup[]): Overview => {
  const byName = groupIndex(groups)
  const rows = new Map<string, GroupRow>()
  let total = 0
  let max = { name: '', tokens: 0 }
  for (const skill of skills) {
    const tokens = counts.bodies.get(skill.name) ?? 0
    total += tokens
    if (tokens > max.tokens) max = { name: skill.name, tokens }
    const id = byName.get(skill.name) ?? OTHER
    const row = rows.get(id) ?? { id, label: LABELS[id] ?? id, count: 0, tokens: 0 }
    row.count += 1
    row.tokens += tokens
    rows.set(id, row)
  }
  const n = skills.length || 1
  return {
    groups: [...rows.values()].sort((a, b) => b.count - a.count),
    stats: {
      skills: skills.length,
      avgBody: Math.round(total / n),
      maxBody: max,
      avgCatalogEntry: Math.round((counts.catalog - counts.base) / n),
    },
  }
}
