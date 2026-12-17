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

  it('renders requested pages and clamps pages beyond the result set', async () => {
    const firstPage = await $fetch<string>('/blog')
    expect(firstPage).toContain('href="/blog?page=2"')

    const secondPage = await $fetch<string>('/blog?page=2')
    expect(secondPage).toContain('Second Blog Post')
    expect(secondPage).not.toContain('Hello Blog')

    const lastPage = await $fetch<string>('/blog?page=99')
    expect(lastPage).toContain('Third Blog Post')
    expect(lastPage).not.toContain('<p>No posts found.</p>')
  })

  it('generates RSS and Atom feeds from the same visibility policy', async () => {
    const rss = await $fetch<string>('/blog/rss.xml', { responseType: 'text' })
    expect(rss).toContain('<title>Hello Blog</title>')
    expect(rss).not.toContain('Hidden Draft')

    const atom = await $fetch<string>('/blog/atom.xml', { responseType: 'text' })
    expect(atom).toContain('<title>Hello Blog</title>')
    expect(atom).not.toContain('Hidden Draft')
  })
})
