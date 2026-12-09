import assert from 'node:assert/strict'
import { spawn, spawnSync } from 'node:child_process'
import { mkdir, mkdtemp, readdir, rm, writeFile } from 'node:fs/promises'
import { createServer } from 'node:net'
import { tmpdir } from 'node:os'
import { basename, dirname, join, relative } from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const temporary = await mkdtemp(join(tmpdir(), 'happydesigns-blog-consumer-'))
const fixture = join(temporary, 'app')
const packageDir = join(temporary, 'package')
const env = { ...process.env, CI: '1', NODE_PATH: '', NO_COLOR: '1' }
const windows = process.platform === 'win32'

function run(command, args, cwd) {
  console.log(`[${basename(cwd)}] ${command} ${args.join(' ')}`)
  const useCmd = windows && command === 'pnpm'
  const executable = useCmd ? (process.env.ComSpec ?? 'cmd.exe') : command
  const commandArgs = useCmd
    ? ['/d', '/s', '/c', ['pnpm.cmd', ...args.map(arg => `"${arg.replaceAll('"', '""')}"`)].join(' ')]
    : args
  const result = spawnSync(executable, commandArgs, {
    cwd, env, stdio: 'inherit', timeout: 300_000,
  })
  if (result.error)
    throw result.error
  assert.equal(result.status, 0, `${command} ${args[0]} failed`)
}

async function write(file, contents) {
  const destination = join(fixture, file)
  await mkdir(dirname(destination), { recursive: true })
  await writeFile(destination, contents)
}

async function startServer() {
  const socket = createServer()
  const port = await new Promise((resolve, reject) => {
    socket.once('error', reject)
    socket.listen(0, '127.0.0.1', () => {
      const { port } = socket.address()
      socket.close(error => error ? reject(error) : resolve(port))
    })
  })
  const server = spawn(process.execPath, ['.output/server/index.mjs'], {
    cwd: fixture,
    env: { ...env, NITRO_HOST: '127.0.0.1', NITRO_PORT: String(port) },
    stdio: ['ignore', 'pipe', 'inherit'],
  })
  try {
    const url = await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('Built server did not announce a listening port')), 20_000)
      let stdout = ''
      server.stdout.on('data', (chunk) => {
        process.stdout.write(chunk)
        stdout += chunk
        const match = stdout.match(/http:\/\/127\.0\.0\.1:\d+/)
        if (match) {
          clearTimeout(timer)
          resolve(match[0])
        }
      })
      server.once('error', (error) => {
        clearTimeout(timer)
        reject(error)
      })
      server.once('exit', (code) => {
        clearTimeout(timer)
        reject(new Error(`Built server stopped with exit code ${code}`))
      })
    })
    return { server, url }
  }
  catch (error) {
    server.kill()
    throw error
  }
}

async function article(file, title, date, content, status = 'published') {
  await write(`content/${file}.md`, [
    '---', `title: ${title}`, `date: ${date}`, `status: ${status}`, 'published: true', '---',
    '', content, '',
  ].join('\n'))
}

