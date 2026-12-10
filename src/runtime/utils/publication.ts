import type { CollectionQueryBuilder } from '@nuxt/content'
import type { BlogPublication, NormalizedBlogSection } from '../../core'
import { isBlogPostVisible } from '../../core'

// Content converts nullable SQL booleans to false when hydrating a document.
// Distinguish an explicit false from a legacy NULL before that conversion.
export function publicBlogQuery<T extends BlogPublication>(query: CollectionQueryBuilder<T>) {
  // Content stores a plain Boolean as 0/1 and a nullable Zod union as JSON text.
  return query.orWhere(group => group.where('published', 'IN', [1, 'true']).where('published', 'IS NULL'))
}

export function orderedPublicBlogQuery<T extends BlogPublication>(query: CollectionQueryBuilder<T>, sort: NormalizedBlogSection['sort']) {
  const result = publicBlogQuery(query).order(sort.field as keyof T & string, sort.direction)
  return sort.field === 'path' ? result : result.order('path', 'ASC')
}

// The SQL predicate above has already checked the publication flag.
export function matchesBlogSchedule({ status, publishedAt }: BlogPublication) {
  return isBlogPostVisible({ status, publishedAt })
}
