import { spawnSync } from 'node:child_process'
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import process from 'node:process'
import { expect, it } from 'vitest'

it('refuses to pack missing, empty or stubbed build output', () => {
  const root = mkdtempSync(join(tmpdir(), 'blog-prepack-'))
  try {
    const script = join(root, 'scripts/check-dist.mjs')
    for (const path of ['scripts', 'src/runtime', 'dist/runtime'])
      mkdirSync(join(root, path), { recursive: true })
    copyFileSync(new URL('../scripts/check-dist.mjs', import.meta.url), script)
    writeFileSync(join(root, 'package.json'), JSON.stringify({
      exports: { '.': { import: './dist/module.mjs', types: './dist/types.d.mts' } },
    }))
    writeFileSync(join(root, 'src/runtime/feed.ts'), 'export {}')
    const check = () => spawnSync(process.execPath, [script], { encoding: 'utf8' })
    expect(check().stderr).toContain('module.mjs')
    writeFileSync(join(root, 'dist/module.mjs'), 'import { createJiti } from "jiti"')
    expect(check().stderr).toContain('module.mjs')
    writeFileSync(join(root, 'dist/module.mjs'), 'export {}')
    writeFileSync(join(root, 'dist/types.d.mts'), '')
    expect(check().stderr).toContain('types.d.mts')
    writeFileSync(join(root, 'dist/types.d.mts'), 'export {}')
    writeFileSync(join(root, 'dist/module.json'), '{}')
    expect(check().stderr).toContain('feed.js')
    writeFileSync(join(root, 'dist/runtime/feed.js'), 'export {}')
    expect(check().status).toBe(0)
  }
  finally {
    rmSync(root, { recursive: true, force: true })
  }
})
