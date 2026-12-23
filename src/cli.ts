import { createInterface } from 'node:readline/promises'
import { loadConfiguredSkills, loadCounter, modelFromEnv } from './core/config.ts'
import type { LoopEvent } from './core/events.ts'
import { runLoop } from './core/loop.ts'
import { toMarkdownTable } from './core/report.ts'
import { buildSystemPrompt } from './core/skills.ts'
import { measureContext } from './core/tokens.ts'
import { createToolRunner } from './core/tools.ts'

const [command, ...args] = process.argv.slice(2)

const loadSkills = async () => {
  try {
    const index = await loadConfiguredSkills(process.env)
    if (index.profile) console.error(`perfil ${index.profile}: ${index.skills.length} skills`)
    return index
  } catch (error) {
    console.error(`[fail] ${error instanceof Error ? error.message : String(error)}`)
    process.exit(1)
  }
}

const line = (event: LoopEvent) => {
  if (event.type === 'model_turn') console.log(`model  ${event.text}`)
  else if (event.type === 'tool_call') console.log(`> ${event.tool} ${JSON.stringify(event.input)}`)
  else if (event.type === 'permission_result') console.log(event.allowed ? '[ ok ] permitido' : '[fail] negado')
  else if (event.type === 'tool_result') console.log(`${event.ok ? '[ ok ]' : '[fail]'} ${event.output.slice(0, 200)}`)
  else if (event.type === 'done') console.log(`fim (${event.reason})`)
}

const skillsCommand = async () => {
  const { skills, skipped } = await loadSkills()
  const query = (args[0] ?? '').toLowerCase()
  const shown = skills.filter((s) => `${s.name} ${s.description}`.toLowerCase().includes(query))
  for (const s of shown) console.log(`${s.name}: ${s.description.slice(0, 100)}`)
  console.log(`\n${shown.length} de ${skills.length} skills (${skipped.length} sem cabecalho valido)`)
}

const contextCommand = async () => {
  const { skills } = await loadSkills()
  const loaded = new Set((args[0] ?? '').split(',').filter(Boolean))
  const { count, method, tokenizer } = await loadCounter(process.env)
  console.log(toMarkdownTable(await measureContext(skills, loaded, count, method, tokenizer)))
  if (method === 'approx') console.error('tokenizer nao encontrado. Para a contagem exata: npm run tokenizer:fetch')
}

const runCommand = async () => {
  const task = args.join(' ')
  if (!task) {
    console.error('uso: run <tarefa>')
    process.exit(1)
  }
  const { skills } = await loadSkills()
  const rl = createInterface({ input: process.stdin, output: process.stdout })
  const result = await runLoop({
    model: modelFromEnv(process.env),
    system: buildSystemPrompt(skills),
    task,
    tools: createToolRunner({ skills, root: process.cwd() }),
    askPermission: async ({ summary }) => {
      console.log(`[ !! ] ${summary}`)
      return /^(s|sim|y|yes)$/i.test((await rl.question('permitir? [s/n] ')).trim())
    },
    onEvent: line,
  })
  rl.close()
  console.log(`skills carregadas: ${result.loadedSkills.join(', ') || 'nenhuma'}`)
  console.log(`tokens do modelo: prompt ${result.usage.promptTokens}, resposta ${result.usage.completionTokens}`)
}

const commands: Record<string, () => Promise<void>> = {
  skills: skillsCommand,
  context: contextCommand,
  run: runCommand,
}
const handler = command ? commands[command] : undefined
if (!handler) {
  console.error('uso: harness <skills [busca] | context [skill1,skill2] | run <tarefa>>')
  process.exit(1)
}
await handler()
