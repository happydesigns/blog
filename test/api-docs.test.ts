import { execFileSync } from 'node:child_process'
import process from 'node:process'
import { it } from 'vitest'

it('keeps the Docus API reference in sync with public types and component props', () => {
  execFileSync(process.execPath, ['scripts/generate-api.mjs'], { stdio: 'inherit' })
})
