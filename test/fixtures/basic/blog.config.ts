import { defineBlogConfig } from '../../../src/core'

export default defineBlogConfig({
  sections: {
    blog: {
      collection: 'article',
      basePath: '/blog',
      title: 'Blog',
      itemsPerPage: 1,
      features: {
        taxonomy: { categories: { General: { color: 'primary' } } },
      },
    },
    news: {
      collection: 'news',
      basePath: '/news',
      title: 'News',
      sort: { field: 'publishedAt' },
      features: { syndication: { siteUrl: 'https://example.org' } },
    },
    legacy: {
      collection: 'news',
      includeNullPublished: true,
      sort: { field: 'publishedAt', direction: 'ASC' },
      routes: { post: false },
      features: { syndication: { siteUrl: 'https://example.org' } },
    },
  },
})
