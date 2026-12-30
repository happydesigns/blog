export type BlogPublicationStatus = 'draft' | 'scheduled' | 'published'
export type BlogSortDirection = 'ASC' | 'DESC'

export interface BlogCategoryOptions {
  label?: string
  color?: string
  icon?: string
}

export interface BlogLabels {
  all: string
  search?: string
  empty: string
  previous: string
  next: string
}

export interface BlogSectionRoutes {
  index: string | false
  post: string | false
  category: string | false
  tag: string | false
  author: string | false
}

export interface BlogFeedOptions {
  rss?: string | false
  atom?: string | false
  /** Public person or organization credited by Atom for entries without their own authors. */
  author?: string
  title?: string
  description?: string
  siteUrl?: string
  language?: string
  copyright?: string
  favicon?: string
}

export interface BlogAuthorOptions {
  collection: string
}

export interface BlogListFeatureOptions {
  previewImages?: boolean
  /** Opt into the archive search field and the q URL parameter. */
  search?: boolean
}

export interface BlogTaxonomyFeatureOptions {
  categories?: Record<string, BlogCategoryOptions>
}

export interface BlogSectionFeatures {
  list?: BlogListFeatureOptions
  authors?: BlogAuthorOptions | false
  taxonomy?: BlogTaxonomyFeatureOptions | false
  syndication?: BlogFeedOptions | false
}

export interface BlogSectionOptions {
  collection: string
  basePath?: string
  title?: string
  description?: string
  locale?: string
  itemsPerPage?: number
  /** Include legacy rows with a null publication flag after checking their status and release date. */
  includeNullPublished?: boolean
  features?: BlogSectionFeatures
  /** @deprecated Use `features.list.previewImages`. */
  showPreviewImages?: boolean
  sort?: {
    field?: string
    direction?: BlogSortDirection
  }
  /** @deprecated Use `features.taxonomy.categories`. */
  categories?: Record<string, BlogCategoryOptions>
  labels?: Partial<BlogLabels>
  /** @deprecated Use `features.authors`. */
  authors?: BlogAuthorOptions | false
  routes?: Partial<BlogSectionRoutes> | false
  /** @deprecated Use `features.syndication`. */
  feed?: BlogFeedOptions | false
}

export interface BlogModuleOptions {
  sections?: Record<string, BlogSectionOptions>
}

export interface NormalizedBlogSection {
  key: string
  collection: string
  basePath: string
  title: string
  description?: string
  locale: string
  itemsPerPage: number
  includeNullPublished: boolean
  sort: {
    field: string
    direction: BlogSortDirection
  }
  labels: BlogLabels
  features: {
    list: Required<BlogListFeatureOptions>
    authors: BlogAuthorOptions | false
    taxonomy: Required<BlogTaxonomyFeatureOptions> | false
    syndication: Required<Pick<BlogFeedOptions, 'rss' | 'atom'>> & Omit<BlogFeedOptions, 'rss' | 'atom'> | false
  }
  routes: BlogSectionRoutes
}

export interface NormalizedBlogConfig {
  sections: Record<string, NormalizedBlogSection>
}

export interface BlogPublication {
  path?: string
  title?: string
  description?: string
  date?: string | Date
  publishedAt?: string | Date | null
  updatedAt?: string | Date
  published?: boolean | null
  status?: BlogPublicationStatus
  authors?: string[]
  category?: string
  categories?: string[]
  tags?: string[]
  image?: {
    src: string
    alt?: string
    width?: number
    height?: number
    position?: string
  }
  [key: string]: unknown
}

export interface BlogPaginationResult<T> {
  items: T[]
  page: number
  pageCount: number
  total: number
}

const defaultLabels: BlogLabels = {
  all: 'All',
  search: 'Search posts',
  empty: 'No posts found.',
  previous: 'Previous',
  next: 'Next',
}

