import { fileURLToPath } from 'node:url'
import { $fetch, setup } from '@nuxt/test-utils/e2e'
import { describe, expect, it } from 'vitest'

describe('Nuxt module runtime', async () => {
  await setup({
    rootDir: fileURLToPath(new URL('./fixtures/basic', import.meta.url)),
  })

  it('renders independent Blog and News sections', async () => {
    const blog = await $fetch<string>('/blog')
    expect(blog).toContain('Blog')
    expect(blog).toContain('/fixture-preview.svg')
    const article = await $fetch<string>('/blog/hello')
    expect(article).toContain('Hello Blog')
    expect(article).toContain('Second Blog Post')
    expect(article).not.toContain('Hidden Draft')
    expect(article).not.toContain('Future Blog Post')
    expect(await $fetch('/news')).toContain('News')
    expect(await $fetch('/news/release')).toContain('News Release')
  })

  it('renders archives and hides unpublished documents', async () => {
    expect(await $fetch('/blog/category/General')).toContain('Hello Blog')
    await expect($fetch('/blog/draft')).rejects.toMatchObject({ statusCode: 404 })
  })

  it.each([
    { section: 'news', slugs: ['late', 'a-tie', 'b-tie', 'early', 'release'] },
    { section: 'legacy', slugs: ['release', 'early', 'a-tie', 'b-tie', 'null-flag', 'late'] },
  ])('keeps $section independent on a shared collection and orders release instants', async ({ section, slugs }) => {
    const expected = slugs.map(slug => `/news/${slug}`)
    const list = await $fetch<string>(`/${section}`)
    const links = Array.from(list.matchAll(/<a [^>]*href="(\/news\/[^"]+)"/g), match => match[1])
    expect([...new Set(links)]).toEqual(expected)
    const rss = await $fetch<string>(`/${section}/rss.xml`, { responseType: 'text' })
    const atom = await $fetch<string>(`/${section}/atom.xml`, { responseType: 'text' })
    const identifiers = expected.map(path => `https://example.org${path}`)
    expect(Array.from(rss.matchAll(/<guid isPermaLink="true">([^<]+)/g), match => match[1])).toEqual(identifiers)
    expect(Array.from(atom.matchAll(/<entry>\s*<title>[^<]+<\/title>\s*<id>([^<]+)/g), match => match[1])).toEqual(identifiers)
    const article = await $fetch<string>(`/${section}/b-tie`)
    expect(article).toContain('Original body for b-tie.')
    expect(article).toContain('Entry a-tie')
    expect(article.includes('Entry null-flag')).toBe(section === 'legacy')
    expect(article).not.toContain('Entry disabled')
    await expect($fetch(`/${section}/disabled`)).rejects.toMatchObject({ statusCode: 404 })
    if (section === 'legacy')
      expect(await $fetch('/legacy/null-flag')).toContain('Original body for null-flag.')
    else
      await expect($fetch('/news/null-flag')).rejects.toMatchObject({ statusCode: 404 })
  })

  it('reports the latest public revision even when the edited entry is not first', async () => {
    const url = 'https://example.org/news/a-tie'
    const updated = '<updated>2026-08-16T12:30:45.123Z</updated>'
    const atom = await $fetch<string>('/news/atom.xml', { responseType: 'text' })
    const [feed, first, edited, original] = atom.split('<entry>')
    expect(feed).toContain(updated)
    expect(first).toContain('<updated>2024-02-29T01:00:00.000Z</updated>')
    expect(edited).toContain(`<id>${url}</id>`)
    expect(edited).toContain(updated)
    expect(original).toContain('<updated>2024-02-29T00:00:00.000Z</updated>')
    const rss = await $fetch<string>('/news/rss.xml', { responseType: 'text' })
    const item = rss.split('<item>').find(value => value.includes(`<link>${url}</link>`))
    expect(item).toContain(`<guid isPermaLink="true">${url}</guid>`)
    expect(item).toContain('<pubDate>Thu, 29 Feb 2024 00:00:00 GMT</pubDate>')
  })

  it('shares canonical URLs and exact edit times with article metadata', async () => {
    const article = await $fetch<string>('/news/a-tie')
    expect(article).toContain('rel="canonical" href="https://example.org/news/a-tie"')
    expect(article).toContain('property="og:url" content="https://example.org/news/a-tie"')
    expect(article).toContain('property="og:image" content="https://example.org/fixture-preview.svg"')
    expect(article).toContain('property="article:published_time" content="2024-02-29T00:00:00.000Z"')
    expect(article).toContain('property="article:modified_time" content="2026-08-16T12:30:45.123Z"')
    const original = await $fetch<string>('/news/b-tie')
    expect(original).not.toContain('property="article:modified_time"')
    expect(original).toContain('property="og:image" content="https://static.example.org/chart.png"')
    const local = await $fetch<string>('/blog/hello')
    expect(local).not.toContain('property="og:url"')
    expect(local).toContain('property="og:image" content="/fixture-preview.svg"')
  })

  it('renders requested pages and clamps pages beyond the result set', async () => {
    const firstPage = await $fetch<string>('/blog')
    expect(firstPage).toContain('href="/blog?page=2"')

    const secondPage = await $fetch<string>('/blog?page=2')
    expect(secondPage).toContain('Second Blog Post')
    expect(secondPage).not.toContain('Hello Blog')

    const lastPage = await $fetch<string>('/blog?page=99')
    expect(lastPage).toContain('Third Blog Post')
    expect(lastPage).not.toContain('<p>Keine Beiträge gefunden.</p>')
  })

  it('searches public metadata before pagination and keeps archive constraints', async () => {
    const result = await $fetch<string>('/blog?q=page%20fixture&page=2')
    expect(result).toContain('aria-label="Beiträge durchsuchen"')
    expect(result).toContain('href="/blog/third"')
    expect(result).not.toContain('href="/blog/second"')
    expect(await $fetch('/blog/category/General?q=third')).toContain('Keine Beiträge gefunden.')
    expect(await $fetch('/blog/tag/nuxt?q=second')).toContain('Keine Beiträge gefunden.')
    expect(await $fetch('/blog/author/Lee%20%26%20Co?q=hello')).toContain('href="/blog/hello"')
    expect(await $fetch('/blog/author/Lee%20%26%20Co?q=second')).toContain('Keine Beiträge gefunden.')
    for (const q of ['draft', 'future', 'body'])
      expect(await $fetch(`/blog?q=${q}`)).toContain('Keine Beiträge gefunden.')
    const disabled = await $fetch<string>('/partial?q=third')
    expect(disabled).not.toContain('type="search"')
    expect(disabled).toContain('href="/blog/hello"')
  })

  it('keeps translated filter labels independent from category keys', async () => {
    expect(await $fetch('/blog')).toContain('>Alle<')
    expect(await $fetch('/partial')).toContain('>Gesamt<')
    const filtered = await $fetch<string>('/blog?category=Alle')
    expect(filtered).toContain('Third Blog Post')
    expect(filtered).not.toContain('Hello Blog')
    expect(await $fetch('/blog?category=Missing')).toContain('Keine Beiträge gefunden.')
  })

  it('withholds incomplete Atom feeds even on a page with only credited posts', async () => {
    const page = await $fetch<string>('/partial?category=General')
    expect(page).toContain('Hello Blog')
    expect(page).toContain('href="/partial/rss.xml"')
    expect(page).not.toContain('href="/partial/atom.xml"')
    await expect($fetch('/partial/atom.xml')).rejects.toMatchObject({ statusCode: 404 })
    expect(await $fetch('/partial/rss.xml', { responseType: 'text' })).toContain('Third Blog Post')
  })

  it('generates RSS and Atom feeds from the same visibility policy', async () => {
    const rss = await $fetch<string>('/blog/rss.xml', { responseType: 'text' })
    expect(rss).toContain('<title>Hello Blog</title>')
    expect(rss).not.toContain('Hidden Draft')

    const atom = await $fetch<string>('/blog/atom.xml', { responseType: 'text' })
    expect(atom.split('<entry>')[0]).toContain('<author><name>Redaktion &amp; Team</name></author>')
    expect(atom.split('<entry>')[1]).toContain('<author><name>Lee &amp; Co</name></author>')
    expect(atom.split('<entry>')[1]).toContain('<author><name>Sam &lt;Editor&gt;</name></author>')
    expect(atom.split('<entry>')[2]).not.toContain('<author>')
    expect(rss).not.toContain('<author>')
    expect(atom).toContain('<title>Hello Blog</title>')
    expect(atom).not.toContain('Hidden Draft')
  })
})
