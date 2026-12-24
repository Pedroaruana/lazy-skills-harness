import { mkdtemp, readFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { benchRow, parseTasks, toBenchTable, type BenchRow } from '../src/core/bench.ts'
import { loadConfiguredSkills, loadCounter, modelFromEnv } from '../src/core/config.ts'
import { runLoop } from '../src/core/loop.ts'
import { buildSystemPrompt } from '../src/core/skills.ts'
import { countSkills } from '../src/core/tokens.ts'
import { createToolRunner } from '../src/core/tools.ts'

// sem --live: cenario, com as skills que cada tarefa cita em tasks.json.
// com --live: o modelo decide o que carregar, e a tabela mostra o que ele carregou de fato
const live = process.argv.includes('--live')

const { skills, profile } = await loadConfiguredSkills(process.env)
const tasks = parseTasks(await readFile('bench/tasks.json', 'utf8'), new Set(skills.map((s) => s.name)))
const { count, method, tokenizer } = await loadCounter(process.env)
const counts = await countSkills(skills, count, method, tokenizer)

const rows: BenchRow[] = []
if (!live) {
  for (const t of tasks) rows.push(benchRow(counts, t.id, t.skills))
} else {
  const workspace = await mkdtemp(join(tmpdir(), 'bench-'))
  for (const t of tasks) {
    console.error(`rodando ${t.id}...`)
    const result = await runLoop({
      model: modelFromEnv(process.env),
      system: buildSystemPrompt(skills),
      task: t.task,
      tools: createToolRunner({ skills, root: workspace }),
      // medicao sem ninguem olhando: nenhum comando e executado
      askPermission: async () => false,
    })
    // uma run que falhou nao vira "carregou zero skills" na tabela
    if (result.reason === 'error') throw new Error(`${t.id} falhou: ${result.text}`)
    rows.push(benchRow(counts, t.id, result.loadedSkills))
  }
}

const source = live
  ? `decididas pelo modelo ${process.env.LLM_MODEL || 'qwen2.5:7b'}`
  : 'cenário definido em bench/tasks.json, não é comportamento do modelo'
console.log(toBenchTable(rows, `${source}${profile ? ` (perfil ${profile})` : ''}`))
