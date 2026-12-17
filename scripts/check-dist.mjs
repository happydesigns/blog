import { readFile, readdir } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const manifest = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'))
const runtime = await readdir(join(root, 'src/runtime'), { recursive: true })
const files = [
  ...Object.values(manifest.exports).flatMap(entry => [entry.import, entry.types]),
  'dist/module.json',
  ...runtime.filter(file => /\.(?:ts|vue)$/.test(file))
    .map(file => join('dist/runtime', file.replace(/\.ts$/, '.js'))),
]

for (const file of files) {
  const contents = await readFile(join(root, file), 'utf8').catch((error) => {
    if (error.code === 'ENOENT')
      return ''
    throw error
  })
  if (!contents.trim() || /\b(?:createJiti|jiti\.import)\b/.test(contents))
    throw new Error(`Cannot pack missing, empty or stubbed output "${file}". Run pnpm build first.`)
  if (file === 'dist/module.json') {
    const metadata = JSON.parse(contents)
    if (metadata.name !== manifest.name || metadata.version !== manifest.version)
      throw new Error(`Cannot pack stale module metadata. Rebuild ${manifest.name}@${manifest.version} first.`)
  }
}
