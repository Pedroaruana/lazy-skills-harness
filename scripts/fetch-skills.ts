import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'

// commit fixo do ECC (2026-12-15). Mudar aqui muda o resultado da medicao
const REPO = 'https://github.com/affaan-m/ECC.git'
const SHA = '98f77d1ca4f7c0a4bbfa6272f980d4cedf9804c5'
const DIR = join('vendor', 'ecc')

const git = (...args: string[]) => execFileSync('git', ['-C', DIR, ...args], { stdio: 'inherit' })

if (!existsSync(join(DIR, '.git'))) {
  mkdirSync(DIR, { recursive: true })
  git('init', '-q')
  git('remote', 'add', 'origin', REPO)
}
// manifests/ traz o agrupamento oficial das skills em modulos
git('sparse-checkout', 'set', 'skills', 'manifests')
git('fetch', '--depth', '1', '--filter=blob:none', 'origin', SHA)
git('checkout', '-q', '--force', 'FETCH_HEAD')
console.log(`ECC em ${SHA}, skills em ${join(DIR, 'skills')}`)
