import { defineBlogConfig } from '../../../src/core'

export default defineBlogConfig({
  sections: {
    blog: {
      collection: 'article',
      basePath: '/blog',
      title: 'Blog',
      locale: 'de-DE',
      itemsPerPage: 1,
      features: {
        list: { search: true },
        taxonomy: { categories: { General: { color: 'primary' }, Alle: { label: 'Sammlung' } } },
        syndication: { author: '  Redaktion & Team  ' },
      },
    },
    news: {
      collection: 'news',
      basePath: '/news',
      title: 'News',
      sort: { field: 'publishedAt' },
      features: { syndication: { siteUrl: 'https://example.org', author: 'News desk' } },
    },
    legacy: {
      collection: 'news',
      includeNullPublished: true,
      sort: { field: 'publishedAt', direction: 'ASC' },
      routes: { post: false },
      features: { syndication: { siteUrl: 'https://example.org', author: 'News desk' } },
    },
    partial: {
      collection: 'article',
      locale: 'de',
      itemsPerPage: 1,
      labels: { all: 'Gesamt' },
      features: { taxonomy: { categories: { General: {} } } },
    },
  },
})
