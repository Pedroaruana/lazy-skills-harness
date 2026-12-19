import { mkdir, mkdtemp, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Hono } from 'hono'
import { describe, expect, it } from 'vitest'
import { mountStatic } from '../src/server/static.ts'

describe('mountStatic', () => {
  it('serve os arquivos do front e deixa as rotas da API na frente', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'web-'))
    await mkdir(join(dir, 'assets'))
    await writeFile(join(dir, 'index.html'), '<div id="root"></div>')
    await writeFile(join(dir, 'assets', 'a.js'), 'console.log(1)')

    const app = new Hono()
    app.get('/health', (c) => c.json({ ok: true }))
    expect(mountStatic(app, dir)).toBe(true)

    expect(await (await app.request('/')).text()).toContain('id="root"')
    expect(await (await app.request('/assets/a.js')).text()).toBe('console.log(1)')
    expect(await (await app.request('/health')).json()).toEqual({ ok: true })
    expect((await app.request('/nao-existe.png')).status).toBe(404)
  })

  it('nao monta nada quando a pasta do front nao existe', () => {
    expect(mountStatic(new Hono(), join(tmpdir(), 'nao-existe-xyz'))).toBe(false)
  })
})
