import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

// tokenizer do Qwen2.5-7B-Instruct (licenca Apache-2.0) numa revisao fixa, com o hash de cada arquivo.
// Mudar a revisao muda a medicao
const MODEL = 'Qwen/Qwen2.5-7B-Instruct'
const REVISION = 'a09a35458c702b33eeacc393d103063234e8bc28'
const FILES: Record<string, string> = {
  'tokenizer.json': 'c0382117ea329cdf097041132f6d735924b697924d6f6fc3945713e96ce87539',
  'tokenizer_config.json': '5b5d4f65d0acd3b2d56a35b56d374a36cbc1c8fa5cf3b3febbbfabf22f359583',
}
const DIR = join('vendor', 'tokenizer', 'qwen2.5-7b-instruct')

const sha256 = (data: Uint8Array) => createHash('sha256').update(data).digest('hex')

mkdirSync(DIR, { recursive: true })
for (const [name, expected] of Object.entries(FILES)) {
  const path = join(DIR, name)
  if (existsSync(path) && sha256(readFileSync(path)) === expected) {
    console.log(`${name} ok`)
    continue
  }
  const res = await fetch(`https://huggingface.co/${MODEL}/resolve/${REVISION}/${name}`)
  if (!res.ok) throw new Error(`download falhou: ${name} (${res.status})`)
  const data = new Uint8Array(await res.arrayBuffer())
  if (sha256(data) !== expected) throw new Error(`hash diferente em ${name}: o arquivo baixado nao e o esperado`)
  writeFileSync(path, data)
  console.log(`${name} baixado (${data.length} bytes)`)
}
console.log(`tokenizer em ${DIR} (${MODEL}, revisao ${REVISION.slice(0, 7)})`)
