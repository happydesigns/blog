# @happydesigns/blog

Reusable publication capability for Nuxt Content websites.

`@happydesigns/blog` owns the complete Blog use case: publication rules,
archives, configurable routes, feeds, and a Nuxt UI based default experience.
One application can install several independent sections such as a blog, news,
or a changelog. Events, courses, and documentation remain separate domains.

The package is a Nuxt module rather than a layer because routes, server feeds,
and multiple configured sections need install-time behavior. Applications keep
their content sources and project-specific schema fields explicit in
`content.config.ts`.

Article bodies remain normal Nuxt Content documents. Headings, tables, code,
links, callouts, and other Nuxt UI prose components work without a Blog-specific
format, and the default post page renders a table of contents when the document
contains headings and `toc` is not `false`. Applications can register their own
MDC components for project-owned needs such as galleries, result tables, embeds,
or downloads; Blog passes the document to `ContentRenderer` without constraining
those extensions.

The default post page also links to the adjacent visible posts with Nuxt UI's
content surround component. Drafts and scheduled posts that are not public are
excluded. Set `show-surround="false"` on `HBlogPostPage` or replace the
`surround` slot when a custom page composition owns that navigation.

## Install and try one post

Start with a Nuxt 4 app. The package is a Nuxt module with a collection helper.
The application owns the content files. For review, use a local tarball of a
pinned checkout. The first `0.1.0` release is pending.

In the Blog repository, use Node 24.19.0 and pnpm 11.20.0 as in CI.

```bash
pnpm install --frozen-lockfile
pnpm build
pnpm pack
```

