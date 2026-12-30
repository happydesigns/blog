import type { CollectionItemBase, CollectionQueryBuilder, Collections, PageCollectionItemBase } from '@nuxt/content'
import type { BadgeProps, UserProps } from '@nuxt/ui'
import type { MaybeRefOrGetter } from 'vue'
import type { BlogPublication } from '../../../core'
import { computed, toValue } from 'vue'
import { queryCollection, useAsyncData } from '#imports'
import { hasAtomFeed, publicationFields, readPublicBlogPosts } from '../../utils/publication'
import { createBlogSearch, getBlogPostCategories, paginateBlogItems } from '../../../core'
import { useBlogSection } from './useBlogSection'

export type BlogPostDocument = PageCollectionItemBase & BlogPublication & {
  toc?: boolean
}

export interface ResolvedBlogPost extends BlogPostDocument {
  resolvedAuthors: UserProps[]
  resolvedBadge?: BadgeProps
}

export interface UseBlogPostsOptions {
  section?: MaybeRefOrGetter<string | undefined>
  page?: MaybeRefOrGetter<number | undefined>
  itemsPerPage?: MaybeRefOrGetter<number | undefined>
  category?: MaybeRefOrGetter<string | undefined>
  tag?: MaybeRefOrGetter<string | undefined>
  author?: MaybeRefOrGetter<string | undefined>
  search?: MaybeRefOrGetter<string | undefined>
  lazy?: MaybeRefOrGetter<boolean | undefined>
}

interface AuthorRecord extends CollectionItemBase {
  username: string
  name?: string
  description?: string
  to?: string
  avatar?: UserProps['avatar']
}

export async function resolveBlogAuthors(posts: BlogPostDocument[], collection: string | false): Promise<Map<string, UserProps>> {
  if (!collection)
    return new Map<string, UserProps>()

  const usernames = [...new Set(posts.flatMap(post => post.authors ?? []))]
  if (usernames.length === 0)
    return new Map<string, UserProps>()

  const query = queryCollection(collection as keyof Collections) as unknown as CollectionQueryBuilder<AuthorRecord>
  const authors = await query
    .where('username', 'IN', usernames)
    .select('username', 'name', 'description', 'to', 'avatar')
    .all()

  return new Map(authors.map(({ username, ...author }) => [username, author]))
}

export function useBlogPosts(options: UseBlogPostsOptions = {}) {
  const { key: sectionKey, section } = useBlogSection(options.section)
  const page = computed(() => Math.max(1, toValue(options.page) ?? 1))
  const itemsPerPage = computed(() => Math.max(1, toValue(options.itemsPerPage) ?? section.value.itemsPerPage))
  const category = computed(() => toValue(options.category))
  const tag = computed(() => toValue(options.tag))
  const author = computed(() => toValue(options.author))
  const search = computed(() => toValue(options.search)?.trim() ?? '')

  const asyncKey = computed(() => `happydesigns-blog:${JSON.stringify([
    sectionKey.value,
    page.value,
    itemsPerPage.value,
    category.value ?? '',
    tag.value ?? '',
    author.value ?? '',
    search.value,
  ])}`)

  return useAsyncData(asyncKey, async () => {
    const currentSection = section.value
    const now = new Date()
    const indexQuery = queryCollection(currentSection.collection as keyof Collections) as unknown as CollectionQueryBuilder<BlogPostDocument>

    const searchFields = search.value ? ['title', 'description'] as const : []
    const matches = createBlogSearch(search.value, currentSection.locale)
    const index = indexQuery.select('path', 'category', 'categories', 'tags', 'authors', ...publicationFields(currentSection), ...searchFields)
    const publicPosts = await readPublicBlogPosts(index, currentSection, now)
    const visiblePosts = publicPosts
      .filter(post => !category.value || getBlogPostCategories(post).includes(category.value))
      .filter(post => !tag.value || post.tags?.includes(tag.value))
      .filter(post => !author.value || post.authors?.includes(author.value))
      .filter(matches)

    const pagination = paginateBlogItems(visiblePosts, page.value, itemsPerPage.value)
    const selectedPaths = pagination.items.map(post => post.path)
    const pageDocuments = selectedPaths.length > 0
      ? await readPublicBlogPosts(
          (queryCollection(currentSection.collection as keyof Collections) as unknown as CollectionQueryBuilder<BlogPostDocument>)
            .where('path', 'IN', selectedPaths),
          currentSection,
          now,
        )
      : []
    const documentsByPath = new Map(pageDocuments.map(post => [post.path, post]))
    const paginatedPosts = selectedPaths.flatMap((path) => {
      const post = documentsByPath.get(path)
      return post ? [post] : []
    })
    const authors = await resolveBlogAuthors(paginatedPosts, currentSection.features.authors && currentSection.features.authors.collection)

    const posts: ResolvedBlogPost[] = paginatedPosts.map((post) => {
      const categoryKey = currentSection.features.taxonomy
        ? getBlogPostCategories(post)[0]
        : undefined
      const categoryOptions = categoryKey && currentSection.features.taxonomy
        ? currentSection.features.taxonomy.categories[categoryKey]
        : undefined
      return {
        ...post,
        resolvedBadge: categoryKey
          ? {
              label: categoryOptions?.label ?? categoryKey,
              color: (categoryOptions?.color ?? 'primary') as BadgeProps['color'],
              icon: categoryOptions?.icon,
            }
          : undefined,
        resolvedAuthors: (post.authors ?? []).flatMap((username) => {
          const resolved = authors.get(username)
          return resolved ? [resolved] : []
        }),
      }
    })

    return {
      posts,
      hasAtomFeed: hasAtomFeed(currentSection, publicPosts),
      page: pagination.page,
      pageCount: pagination.pageCount,
      total: pagination.total,
    }
  }, {
    lazy: toValue(options.lazy) ?? false,
    default: () => ({ posts: [] as ResolvedBlogPost[], hasAtomFeed: false, page: 1, pageCount: 0, total: 0 }),
  })
}
