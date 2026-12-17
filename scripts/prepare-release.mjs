import { execFileSync } from 'node:child_process'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { generateMarkDown, getGitDiff, loadChangelogConfig, parseChangelogMarkdown, parseCommits } from 'changelogen'

const root = fileURLToPath(new URL('..', import.meta.url))
const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim()
const { name, version } = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'))
const { releases } = parseChangelogMarkdown(await readFile(join(root, 'CHANGELOG.md'), 'utf8'))
if (releases[0]?.version !== version || !releases[0].body)
  throw new Error(`Add release notes for ${name}@${version} at the top of CHANGELOG.md.`)
if (git('rev-parse', '--is-shallow-repository') !== 'false' || git('status', '--porcelain'))
  throw new Error('Prepare a release from a clean checkout with full history and tags.')
if (git('tag', '--list', `v${version}`))
  throw new Error(`Tag v${version} already exists. Review the intended package version.`)

// On the first release --always returns a commit hash. Include all history then.
const previous = git('describe', '--tags', '--abbrev=0', '--match', 'v[0-9]*', '--always')
const config = await loadChangelogConfig(root, {
  from: previous, to: 'HEAD', newVersion: version, output: false, noAuthors: true,
})
if (!previous.startsWith('v'))
  config.from = ''
const from = config.from ? git('rev-parse', '--verify', `refs/tags/${config.from}^{commit}`) : undefined
const changes = await getGitDiff(from, 'HEAD', root)
// Changelogen 0.6.2 looks up authors remotely even when noAuthors hides them.
const commits = parseCommits(changes, config).map(commit => ({ ...commit, author: undefined, authors: [] }))
const generated = await generateMarkDown(commits, config)
const heading = `## v${version}`
if (generated.split('\n')[0] !== heading)
  throw new Error(`Expected changelogen to generate ${heading}.`)
const notes = `${heading}\n\n${releases[0].body}${generated.slice(heading.length)}`
const output = join(root, 'reports/release')
await mkdir(output, { recursive: true })
await writeFile(join(output, 'CHANGELOG.md'), `${notes}\n`)
console.log(`Prepared local notes for ${name}@${version} at ${git('rev-parse', 'HEAD')}.`)