const germanLabels: BlogLabels = {
  all: 'Alle',
  search: 'Beiträge durchsuchen',
  empty: 'Keine Beiträge gefunden.',
  previous: 'Zurück',
  next: 'Weiter',
}

function isGermanLocale(locale: string) {
  return /^de(?:-|$)/i.test(locale)
}

/** Create a literal title and description filter for an already public list. */
export function createBlogSearch(query: string, locale = 'en') {
  const german = isGermanLocale(locale)
  function normalize(value: string) {
    const text = value.toLowerCase().normalize('NFC')
    return german
      ? text.replaceAll('ä', 'ae').replaceAll('ö', 'oe').replaceAll('ü', 'ue').replaceAll('ß', 'ss')
      : text
  }
  const needle = normalize(query.trim())
  return ({ title, description }: Pick<BlogPublication, 'title' | 'description'>) =>
    !needle || normalize(title ?? '').includes(needle) || normalize(description ?? '').includes(needle)
}

export function defineBlogConfig<const T extends BlogModuleOptions>(config: T): T {
  return config
}

export function normalizeBasePath(path: string): string {
  const trimmed = path.trim()
  if (!trimmed)
    return '/'

  const withLeadingSlash = trimmed.startsWith('/') ? trimmed : `/${trimmed}`
  const normalized = withLeadingSlash.replace(/\/{2,}/g, '/').replace(/\/$/, '')
  return normalized || '/'
}

function normalizeRoute(path: string | false | undefined, fallback: string): string | false {
  if (path === false)
    return false
  return normalizeBasePath(path ?? fallback)
}

export function normalizeBlogConfig(options: BlogModuleOptions = {}): NormalizedBlogConfig {
  const inputSections = options.sections && Object.keys(options.sections).length > 0
    ? options.sections
    : { blog: { collection: 'blog', basePath: '/blog' } }

  const sections: Record<string, NormalizedBlogSection> = {}
  const registeredRoutes = new Map<string, string>()

  for (const [key, input] of Object.entries(inputSections)) {
    if (!/^[a-z][a-z0-9-]*$/i.test(key))
      throw new Error(`[happydesigns/blog] Invalid section key "${key}".`)
    if (!input.collection?.trim())
      throw new Error(`[happydesigns/blog] Section "${key}" needs a collection.`)

    const locale = input.locale ?? 'en'
    const basePath = normalizeBasePath(input.basePath ?? `/${key}`)
    const routesDisabled = input.routes === false
    let routeInput: Partial<BlogSectionRoutes> = {}
    if (input.routes)
      routeInput = input.routes
    const routes: BlogSectionRoutes = {
      index: routesDisabled ? false : normalizeRoute(routeInput?.index, basePath),
      post: routesDisabled ? false : normalizeRoute(routeInput?.post, `${basePath}/[...slug]`),
      category: routesDisabled ? false : normalizeRoute(routeInput?.category, `${basePath}/category/:category`),
      tag: routesDisabled ? false : normalizeRoute(routeInput?.tag, `${basePath}/tag/:tag`),
      author: routesDisabled ? false : normalizeRoute(routeInput?.author, `${basePath}/author/:author`),
    }

    const syndicationInput = input.features?.syndication !== undefined
      ? input.features.syndication
      : input.feed
    const syndication = syndicationInput === false
      ? false
      : {
          ...syndicationInput,
          author: syndicationInput?.author?.trim() || undefined,
          rss: normalizeRoute(syndicationInput?.rss, `${basePath}/rss.xml`),
          atom: normalizeRoute(syndicationInput?.atom, `${basePath}/atom.xml`),
        }

    const authors = input.features?.authors !== undefined
      ? input.features.authors
      : input.authors ?? false
    const taxonomyInput = input.features?.taxonomy !== undefined
      ? input.features.taxonomy
      : { categories: input.categories }
    const taxonomy = taxonomyInput === false
      ? false
      : { categories: taxonomyInput.categories ?? {} }
    const previewImages = input.features?.list?.previewImages
      ?? input.showPreviewImages
      ?? true

    for (const [routeKind, route] of Object.entries({ ...routes, rss: syndication && syndication.rss, atom: syndication && syndication.atom })) {
      if (!route)
        continue
      const owner = registeredRoutes.get(route)
      if (owner)
        throw new Error(`[happydesigns/blog] Route "${route}" is used by both ${owner} and ${key}.${routeKind}.`)
      registeredRoutes.set(route, `${key}.${routeKind}`)
    }

    sections[key] = {
      key,
      collection: input.collection,
      basePath,
      title: input.title ?? key.charAt(0).toUpperCase() + key.slice(1),
      description: input.description,
      locale,
      itemsPerPage: input.itemsPerPage ?? 12,
      includeNullPublished: input.includeNullPublished === true,
      sort: {
        field: input.sort?.field ?? 'date',
        direction: input.sort?.direction ?? 'DESC',
      },
      labels: { ...(isGermanLocale(locale) ? germanLabels : defaultLabels), ...input.labels },
      features: {
        list: { previewImages, search: input.features?.list?.search === true },
        authors,
        taxonomy,
        syndication,
      },
      routes,
    }
  }

  return { sections }
}

