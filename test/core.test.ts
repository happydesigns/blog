import { describe, expect, it } from 'vitest'
import {
  createBlogSearch,
  defineBlogConfig,
  getBlogPostCategories,
  isBlogPostVisible,
  normalizeBlogConfig,
  paginateBlogItems,
} from '../src/core'

describe('archive search', () => {
  it('matches a literal phrase in title or description, never the body', () => {
    const articles = [
      { title: 'Field [Notes]' },
      { title: 'Archive', description: 'From the field [notes].' },
      { title: 'Archive', body: 'Field [notes]' },
    ]
    expect(articles.filter(createBlogSearch(' FIELD [notes] '))).toEqual(articles.slice(0, 2))
    expect(articles.filter(createBlogSearch('   '))).toEqual(articles)
    expect(createBlogSearch('café')({ title: 'Cafe\u0301' })).toBe(true)
    expect(createBlogSearch('post second')({ title: 'Second Blog Post', description: 'Second page' })).toBe(false)
  })

  it('folds German spelling variants only for German sections', () => {
    const entry = { title: 'Äpfel, Öl und süße Grüße' }
    expect(createBlogSearch('aepfel, oel und suesse gruesse', 'de-CH')(entry)).toBe(true)
    expect(createBlogSearch('Grüße', 'DE')({ description: 'Gruesse' })).toBe(true)
    expect(createBlogSearch('gruesse', 'en')(entry)).toBe(false)
  })
})

describe('publication visibility', () => {
  const now = new Date('2026-08-15T12:00:00Z')

  it('preserves legacy published documents', () => {
    expect(isBlogPostVisible({}, now)).toBe(true)
    expect(isBlogPostVisible({ published: null }, now)).toBe(false)
    expect(isBlogPostVisible({ published: null }, now, { includeNullPublished: true })).toBe(true)
    expect(isBlogPostVisible({ published: true }, now)).toBe(true)
    expect(isBlogPostVisible({ published: false }, now)).toBe(false)
  })

  it('keeps vetoes and release instants authoritative with legacy flags enabled', () => {
    const options = { includeNullPublished: true }
    expect(isBlogPostVisible({ published: false, status: 'published' }, now, options)).toBe(false)
    expect(isBlogPostVisible({ published: null, status: 'draft' }, now, options)).toBe(false)
    expect(isBlogPostVisible({ published: null, status: 'scheduled' }, now, options)).toBe(false)
    expect(isBlogPostVisible({ published: null, publishedAt: '2026-08-15T14:00:00.001+02:00' }, now, options)).toBe(false)
    expect(isBlogPostVisible({ published: null, publishedAt: '2026-08-15T14:00:00+02:00' }, now, options)).toBe(true)
    expect(isBlogPostVisible({ published: true, publishedAt: 'invalid' }, now, options)).toBe(false)
  })

  it('handles drafts and scheduled publication consistently', () => {
    expect(isBlogPostVisible({ published: true, status: 'draft' }, now)).toBe(false)
    expect(isBlogPostVisible({ published: true, status: 'scheduled', publishedAt: '2026-08-15T11:00:00Z' }, now)).toBe(true)
    expect(isBlogPostVisible({ published: true, status: 'scheduled', publishedAt: '2026-08-15T13:00:00Z' }, now)).toBe(false)
    expect(isBlogPostVisible({ status: 'scheduled', publishedAt: now }, now)).toBe(true)
    expect(isBlogPostVisible({ status: 'scheduled', publishedAt: new Date(now.getTime() + 1) }, now)).toBe(false)
    expect(isBlogPostVisible({ published: true, status: 'scheduled' }, now)).toBe(false)
    expect(isBlogPostVisible({ published: true, status: 'published', publishedAt: '2026-08-15T13:00:00Z' }, now)).toBe(false)
  })
})