let server
try {
  await mkdir(packageDir, { recursive: true })
  run('pnpm', ['pack', '--pack-destination', packageDir], root)
  const archives = (await readdir(packageDir)).filter(file => file.endsWith('.tgz'))
  assert.equal(archives.length, 1)
  const tarball = relative(fixture, join(packageDir, archives[0])).replaceAll('\\', '/')

  await write('package.json', `${JSON.stringify({
    name: 'packed-blog-consumer',
    private: true,
    type: 'module',
    packageManager: 'pnpm@11.20.0',
    dependencies: {
      '@happydesigns/blog': `file:${tarball}`,
      '@nuxt/content': '3.15.2',
      '@nuxt/ui': '4.10.0',
      'better-sqlite3': '12.11.1',
      'nuxt': '4.5.2',
      'tailwindcss': '4.3.3',
      'vue': '3.5.41',
      'vue-router': '5.2.0',
      'zod': '4.4.3',
    },
  }, null, 2)}\n`)
  await write('pnpm-workspace.yaml', `allowBuilds:
  better-sqlite3: true
  esbuild: true
  sharp: false
  unrs-resolver: true
  vue-demi: true
overrides:
  '@nuxt/icon': 2.5.0
  '@nuxt/kit': 4.5.2
  '@nuxtjs/color-mode': 4.0.1
  '@nuxtjs/mdc': 0.22.2
  nitropack: 2.13.4
  vite: 8.2.1
`)
  await write('blog.config.ts', `import { defineBlogConfig } from '@happydesigns/blog/core'

export default defineBlogConfig({
  sections: {
    blog: { collection: 'article', title: 'Packed Blog' },
    updates: {
      collection: 'update',
      title: 'Packed Updates',
      itemsPerPage: 1,
      routes: { index: false },
      features: {
        list: { previewImages: false },
        syndication: { atom: false },
      },
    },
  },
})
`)
  await write('nuxt.config.ts', `import blog from './blog.config'

export default defineNuxtConfig({
  modules: ['@nuxt/content', '@nuxt/ui', ['@happydesigns/blog', blog]],
  compatibilityDate: '2026-08-15',
  css: ['~/assets/main.css'],
  ui: { fonts: false },
})
`)
  await write('content.config.ts', `import { defineBlogCollections } from '@happydesigns/blog/content'
import { defineContentConfig } from '@nuxt/content'
import blog from './blog.config'

export default defineContentConfig({
  collections: defineBlogCollections(blog, {
    blog: { source: 'blog/**/*.md' },
    updates: { source: 'updates/**/*.md' },
  }),
})
`)
  await write('app/assets/main.css', '@import "tailwindcss";\n@import "@nuxt/ui";\n')
  await write('app/pages/updates/index.vue', `<template>
  <main data-consumer-layout="compact">
    <h1>Compact updates</h1>
    <HBlogList section="updates" orientation="vertical" />
  </main>
</template>
`)
  await write('exports.mjs', `import assert from 'node:assert/strict'
import { realpathSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import blog from '@happydesigns/blog'
import { defineBlogConfig } from '@happydesigns/blog/core'
import { defineBlogCollections } from '@happydesigns/blog/content'

assert.equal(typeof blog, 'function')
assert.equal(defineBlogConfig({ sections: { example: { collection: 'notes' } } }).sections.example.collection, 'notes')
assert.equal(typeof defineBlogCollections, 'function')
for (const name of ['@happydesigns/blog', '@happydesigns/blog/core', '@happydesigns/blog/content']) {
  const resolved = realpathSync(fileURLToPath(import.meta.resolve(name)))
  assert(resolved.startsWith(realpathSync('node_modules')), resolved)
}
console.log('PASS package root and both public subpaths resolved from installed tarball')
`)
  await article('blog/first', 'First packed blog article', '2026-01-01', 'Body unique to the first section.')
  await article('updates/older', 'Older update fixture', '2026-01-01', 'Older update body marker.')
  await article('updates/recent', 'Recent update fixture', '2026-02-01', 'Recent update body marker.')
  await article('updates/private-draft', 'Unpublished draft marker', '2026-03-01', 'Draft body marker.', 'draft')

  run('pnpm', ['install', '--no-frozen-lockfile', '--prefer-offline'], fixture)
  run(process.execPath, ['exports.mjs'], fixture)
  run('pnpm', ['exec', 'nuxt', 'build'], fixture)

  const started = await startServer()
  server = started.server
  const read = route => fetch(started.url + route, { signal: AbortSignal.timeout(15_000) })
  const checks = await Promise.allSettled([
    (async () => {
      const response = await read('/blog')
      assert.equal(response.status, 200)
      assert.match(await response.text(), /First packed blog article/)
      console.log('PASS module-owned Blog index')
    })(),
    (async () => {
      for (const [route, expected, absent] of [
        ['/updates', 'Recent update fixture', 'Older update fixture'],
        ['/updates?page=2', 'Older update fixture', 'Recent update fixture'],
      ]) {
        const response = await read(route)
        assert.equal(response.status, 200, route)
        const html = await response.text()
        assert.match(html, /data-consumer-layout="compact"/)
        assert(html.includes(expected), `${route} should show ${expected}`)
        assert(!html.includes(absent), `${route} should exclude ${absent}`)
        assert(!html.includes('Unpublished draft marker'), `${route} should exclude the draft`)
      }
      console.log('PASS custom Updates layout, page 2 and draft exclusion from lists')
    })(),
    (async () => {
      const response = await read('/updates/older')
      assert.equal(response.status, 200)
      assert.match(await response.text(), /Older update body marker/)
      const draft = await read('/updates/private-draft')
      assert.equal(draft.status, 404)
      assert.doesNotMatch(await draft.text(), /Draft body marker/)
      console.log('PASS module-owned Updates detail and direct draft 404')
    })(),
    (async () => {
      const response = await read('/updates/rss.xml')
      assert.equal(response.status, 200)
      assert.match(response.headers.get('content-type') ?? '', /^application\/rss\+xml\b/)
      const xml = await response.text()
      assert.match(xml, /<rss version="2.0">/)
      assert.match(xml, /<title>Packed Updates<\/title>/)
      assert.match(xml, /<title>Recent update fixture<\/title>/)
      assert.match(xml, /<title>Older update fixture<\/title>/)
      assert.doesNotMatch(xml, /Unpublished draft marker|private-draft/)
      console.log('PASS Updates RSS and draft exclusion')
    })(),
  ])
  const failures = checks.filter(check => check.status === 'rejected')
  for (const failure of failures)
    console.error(failure.reason)
  assert.equal(failures.length, 0, 'Packed consumer route checks failed')
}
finally {
  server?.kill()
  if (process.env.BLOG_CONSUMER_KEEP === '1')
    console.log(`Kept consumer fixture at ${fixture}`)
  else
    await rm(temporary, { recursive: true, force: true, maxRetries: 3 })
}
