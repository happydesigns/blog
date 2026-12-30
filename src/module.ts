import type { BlogModuleOptions, NormalizedBlogConfig } from './core'
import {
  addComponentsDir,
  addImportsDir,
  addServerHandler,
  createResolver,
  defineNuxtModule,
  extendPages,
  hasNuxtCompatibility,
  useLogger,
} from '@nuxt/kit'
import { normalizeBlogConfig, parseBlogReleaseTime } from './core'

export type {
  BlogAuthorOptions,
  BlogCategoryOptions,
  BlogFeedOptions,
  BlogLabels,
  BlogModuleOptions as ModuleOptions,
  BlogSectionOptions,
  BlogSectionRoutes,
  NormalizedBlogConfig,
  NormalizedBlogSection,
} from './core'

function toVueRouterPath(path: string): string {
  return path
    .replace(/\[\.\.\.(\w+)\]/g, ':$1(.*)*')
    .replace(/\[(\w+)\]/g, ':$1')
}

declare module '@nuxt/schema' {
  interface PublicRuntimeConfig {
    happydesignsBlog: NormalizedBlogConfig
  }
}

export default defineNuxtModule<BlogModuleOptions>({
  meta: {
    name: '@happydesigns/blog',
    configKey: 'blog',
    compatibility: {
      nuxt: '>=4.5.1 <6',
    },
  },
  defaults: {
    sections: {},
  },
  moduleDependencies: {
    '@nuxt/content': {
      version: '>=3.15.0 <4',
    },
    '@nuxt/ui': {
      version: '>=4.10.0 <5',
    },
  },
  async setup(options, nuxt) {
    const resolver = createResolver(import.meta.url)
    const config = normalizeBlogConfig(options)

    ;(nuxt.options.runtimeConfig.public as Record<string, unknown>).happydesignsBlog = config

    // Parsed rows are cached per collection. Never bake a section's opt-in into them.
    nuxt.hook('content:file:afterParse', ({ collection, content }) => {
      if (!('blogDefaultPublished' in collection))
        return
      if (content.published === undefined && collection.blogDefaultPublished === true)
        content.published = true
      // Content coerces non-empty strings such as "false" to true for Boolean columns.
      if (content.published != null && typeof content.published !== 'boolean')
        content.published = false
      // Content stores the strings "null" and "NULL" as SQL NULL. Keep a
      // malformed release or status distinct from a genuine omission.
      const { status, publishedAt } = content
      const invalidStatus = status != null && (typeof status !== 'string' || status === 'null' || status === 'NULL')
      if (invalidStatus || parseBlogReleaseTime(publishedAt) === 'invalid')
        content.status = 'draft'
    })

    addComponentsDir({
      path: resolver.resolve('./runtime/app/components'),
      pathPrefix: false,
    })
    addImportsDir(resolver.resolve('./runtime/app/composables'))

    extendPages((pages) => {
      for (const section of Object.values(config.sections)) {
        const safeKey = section.key.replace(/[^a-z0-9-]/gi, '-')
        const pageDefinitions = [
          { kind: 'index', path: section.routes.index, file: './runtime/app/pages/index.vue' },
          { kind: 'post', path: section.routes.post, file: './runtime/app/pages/post.vue' },
          { kind: 'category', path: section.routes.category, file: './runtime/app/pages/archive.vue' },
          { kind: 'tag', path: section.routes.tag, file: './runtime/app/pages/archive.vue' },
          { kind: 'author', path: section.routes.author, file: './runtime/app/pages/archive.vue' },
        ] as const

        for (const definition of pageDefinitions) {
          if (!definition.path)
            continue
          pages.push({
            name: `happydesigns-blog-${safeKey}-${definition.kind}`,
            path: toVueRouterPath(definition.path),
            file: resolver.resolve(definition.file),
            meta: {
              blogSection: section.key,
              blogArchive: definition.kind === 'category' || definition.kind === 'tag' || definition.kind === 'author'
                ? definition.kind
                : undefined,
            },
          })
        }
      }
    })

    // Older hosts can pin Kit before it supported per-runtime handler variants.
    const legacyFeed = resolver.resolve('./runtime/server/feed.legacy')
    const feedHandler = await hasNuxtCompatibility({ nuxt: '>=4.6.0' }, nuxt)
      ? { nuxt: resolver.resolve('./runtime/server/feed.nuxt'), nitro2: legacyFeed }
      : legacyFeed
    for (const section of Object.values(config.sections)) {
      if (!section.features.syndication)
        continue
      if (section.features.syndication.atom && !section.features.syndication.author) {
        useLogger('happydesigns/blog').warn(
          `Section "${section.key}" can serve Atom only when every public post has authors. Set features.syndication.author to a real name or features.syndication.atom to false.`,
        )
      }
      for (const route of [section.features.syndication.rss, section.features.syndication.atom]) {
        if (route) {
          addServerHandler({
            route,
            handler: feedHandler,
          })
        }
      }
    }
  },
})