describe('pagination', () => {
  const items = ['first', 'second', 'third', 'fourth', 'fifth']

  it('returns the requested page and total metadata', () => {
    expect(paginateBlogItems(items, 2, 2)).toEqual({
      items: ['third', 'fourth'],
      page: 2,
      pageCount: 3,
      total: 5,
    })
  })

  it('clamps invalid and out-of-range pages', () => {
    expect(paginateBlogItems(items, 99, 2)).toMatchObject({ items: ['fifth'], page: 3 })
    expect(paginateBlogItems(items, Number.NaN, 2)).toMatchObject({ items: ['first', 'second'], page: 1 })
    expect(paginateBlogItems([], 99, 2)).toEqual({ items: [], page: 1, pageCount: 0, total: 0 })
  })
})

describe('section configuration', () => {
  it('uses per-section locale defaults without overwriting explicit labels', () => {
    const { sections } = normalizeBlogConfig({
      sections: {
        de: { collection: 'de', locale: 'de' },
        regional: { collection: 'regional', locale: 'DE-CH', labels: { all: 'Alle Themen', next: 'Mehr' } },
        en: { collection: 'en', locale: 'en-GB', labels: { empty: 'Nothing here' } },
        other: { collection: 'other', locale: 'fr' },
      },
    })
    expect(sections.de?.labels).toEqual({ all: 'Alle', search: 'Beiträge durchsuchen', empty: 'Keine Beiträge gefunden.', previous: 'Zurück', next: 'Weiter' })
    expect(sections.regional?.labels).toEqual({ all: 'Alle Themen', search: 'Beiträge durchsuchen', empty: 'Keine Beiträge gefunden.', previous: 'Zurück', next: 'Mehr' })
    expect(sections.en?.labels).toMatchObject({ all: 'All', search: 'Search posts', empty: 'Nothing here' })
    expect(sections.other?.labels).toEqual(normalizeBlogConfig().sections.blog?.labels)
  })

  it('normalizes independent routes for several sections', () => {
    const config = normalizeBlogConfig(defineBlogConfig({
      sections: {
        blog: { collection: 'article', basePath: '/blog' },
        news: { collection: 'news', basePath: '/news', features: { syndication: false } },
      },
    }))

    expect(config.sections.blog?.routes.post).toBe('/blog/[...slug]')
    expect(config.sections.blog?.features.list.previewImages).toBe(true)
    expect(config.sections.blog?.features.list.search).toBe(false)
    expect(config.sections.blog?.features.syndication && config.sections.blog.features.syndication.rss).toBe('/blog/rss.xml')
    expect(config.sections.news?.routes.category).toBe('/news/category/:category')
    expect(config.sections.news?.features.syndication).toBe(false)
  })

  it('allows sections to hide list preview images', () => {
    const config = normalizeBlogConfig({
      sections: {
        blog: { collection: 'article', features: { list: { previewImages: false } } },
      },
    })

    expect(config.sections.blog?.features.list.previewImages).toBe(false)
  })

  it('keeps legacy flat feature options compatible', () => {
    const config = normalizeBlogConfig({
      sections: {
        blog: {
          collection: 'article',
          authors: { collection: 'user' },
          categories: { News: { label: 'News' } },
          feed: false,
          showPreviewImages: false,
        },
      },
    })

    expect(config.sections.blog?.features).toMatchObject({
      authors: { collection: 'user' },
      list: { previewImages: false },
      syndication: false,
      taxonomy: { categories: { News: { label: 'News' } } },
    })
  })

  it('rejects route collisions', () => {
    expect(() => normalizeBlogConfig({
      sections: {
        blog: { collection: 'article', basePath: '/blog' },
        news: { collection: 'news', basePath: '/blog' },
      },
    })).toThrow('used by both')
  })

  it('combines legacy and plural categories without duplicates', () => {
    expect(getBlogPostCategories({ category: 'News', categories: ['News', 'Release'] }))
      .toEqual(['News', 'Release'])
  })
})
