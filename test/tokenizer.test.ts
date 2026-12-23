import { existsSync } from 'node:fs'
import { mkdtemp, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { loadCounter } from '../src/core/config.ts'
import { loadTokenizerCounter, TOKENIZER_NAME } from '../src/core/tokenizer.ts'

// tokenizer minimo (uma palavra por token) para testar sem baixar o do Qwen
const tinyTokenizer = {
  version: '1.0',
  truncation: null,
  padding: null,
  added_tokens: [],
  normalizer: null,
  pre_tokenizer: { type: 'Whitespace' },
  post_processor: null,
  decoder: null,
  model: { type: 'WordLevel', vocab: { '[UNK]': 0, hello: 1, world: 2 }, unk_token: '[UNK]' },
}

const makeTokenizerDir = async () => {
  const dir = await mkdtemp(join(tmpdir(), 'tok-'))
  await writeFile(join(dir, 'tokenizer.json'), JSON.stringify(tinyTokenizer))
  await writeFile(join(dir, 'tokenizer_config.json'), '{}')
  return dir
}

describe('loadTokenizerCounter', () => {
  it('conta os tokens do texto', async () => {
    const count = await loadTokenizerCounter(await makeTokenizerDir())
    expect(await count('hello world')).toBe(2)
    expect(await count('hello world hello')).toBe(3)
    expect(await count('')).toBe(0)
  })

  it('falha com ENOENT quando os arquivos nao existem', async () => {
    await expect(loadTokenizerCounter(join(tmpdir(), 'nao-existe-xyz'))).rejects.toMatchObject({ code: 'ENOENT' })
  })
})

describe('loadCounter', () => {
  it('usa o tokenizer quando os arquivos existem e rotula como exato', async () => {
    const dir = await makeTokenizerDir()
    const counter = await loadCounter({ TOKENIZER_DIR: dir })
    expect(counter).toMatchObject({ method: 'exact', tokenizer: TOKENIZER_NAME })
    expect(await counter.count('hello world')).toBe(2)
  })

  it('cai na aproximacao e rotula como aproximado quando nao ha tokenizer', async () => {
    const counter = await loadCounter({ TOKENIZER_DIR: join(tmpdir(), 'nao-existe-xyz') })
    expect(counter.method).toBe('approx')
    expect(counter.tokenizer).toBeUndefined()
    expect(await counter.count('x'.repeat(40))).toBe(10)
  })

  it('nao esconde arquivo corrompido: o erro sobe', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'tok-'))
    await writeFile(join(dir, 'tokenizer.json'), '{ isto nao e json')
    await writeFile(join(dir, 'tokenizer_config.json'), '{}')
    await expect(loadCounter({ TOKENIZER_DIR: dir })).rejects.toThrow()
  })
})

// roda so quando o tokenizer real foi baixado (npm run tokenizer:fetch). Valores conferidos contra o
// pacote tokenizers do Python, a implementacao de referencia da Hugging Face
const realDir = 'vendor/tokenizer/qwen2.5-7b-instruct'
describe.skipIf(!existsSync(join(realDir, 'tokenizer.json')))('tokenizer real do Qwen2.5', () => {
  it('gera os ids conhecidos de "Hello World"', async () => {
    const count = await loadTokenizerCounter(realDir)
    expect(await count('Hello World')).toBe(2)
  })

  it('conta texto com acento e codigo', async () => {
    const count = await loadTokenizerCounter(realDir)
    expect(await count('const x = 1')).toBeGreaterThan(0)
    expect(await count('açúcar')).toBeGreaterThan(0)
  })
})