const releasePattern = /^(\d{4}-\d{2}-\d{2})(?:T(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d{1,3})?)?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d))?$/

/** Epoch milliseconds, or a distinct result for an absent or malformed release. */
export function parseBlogReleaseTime(value: unknown): number | 'missing' | 'invalid' {
  if (value == null)
    return 'missing'
  if (value instanceof Date)
    return Number.isFinite(value.getTime()) ? value.getTime() : 'invalid'
  if (typeof value !== 'string')
    return 'invalid'

  // Validate the written day before applying the offset. Date.parse alone rolls
  // some impossible dates into the next month and discards sub-milliseconds.
  const day = releasePattern.exec(value)?.[1]
  if (!day)
    return 'invalid'
  const midnight = new Date(day)
  if (!Number.isFinite(midnight.getTime()) || !midnight.toISOString().startsWith(day))
    return 'invalid'
  const timestamp = value === day ? midnight.getTime() : Date.parse(value)
  return Number.isFinite(timestamp) ? timestamp : 'invalid'
}

export function isBlogPostVisible(
  post: BlogPublication,
  now: Date = new Date(),
  { includeNullPublished = false }: Pick<BlogSectionOptions, 'includeNullPublished'> = {},
): boolean {
  const published = post.published === null
    ? includeNullPublished === true
    : post.published === undefined || post.published === true
  if (!published)
    return false
  if (post.status != null && post.status !== 'published' && post.status !== 'scheduled')
    return false
  const publishAt = parseBlogReleaseTime(post.publishedAt)
  if (publishAt === 'missing')
    return post.status !== 'scheduled'
  return publishAt !== 'invalid' && publishAt <= now.getTime()
}

export function getBlogPostCategories(post: BlogPublication): string[] {
  return [...new Set([
    ...(post.category ? [post.category] : []),
    ...(post.categories ?? []),
  ])]
}

export function paginateBlogItems<T>(items: T[], requestedPage: number, requestedItemsPerPage: number): BlogPaginationResult<T> {
  const itemsPerPage = Number.isFinite(requestedItemsPerPage)
    ? Math.max(1, Math.floor(requestedItemsPerPage))
    : 1
  const total = items.length
  const pageCount = Math.ceil(total / itemsPerPage)
  const normalizedPage = Number.isFinite(requestedPage)
    ? Math.max(1, Math.floor(requestedPage))
    : 1
  const page = pageCount > 0 ? Math.min(normalizedPage, pageCount) : 1
  const start = (page - 1) * itemsPerPage

  return {
    items: items.slice(start, start + itemsPerPage),
    page,
    pageCount,
    total,
  }
}

export function joinBlogUrl(base: string, path: string): string {
  return `${base.replace(/\/$/, '')}/${path.replace(/^\//, '')}`
}
