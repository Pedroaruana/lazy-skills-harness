import { copyFileSync, existsSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'

// promove uma run gravada em runs/ a replay do deploy publico: npm run replay:set -- <id da run>
const id = process.argv[2] ?? ''
if (!/^[0-9a-f-]{36}$/.test(id)) {
  console.error('uso: npm run replay:set -- <id da run, um uuid>')
  process.exit(1)
}
const from = join('runs', `${id}.jsonl`)
if (!existsSync(from)) {
  console.error(`nao achei ${from}. Rode uma tarefa no modo live antes`)
  process.exit(1)
}
mkdirSync(join('data', 'replay'), { recursive: true })
copyFileSync(from, join('data', 'replay', 'default.jsonl'))
console.log(`replay atualizado com a run ${id}. Revise o arquivo antes de commitar: ele pode conter saidas de comandos`)