Copy `happydesigns-blog-0.1.0.tgz` into your app and run the following command
there. These versions match the Nuxt 4.7.1 playground. If your app already
provides a [Content database adapter](https://content.nuxt.com/docs/getting-started/installation),
keep that adapter. For local SQLite, allow the `better-sqlite3` native build
in your pnpm workspace. The Lucide package supplies icons locally.

```bash
pnpm add ./happydesigns-blog-0.1.0.tgz @nuxt/content@3.17.0 @nuxt/ui@4.13.2 @iconify-json/lucide@1.2.165 tailwindcss@4.3.5 zod@4.6.7 better-sqlite3@12.11.1
```

```ts
// nuxt.config.ts
export default defineNuxtConfig({
  modules: ['@nuxt/content', '@nuxt/ui', '@happydesigns/blog'],
  css: ['~/assets/main.css'],
})
```

```css
/* app/assets/main.css */
@import "tailwindcss";
@import "@nuxt/ui";
```

```vue
<!-- app/app.vue -->
<template>
  <UApp><NuxtPage /></UApp>
</template>
```

```ts
// content.config.ts
import { defineBlogCollection } from '@happydesigns/blog/content'
import { defineContentConfig } from '@nuxt/content'

export default defineContentConfig({
  collections: { blog: defineBlogCollection({ source: 'blog/**/*.md' }) },
})
```

```md
---
title: First post
date: 2026-01-01
published: true
---

## Welcome

This is my first post.
```

Save that document as `content/blog/first.md`. Run `pnpm dev` and open
`/blog`, `/blog/first`, `/blog/rss.xml` and `/blog/atom.xml`.
The [Nuxt UI installation guide](https://ui.nuxt.com/docs/getting-started/installation/nuxt)
covers integrating the CSS and app wrapper into an existing project.

## Use an existing archive and article layout

Keep the application's search, filters, pagination, article rendering and URL
structure. Register a section with `routes: false` to supply RSS only. Remove
the previous RSS handler for the same path. Set `siteUrl` to the same canonical
origin used by the old feed before building, especially when prerendering.

```ts
// nuxt.config.ts
export default defineNuxtConfig({
  modules: ['@nuxt/content', '@nuxt/ui', '@happydesigns/blog'],
  blog: {
    sections: {
      blog: {
        collection: 'article',
        routes: false,
        title: 'Club news',
        features: {
          syndication: {
            rss: '/blog/rss.xml',
            atom: false,
            siteUrl: 'https://example.org',
          },
        },
      },
    },
  },
})
```

Keep `article` as the collection name in `content.config.ts`. For example,
`defineBlogCollection({ source: 'blog/article/**/*.md' })` keeps a document at
`content/blog/article/first.md` under `/blog/article/first`. The RSS item link,
permalink GUID and Atom ID use the site URL plus the document path. Custom
pages must apply the publication rules themselves. Use the module composables
or `isBlogPostVisible` from `@happydesigns/blog/core` and enforce any stricter
editorial rules in the application.

## Configure multiple sections

Share one section definition between the module and Content configuration.

```ts
// blog.config.ts
import { defineBlogConfig } from '@happydesigns/blog/core'

export default defineBlogConfig({
  sections: {
    blog: {
      collection: 'article',
      basePath: '/blog',
      title: 'Blog',
      features: {
        list: { previewImages: true },
        taxonomy: {
          categories: {
            News: { label: 'News', color: 'primary' },
          },
        },
        syndication: { rss: '/blog/rss.xml', atom: false },
      },
    },
    news: {
      collection: 'news',
      basePath: '/news',
      title: 'News',
    },
  },
})
```

Pass the sections to the module.

```ts
// nuxt.config.ts
import blog from './blog.config'

export default defineNuxtConfig({
  modules: [
    ['@happydesigns/blog', blog],
  ],
})
```

Match each section key with its source. The returned object uses collection names as keys.

```ts
// content.config.ts
import { defineBlogCollections } from '@happydesigns/blog/content'
import { defineContentConfig } from '@nuxt/content'
import { z } from 'zod'
import blog from './blog.config'

export default defineContentConfig({
  collections: defineBlogCollections(blog, {
    blog: {
      source: 'blog/**/*.{md,yaml}',
      schema: {
        campaign: z.string().optional(),
      },
    },
    news: {
      source: 'news/**/*.{md,yaml}',
    },
  }),
})
```

`defineBlogCollection` is also exported for applications that prefer to define
one collection at a time.

### Compose schemas with Nuxt Variants

Blog provides publication behavior, while the consuming application remains
free to compose layout features and their fields through Nuxt Variants. Pass
that resolved object schema as `baseSchema`; Blog adds only its publication
contract and any project extension on top:

```ts
import { articleSchema } from './content/variants'

defineBlogCollections(blog, {
  blog: {
    source: 'blog/**/*.{md,yaml}',
    baseSchema: articleSchema,
    schema: {
      campaign: z.string().optional(),
    },
  },
})
```

This keeps the Nuxt Variants graph authoritative for shared page features and
lets Blog remain an installable preset for queries, routes, syndication, and a
default Nuxt UI experience.

## Defaults and routes

Every section receives these default routes below its `basePath`:

- index: `/blog`
- post: `/blog/[...slug]`
- category archive: `/blog/category/:category`
- tag archive: `/blog/tag/:tag`
- author archive: `/blog/author/:author`
- RSS: `/blog/rss.xml`
- Atom: `/blog/atom.xml`

Each route accepts an explicit path or `false`. This lets an application retain
existing URLs or own selected pages itself:

```ts
defineBlogConfig({
  sections: {
    blog: {
      collection: 'article',
      basePath: '/blog',
      routes: {
        index: false,
        post: '/blog/article/[...slug]',
      },
      features: {
        syndication: {
          rss: '/blog/rss.xml',
          atom: false,
        },
      },
    },
  },
})
```

Module pages are optional. Custom pages can use the auto-imported
`HBlogList`, `HBlogPostPage`, `useBlogPosts`, and `useBlogPost` APIs.

### List pagination

Set `itemsPerPage` on a section to define its default page size. `HBlogList`
keeps the current page in the `page` query parameter, resets it when the
category changes, and clamps stale or invalid pages to the available range.
Individual lists can override `itemsPerPage` or hide the controls with
`showPagination="false"`, which is useful for a short latest-posts preview.

## Publication rules

The schema preserves the established `published` Boolean and adds an optional
status model:

- `published: false` always hides a document.
- `status: draft` hides a document.
- `status: scheduled` becomes visible when `publishedAt` is reached.
- `status: published` is visible unless `publishedAt` is still in the future.
- An omitted `published` flag still defaults to true in the standard collection.
  An explicit null is private by default. With an optional or nullable consumer
  schema, an omitted flag can also be stored as SQL NULL and is then private.
- Set `includeNullPublished: true` on a section only when its legacy NULL rows
  are intended for publication. This also admits omissions stored as NULL.
  Explicit false, draft status and release times still take precedence.
  Pass the same option as the third argument of `isBlogPostVisible(post, now, options)`
  when handling nullable records outside the module.

Lists, surrounding navigation, and feeds use the configured section sort. Equal
values are ordered by ascending path.

Use an ISO date for midnight UTC or an ISO timestamp with a UTC offset for a
precise release. The default schema preserves release times, including fractional
seconds. A missing release time hides scheduled posts. An invalid release time
hides the post until corrected. Rebuild the Content database from source when
upgrading so earlier date-only rows regain their original timestamps and
explicit null flags are reprocessed. Static sites need a new build at or after
the publication time.
Preview access is deliberately not inferred from a query parameter.

### Upgrade and data boundaries

When moving from an earlier Git checkout, check documents with missing or null
flags and audit any opt-in by collection. Use a clean Content rebuild and
compare item links and GUIDs against the previous feed. The display date
(`date`) orders posts by default. Only `publishedAt` sets a release time.

The module controls its pages, queries and feeds. Nuxt Content can also ship
a client database containing source documents. Exclude private material at
the source before building public artifacts. Do the same for drafts and
future articles when their contents must stay private. Rebuild at release
time to include newly eligible files.

## Development

```bash
pnpm install --frozen-lockfile
pnpm verify
```

The verification script lints, checks types, runs tests, builds the module,
installs its tarball in a clean Nuxt 4.5.2 app and builds the playground.
See `ARCHITECTURE.md` for ownership, Comark readiness, extension, and removal
boundaries.

