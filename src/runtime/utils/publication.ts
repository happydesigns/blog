import type { CollectionQueryBuilder } from '@nuxt/content'
import type { BlogPublication, NormalizedBlogSection } from '../../core'
import { isBlogPostVisible, parseBlogReleaseTime } from '../../core'

export function atomAuthors(post: BlogPublication): string[] {
  if (!Array.isArray(post.authors))
    return []
  return [...new Set(post.authors.flatMap(value => typeof value === 'string' && value.trim() ? [value.trim()] : []))]
}

export function hasAtomFeed(section: NormalizedBlogSection, posts: BlogPublication[]): boolean {
  const feed = section.features.syndication
  return Boolean(feed && feed.atom && (feed.author || (posts.length && posts.every(post => atomAuthors(post).length))))
}

function candidates<T extends BlogPublication>(query: CollectionQueryBuilder<T>, section: NormalizedBlogSection) {
  // Content hydrates a SQL NULL Boolean as false. Exclude actual false values
  // before hydration, including JSON booleans used by nullable schemas.
  const published = [1, 'true']
  if (section.includeNullPublished !== true)
    return query.where('published', 'IN', published)
  return query.orWhere(group => group.where('published', 'IN', published).where('published', 'IS NULL'))
}

function visiblePost<T extends BlogPublication>(row: T, section: NormalizedBlogSection, now: Date): T | null {
  // Only true and SQL NULL passed the query above. Restore NULL for the core
  // policy and consumer slots, independently of other sections on this table.
  const post = row.published === false || row.published === undefined ? { ...row, published: null } : row
  return isBlogPostVisible(post, now, section) ? post : null
}

export async function readPublicBlogPost<T extends BlogPublication>(query: CollectionQueryBuilder<T>, section: NormalizedBlogSection, now = new Date()) {
  const row = await candidates(query, section).first()
  return row && visiblePost(row, section, now)
}

export async function readPublicBlogPosts<T extends BlogPublication>(query: CollectionQueryBuilder<T>, section: NormalizedBlogSection, now = new Date()) {
  const { field, direction } = section.sort
  const result = candidates(query, section)
  // Content stores release strings with their original offsets. Order those
  // instants below, preserving SQL path order for ties and missing values.
  if (field !== 'publishedAt')
    result.order(field, direction)
  if (field !== 'path')
    result.order('path', 'ASC')

  const posts = (await result.all())
    .map(row => visiblePost(row, section, now))
    .filter((post): post is T => post !== null)

  if (field !== 'publishedAt')
    return posts

  return posts.map((post) => {
    const time = parseBlogReleaseTime(post.publishedAt)
    return { post, time: typeof time === 'number' ? time : Number.NEGATIVE_INFINITY }
  }).sort((a, b) => {
    if (a.time === b.time)
      return 0
    return direction === 'ASC' ? a.time - b.time : b.time - a.time
  })
    .map(({ post }) => post)
}
