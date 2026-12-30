import assert from 'node:assert/strict'
import { spawn, spawnSync } from 'node:child_process'
import { once } from 'node:events'
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises'
import { createServer } from 'node:net'
import { tmpdir } from 'node:os'
import { basename, dirname, join, relative } from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const minimum = process.argv.includes('--minimum')
const nuxtVersion = minimum ? '4.5.2' : '4.7.1'
const { dependencies: playground } = JSON.parse(await readFile(join(root, 'playground/package.json'), 'utf8'))
const temporary = await mkdtemp(join(tmpdir(), 'happydesigns-blog-consumer-'))
const fixture = join(temporary, 'app')
const packageDir = join(temporary, 'package')
const env = { ...process.env, CI: '1', NODE_PATH: '', NO_COLOR: '1' }
const windows = process.platform === 'win32'

function run(command, args, cwd, overrides = {}) {
  console.log(`[${basename(cwd)}] ${command} ${args.join(' ')}`)
  const useCmd = windows && command === 'pnpm'
  const executable = useCmd ? (process.env.ComSpec ?? 'cmd.exe') : command
  const commandArgs = useCmd
    ? ['/d', '/s', '/c', ['pnpm.cmd', ...args.map(arg => `"${arg.replaceAll('"', '""')}"`)].join(' ')]
    : args
  const result = spawnSync(executable, commandArgs, {
    cwd, env: { ...env, ...overrides }, stdio: 'inherit', timeout: 300_000,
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

async function startServer(baseURL = '/') {
  const socket = createServer()
  const port = await new Promise((resolve, reject) => {
    socket.once('error', reject)
    socket.listen(0, '127.0.0.1', () => {
      const { port } = socket.address()
      socket.close(error => error ? reject(error) : resolve(port))
    })
  })
  const server = spawn(process.execPath, ['--import', './clock.mjs', '.output/server/index.mjs'], {
    cwd: fixture,
    env: { ...env, NITRO_HOST: '127.0.0.1', NITRO_PORT: String(port), NUXT_APP_BASE_URL: baseURL },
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

async function article(file, title, date, content, publication = ['status: published', 'published: true']) {
  await write(`content/${file}.md`, [
    '---', `title: ${title}`, `date: ${date}`, ...publication, '---',
    '', content, '',
  ].join('\n'))
}

async function configure(allowNotes) {
  await write('blog.config.ts', `import type { ModuleOptions } from '@happydesigns/blog'
import { defineBlogConfig } from '@happydesigns/blog/core'

export default defineBlogConfig({
  sections: {
    blog: {
      collection: 'article', title: 'Packed Blog', includeNullPublished: true, locale: 'de',
      features: { list: { search: true }, taxonomy: { categories: { Paper: {} } }, syndication: { author: 'Paper & Ink' } },
    },
    history: { collection: 'history', includeNullPublished: ${!allowNotes}, features: { syndication: { author: 'Archive' } } },
    notes: { collection: 'note', includeNullPublished: ${allowNotes}, features: { syndication: { siteUrl: 'https://example.org', author: 'Notes' } } },
    strict: { collection: 'strict', features: { authors: { collection: 'person' } } },
    journal: {
      collection: 'report',
      routes: false,
      locale: 'de',
      features: { syndication: { rss: '/journal/rss.xml', atom: false, siteUrl: 'https://example.org/' } },
    },
    updates: {
      collection: 'update',
      includeNullPublished: true,
      title: 'Packed Updates',
      labels: { search: 'Find updates' },
      itemsPerPage: 1,
      sort: { field: 'updatedAt' },
      routes: { index: false },
      features: {
        list: { previewImages: false },
        syndication: { atom: false },
      },
    },
  },
}) satisfies ModuleOptions
`)
}

async function checkSection(read, section, articles) {
  const paths = articles.filter(([, , status]) => status === 200).map(([slug]) => `/${section}/${slug}`)
  for (const suffix of ['', '/rss.xml', '/atom.xml']) {
    const route = `/${section}${suffix}`
    const response = await read(route)
    assert.equal(response.status, 200, route)
    const output = await response.text()
    for (const [slug, , status] of articles)
      assert.equal(output.includes(`/${section}/${slug}`), status === 200, `${route} visibility for ${slug}`)
    if (section === 'strict' && suffix === '')
      assert(output.includes('href="/strict/atom.xml"'))
    if (section === 'strict' && suffix === '/atom.xml') {
      assert(!output.split('<entry>')[0].includes('<author>'))
      assert(output.split('<entry>')[1].includes('<author><name>Lee &amp; Co</name></author>'))
    }
    if (suffix === '/rss.xml' && section === 'notes') {
      const ids = Array.from(output.matchAll(/<guid isPermaLink="true">([^<]+)<\/guid>/g), match => match[1])
      assert.deepEqual(ids, paths.map(path => `https://example.org${path}`))
      assert.match(output, /<pubDate>Sat, 15 Aug 2026 12:00:00 GMT<\/pubDate>/)
    }
    if (suffix === '/atom.xml' && section === 'notes') {
      const entry = output.split('<entry>').find(value => value.includes('<id>https://example.org/notes/omitted</id>'))
      assert(entry?.includes('<updated>2026-06-15T12:30:45.123Z</updated>'))
    }
  }
  for (const [slug, , status] of articles) {
    const route = `/${section}/${slug}`
    const response = await read(route)
    assert.equal(response.status, status, route)
    if (status === 404)
      assert(!(await response.text()).includes(`Body for ${slug}.`), route)
    if (route === '/notes/omitted') {
      const html = await response.text()
      assert(html.includes('property="og:url" content="https://example.org/notes/omitted"'))
      assert(html.includes('property="article:modified_time" content="2026-06-15T12:30:45.123Z"'))
    }
  }
  console.log(`PASS ${section} list, RSS, Atom and direct URLs: ${paths.join(', ')}`)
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
      '@iconify-json/lucide': '1.2.165',
      '@happydesigns/blog': `file:${tarball}`,
      '@nuxt/content': minimum ? '3.15.2' : '3.17.1',
      '@nuxt/ui': minimum ? '4.10.0' : '4.13.3',
      'better-sqlite3': '12.11.1',
      ...(minimum ? {} : { nitro: playground.nitro }),
      'nuxt': nuxtVersion,
      'tailwindcss': minimum ? '4.3.3' : '4.3.5',
      'vue': minimum ? '3.5.41' : '3.5.47',
      'vue-router': minimum ? '5.2.0' : '5.7.1',
      'zod': minimum ? '4.4.3' : '4.6.7',
    },
  }, null, 2)}\n`)
  // Only the historical fixture needs its transitive versions pinned.
  const minimumOverrides = `overrides:
  '@nuxt/icon': 2.5.0
  '@nuxt/kit': 4.5.2
  '@nuxtjs/color-mode': 4.0.1
  '@nuxtjs/mdc': 0.22.2
  nitropack: 2.13.4
  vite: 8.2.1
`
  await write('pnpm-workspace.yaml', `allowBuilds:
  better-sqlite3: true
  esbuild: true
  sharp: false
  unrs-resolver: true
  vue-demi: true
${minimum ? minimumOverrides : ''}`)
  await configure(false)
  await write('nuxt.config.ts', `import blog from './blog.config'

export default defineNuxtConfig({
  modules: ['@nuxt/content', '@nuxt/ui', ['@happydesigns/blog', blog]],
  compatibilityDate: '2026-08-15',
  css: ['~/assets/main.css'],
  ui: { fonts: false },
  icon: { serverBundle: 'local', fallbackToApi: false },
})
`)
  await write('content.config.ts', `import { defineBlogCollections } from '@happydesigns/blog/content'
import { defineCollection, defineContentConfig } from '@nuxt/content'
import { z } from 'zod'
import blog from './blog.config'

export default defineContentConfig({
  collections: {
    ...defineBlogCollections(blog, {
      blog: { source: 'blog/**/*.md', schema: { published: z.boolean().nullish() } },
      notes: { source: 'notes/**/*.md' },
      history: { source: 'history/**/*.md', schema: { published: z.boolean().default(true) } },
      strict: { source: 'strict/**/*.md', schema: { published: z.boolean().nullish() } },
      journal: { source: 'journal/article/**/*.md' },
      updates: { source: 'updates/**/*.md', schema: { published: z.boolean().optional() } },
    }),
    person: defineCollection({
      type: 'data', source: 'people/*.yaml',
      schema: z.object({
        username: z.string(), name: z.string(), description: z.string().optional(),
        to: z.string().optional(), avatar: z.object({ src: z.string() }).optional(),
      }),
    }),
  },
})
`)
  await write('content/people/lee.yaml', 'username: lee\nname: "Lee & Co"\n')
  await write('app/assets/main.css', '@import "tailwindcss";\n@import "@nuxt/ui";\n')
  await write('app/pages/updates/index.vue', `<template>
  <main data-consumer-layout="compact">
    <h1>Compact updates</h1>
    <HBlogList section="updates" orientation="vertical" show-search>
      <template #date="{ post }">
        <span :data-publication="String(post.published)" />
      </template>
    </HBlogList>
  </main>
</template>
`)
  await write('exports.mjs', `import assert from 'node:assert/strict'
import { realpathSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import blog from '@happydesigns/blog'
import { createBlogSearch, defineBlogConfig } from '@happydesigns/blog/core'
import { defineBlogCollections } from '@happydesigns/blog/content'

assert.equal(typeof blog, 'function')
assert(createBlogSearch('strasse', 'de')({ title: 'Neue Straße' }))
assert.equal(defineBlogConfig({ sections: { example: { collection: 'notes' } } }).sections.example.collection, 'notes')
assert.equal(typeof defineBlogCollections, 'function')
for (const name of ['@happydesigns/blog', '@happydesigns/blog/core', '@happydesigns/blog/content']) {
  const resolved = realpathSync(fileURLToPath(import.meta.resolve(name)))
  assert(resolved.startsWith(realpathSync('node_modules')), resolved)
}
console.log('PASS package root and both public subpaths resolved from installed tarball')
`)
  await write('clock.mjs', `import { mock } from 'node:test'
mock.timers.enable({ apis: ['Date'], now: Date.parse('2026-08-15T12:00:00Z') })
`)
  const notes = [
    ['null-flag', ['published: null'], 404],
    ['null-draft', ['published: null', 'status: draft'], 404],
    ['null-later', ['published: null', 'publishedAt: "2026-08-15T12:00:00.001Z"'], 404],
    ['bad-day', ['published: true', 'publishedAt: "2025-02-29"'], 404],
    ['no-zone', ['published: true', 'publishedAt: "2025-01-01T09:00:00"'], 404],
    ['too-precise', ['published: true', 'publishedAt: "2026-08-15T12:00:00.0001Z"'], 404],
    ['flag-text', ['published: "false"'], 404],
    ['status-text-lower', ['status: "null"'], 404],
    ['status-text-upper', ['status: "NULL"'], 404],
    ['release-text-lower', ['publishedAt: "null"'], 404],
    ['release-text-upper', ['publishedAt: "NULL"'], 404],
    ['omitted', ['updatedAt: "2026-06-15T14:30:45.123+02:00"'], 200],
    ['released', ['published: true', 'status: scheduled', 'publishedAt: "2026-08-15T14:00:00+02:00"'], 200],
    ['unset', ['publishedAt: null', 'status: null'], 200],
    ['hidden', ['published: false', 'status: published'], 404],
    ['draft', ['published: true', 'status: draft'], 404],
    ['later', ['published: true', 'status: scheduled', 'publishedAt: "2026-08-15T12:00:00.001Z"'], 404],
    ['future', ['published: true', 'status: published', 'publishedAt: "2026-08-15T12:01:00Z"'], 404],
  ]
  const history = notes.map(([slug, flags, status]) => [slug, flags, slug === 'null-flag' ? 200 : status])
  const strict = [
    ['explicit', ['published: true', 'authors: [lee]'], 200],
    ['missing', [], 404],
    ['legacy-null', ['published: null'], 404],
    ['disabled', ['published: false'], 404],
  ]
  for (const [section, articles] of Object.entries({ notes, history, strict })) {
    for (const [slug, flags] of articles)
      await article(`${section}/${slug}`, `Fixture ${slug}`, '2026-01-01', `Body for ${slug}.`, flags)
  }
  await article('blog/first', 'First packed blog article', '2026-01-01', 'Body unique to the first section.', [
    'published: true', 'category: Paper', 'description: Grüße aus der Redaktion',
  ])
  await article('journal/article/first', 'Report & recap', '2026-01-01', 'Report.', ['published: true', 'category: Club'])
  const publicPaths = ['a-legacy', 'z-omitted', 'first']
  const hiddenPaths = ['disabled', 'future', 'undated-schedule']
  await article('blog/01.z-omitted', 'Omitted flag', '2026-02-01', 'Omitted body.', [])
  await article('blog/02.a-legacy', 'Legacy flag', '2026-02-01', 'Legacy body.', ['published: null', 'status: scheduled', 'publishedAt: 2000-01-01'])
  await article('blog/disabled', 'Disabled flag', '2026-03-01', 'Disabled body.', ['published: false'])
  await article('blog/future', 'Future publication', '2026-03-01', 'Future body.', ['status: published', 'publishedAt: 2099-01-01'])
  await article('blog/undated-schedule', 'Undated schedule', '2026-03-01', 'Undated body.', ['status: scheduled'])
  await article('updates/older', 'Older update fixture', '2026-01-01', 'Older update body marker.', ['updatedAt: "2026-04-03T09:00:00+02:00"'])
  await article('updates/recent', 'Recent update fixture', '2026-02-01', 'Recent update body marker.', ['published: true', 'updatedAt: "2026-04-03T08:00:00Z"'])
  await article('updates/private-draft', 'Unpublished draft marker', '2026-03-01', 'Draft body marker.', ['published: true', 'status: draft'])

  run('pnpm', ['install', '--no-frozen-lockfile', '--prefer-offline'], fixture)
  const built = await readdir(join(root, 'dist'), { recursive: true })
  const installed = await readdir(join(fixture, 'node_modules/@happydesigns/blog/dist'), { recursive: true })
  assert.deepEqual(installed.sort(), built.sort(), 'Installed tarball must contain the complete dist tree')
  run(process.execPath, ['exports.mjs'], fixture)
  run(process.execPath, [
    fileURLToPath(import.meta.resolve('typescript/bin/tsc')),
    '--noEmit', '--strict', '--skipLibCheck', '--module', 'preserve', 'content.config.ts',
  ], fixture)
  console.log('PASS installed dist inventory and TypeScript imports for all three public exports')
  run('pnpm', ['exec', 'nuxt', 'build'], fixture)
  const { framework, versions } = JSON.parse(await readFile(join(fixture, '.output/nitro.json'), 'utf8'))
  assert.equal(framework.version, nuxtVersion)
  if (minimum)
    assert.match(versions.nitro, /^2\./)
  else
    assert.equal(versions.nitro, playground.nitro)
  console.log(`PASS Nuxt ${framework.version} built the consumer with Nitro ${versions.nitro}`)

  const started = await startServer()
  server = started.server
  const read = route => fetch(started.url + route, { signal: AbortSignal.timeout(15_000) })
  const checks = await Promise.allSettled([
    (async () => {
      const journal = await (await read('/blog?q=gruesse&category=Paper')).text()
      assert(journal.includes('aria-label="Beiträge durchsuchen"'))
      assert(journal.includes('href="/blog/first"'))
      assert(!journal.includes('href="/blog/a-legacy"'))
      assert(journal.includes('href="/blog/atom.xml"'))
      const updates = await (await read('/updates?q=older')).text()
      assert(updates.includes('aria-label="Find updates"'))
      assert(updates.includes('Older update fixture') && !updates.includes('Recent update fixture'))
      assert((await (await read('/updates?q=draft')).text()).includes('No posts found.'))
      console.log('PASS section and component search, category filtering, pagination and draft exclusion')
    })(),
    (async () => {
      const response = await read('/journal/rss.xml')
      assert.equal(response.status, 200)
      const xml = await response.text()
      const url = 'https://example.org/journal/article/first'
      assert(xml.includes(`<link>${url}</link>`))
      assert(xml.includes(`<guid isPermaLink="true">${url}</guid>`))
      assert(xml.includes('<title>Report &amp; recap</title>'))
      assert(xml.includes('<category>Club</category>'))
      assert(xml.includes('<language>de</language>'))
      for (const route of ['/journal', '/journal/article/first', '/journal/atom.xml'])
        assert.equal((await read(route)).status, 404, route)
      console.log('PASS RSS-only section keeps nested permalink GUIDs and leaves pages to the app')
    })(),
    ...Object.entries({ notes, history, strict }).map(([section, articles]) => checkSection(read, section, articles)),
    (async () => {
      const response = await read('/blog')
      assert.equal(response.status, 200)
      const html = await response.text()
      assert.match(html, /First packed blog article/)
      assert(html.includes('>Alle<'))
      for (const format of ['html', 'rss', 'atom']) {
        const output = format === 'html' ? html : await (await read(`/blog/${format}.xml`)).text()
        if (format === 'rss')
          assert.match(output, /<pubDate>Sat, 01 Jan 2000 00:00:00 GMT<\/pubDate>/)
        if (format === 'atom') {
          assert.match(output, /<updated>2000-01-01T00:00:00\.000Z<\/updated>/)
          assert(output.split('<entry>')[0].includes('<author><name>Paper &amp; Ink</name></author>'))
        }
        const links = publicPaths.map(path => output.indexOf(`/blog/${path}`))
        assert(links.every(index => index >= 0), `${format} missing a public post`)
        assert.deepEqual(links, links.toSorted((a, b) => a - b), format)
        for (const path of hiddenPaths)
          assert(!output.includes(`/blog/${path}`), `${format} includes ${path}`)
      }
      for (const path of publicPaths)
        assert.equal((await read(`/blog/${path}`)).status, 200, path)
      for (const path of hiddenPaths)
        assert.equal((await read(`/blog/${path}`)).status, 404, path)
      const middle = await (await read('/blog/z-omitted')).text()
      assert(middle.includes('/blog/a-legacy') && middle.includes('/blog/first'))
      console.log('PASS packed Blog list, RSS, Atom, detail and surround visibility and ordering')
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
        assert(html.includes(route === '/updates' ? 'data-publication="true"' : 'data-publication="null"'), route)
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
      assert(xml.indexOf('<title>Recent update fixture</title>') < xml.indexOf('<title>Older update fixture</title>'))
      assert.doesNotMatch(xml, /Unpublished draft marker|private-draft/)
      console.log('PASS Updates RSS and draft exclusion')
    })(),
  ])
  const failures = checks.filter(check => check.status === 'rejected')
  for (const failure of failures)
    console.error(failure.reason)
  assert.equal(failures.length, 0, 'Packed consumer route checks failed')

  const stopped = once(server, 'exit')
  server.kill()
  await stopped

  // Nitro 3 compiles the router base. Keep the runtime-only mount test on Nitro 2.
  if (!minimum)
    run('pnpm', ['exec', 'nuxt', 'build'], fixture, { NUXT_APP_BASE_URL: '/preview/' })
  const mounted = await startServer('/preview/')
  server = mounted.server
  const readMounted = async (path) => {
    const response = await fetch(`${mounted.url}/preview${path}`, { signal: AbortSignal.timeout(15_000) })
    assert.equal(response.status, 200, path)
    return response.text()
  }
  const rss = await readMounted('/blog/rss.xml')
  const atom = await readMounted('/blog/atom.xml')
  const index = await readMounted('/blog')
  const permalink = `${mounted.url}/preview/blog/first`
  assert(rss.includes(`<guid isPermaLink="true">${permalink}</guid>`))
  assert(atom.includes(`<id>${permalink}</id>`))
  for (const format of ['rss', 'atom']) {
    const href = `href="/preview/blog/${format}.xml"`
    assert(index.includes(href), href)
  }
  const detail = await readMounted('/blog/first')
  assert.match(detail, /Body unique to the first section/)
  assert.match(detail, /<meta property="og:title" content="First packed blog article"/)
  assert.match(detail, /<meta property="og:type" content="article"/)
  const journal = await readMounted('/journal/rss.xml')
  assert(journal.includes('<guid isPermaLink="true">https://example.org/journal/article/first</guid>'))
  console.log('PASS mounted feed discovery, fallback permalinks and explicit canonical site URL')
  const unmounted = once(server, 'exit')
  server.kill()
  await unmounted

  // Rebuild the same app, swapping only the two opt-ins. Keep the Content cache.
  await configure(true)
  run('pnpm', ['exec', 'nuxt', 'build'], fixture)
  const warm = await startServer()
  server = warm.server
  const readWarm = route => fetch(warm.url + route, { signal: AbortSignal.timeout(15_000) })
  await checkSection(readWarm, 'notes', history)
  await checkSection(readWarm, 'history', notes)
  console.log('PASS warm Content rebuild switches both NULL policies without changing source files')
}
finally {
  server?.kill()
  if (process.env.BLOG_CONSUMER_KEEP === '1')
    console.log(`Kept consumer fixture at ${fixture}`)
  else
    await rm(temporary, { recursive: true, force: true, maxRetries: 3 })
}
