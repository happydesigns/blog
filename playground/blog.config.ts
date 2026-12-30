import { defineBlogConfig } from '@happydesigns/blog/core'

export default defineBlogConfig({
  sections: {
    blog: {
      collection: 'article',
      basePath: '/blog',
      title: 'Publishing notes',
      description: 'Ideas and field notes about building flexible content experiences.',
      labels: {
        all: 'All posts',
        empty: 'No published posts yet.',
      },
      features: {
        list: { search: true },
        authors: { collection: 'author' },
        taxonomy: {
          categories: {
            Architecture: { label: 'Architecture', color: 'primary' },
            Product: { label: 'Product', color: 'success' },
            Workflow: { label: 'Workflow', color: 'info' },
          },
        },
      },
      itemsPerPage: 3,
    },
    news: {
      collection: 'news',
      basePath: '/news',
      title: 'Release notes',
      description: 'A second publication section with its own content and routes.',
      features: {
        syndication: {
          atom: false,
        },
      },
    },
  },
})
