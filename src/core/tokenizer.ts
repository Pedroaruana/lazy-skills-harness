import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { Tokenizer } from '@huggingface/tokenizers'
import type { TokenCounter } from './tokens.ts'

// o tokenizer que gera a contagem "exata". Baixado por npm run tokenizer:fetch
export const TOKENIZER_NAME = 'Qwen/Qwen2.5-7B-Instruct'

const readJson = async (path: string) => JSON.parse(await readFile(path, 'utf8')) as object

// conta so os tokens do texto, sem o template de chat nem tokens especiais: e o custo do texto no contexto
export const loadTokenizerCounter = async (dir: string): Promise<TokenCounter> => {
  const tokenizer = new Tokenizer(
    await readJson(join(dir, 'tokenizer.json')),
    await readJson(join(dir, 'tokenizer_config.json')),
  )
  return (text) => tokenizer.encode(text, { add_special_tokens: false }).ids.length
}
