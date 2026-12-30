# @happydesigns/blog

Reusable publication capability for Nuxt Content websites.

[Quick start](https://github.com/happydesigns/blog/blob/main/docs/content/docs/1.getting-started.md) ·
[Archive and upgrade guide](https://github.com/happydesigns/blog/blob/main/docs/content/docs/2.archive.md) ·
[Generated API reference](https://github.com/happydesigns/blog/blob/main/docs/content/docs/3.api.md)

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
pinned checkout. The examples target exactly `0.1.0`. Once that version is
published, substitute `@happydesigns/blog@0.1.0` for the tarball in the
installation command.

In the Blog repository, use Node 24.19.0 and pnpm 11.20.0 as in CI.

```bash
pnpm install --frozen-lockfile
pnpm build
pnpm pack
```

The build prepares its own Nuxt types and generates `dist/` in a clean
checkout. Git omits that directory. The npm tarball includes the compiled
module, runtime files and declarations. Packing checks the build first.
After a failed build or a development stub build, run `pnpm build` again
before packing.

Apps using a direct Git dependency need an older commit that includes
`dist/`. Keep that pin until you can install the built tarball or the
published version. To roll back, restore the previous dependency and lockfile
together and run `pnpm install --frozen-lockfile`.

Copy `happydesigns-blog-0.1.0.tgz` into your app and run the following command
there. These versions match the Nuxt 4.7.1 playground. If your app already
provides a [Content database adapter](https://content.nuxt.com/docs/getting-started/installation),
keep that adapter. For local SQLite, allow the `better-sqlite3` native build
in your pnpm workspace. The Lucide package supplies icons locally.

```bash
pnpm add ./happydesigns-blog-0.1.0.tgz @nuxt/content@3.17.1 @nuxt/ui@4.13.3 @iconify-json/lucide@1.2.165 tailwindcss@4.3.5 zod@4.6.7 better-sqlite3@12.11.1
```

The app chooses its server runtime. To match the Nuxt 4.7.1 playground on
Node, [opt into Nitro 3](https://nuxt.com/docs/4.x/getting-started/upgrade#testing-nitro-v3)
with `pnpm add nitro@3.0.26122300` in the app. Existing Nitro 2 apps can keep
their runtime. Check the D1 limitations below before changing a Worker.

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
authors: ["Your public name"]
---

## Welcome

This is my first post.
```

Replace the example byline with the actual public credit. Save the document
as `content/blog/first.md`. Run `pnpm dev` and open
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

### Mount paths and Cloudflare D1

Keep section and feed paths relative to the Nuxt app, for example `/blog` and
`/blog/rss.xml`. With [`app.baseURL`](https://nuxt.com/docs/4.x/api/nuxt-config#baseurl)
set to `/preview/`, the RSS endpoint and its discovery link are both
`/preview/blog/rss.xml`. Without `siteUrl`, feed URLs use the request origin
and app prefix. An explicit `siteUrl` is the full canonical base. Include
any permanent mount path there. Keep the original base on temporary previews
to preserve article URLs, RSS GUIDs and Atom IDs.

On Nitro 3.0.26122300, configure the prefix **at build time** with
`app.baseURL` or `NUXT_APP_BASE_URL=/preview/ pnpm build`. Changing the
environment only at startup left the built feed routes at the old prefix.

For Workers with [Nuxt Content and D1](https://content.nuxt.com/docs/getting-started/configuration#d1),
test the first request against an empty, isolated database. Check the article
and feed contents even if the list returns HTTP 200. Local tests with Nuxt
4.7.1 and the Cloudflare module preset found two different limits.

- **Nitro 2.14.0 and Content 3.17.0** imported at `/`. Under `/preview/`,
  Content requested the SQL dump at the root and the import failed.
- **Nitro 3.0.26122300 and Content 3.17.1** served existing data at `/`,
  but a fresh D1 import failed to load the SQL asset on an internal request.
  The list was empty, articles returned 404 and feeds returned 500. At
  `/preview/`, prerendering the Content dump failed during the build.

Keep a working D1 deployment on its verified runtime until cold import and
refresh pass at the intended prefix. Blog leaves asset serving and dump
prerendering to the app.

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
- Atom: `/blog/atom.xml` when authorship is available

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

### Section language and labels

Set `locale: 'de'` or a German regional tag such as `de-CH` for German
defaults, including `Alle` in the category filter. Other locales retain the
English defaults. Section `labels` override individual values (`all`, `search`, `empty`,
`previous`, `next`). A translated label never replaces a category key in
the URL. The feed's `language` option only changes the RSS language.

### Atom authorship and upgrades

[Atom requires authorship](https://www.rfc-editor.org/rfc/rfc4287#section-4.1.1).
For a section with one responsible person or organization, set its public
name on `features.syndication.author`. Replace the example with the actual
credit, or leave it out if every public post has its own byline.

```ts
defineBlogConfig({
  sections: {
    blog: {
      collection: 'blog',
      locale: 'de',
      labels: { all: 'Alle Themen' },
      features: { syndication: { author: 'Your editorial team' } },
    },
  },
})
```

Each entry uses its Markdown `authors` in order. With an author collection,
`features.authors.collection` maps each `username` to its `name`. Otherwise
the supplied value is a public name or handle. Unresolved handles also appear
verbatim. Use only public values. Entries without a byline inherit the feed
author. Blog never infers an author from the title, host or copyright.

**Before upgrading**, check every section with Atom enabled. Without a feed
author, Nuxt logs a setup warning and the feed requires at least one public
post and a nonblank byline on every public post. If that condition fails,
the index omits the Atom link and its endpoint returns 404. A scheduled post
without a byline can cause this when it becomes public. Set a feed author
to keep that URL available through empty or partially credited archives, or
set `atom: false` for RSS only. Existing Atom IDs, RSS GUIDs and URLs are
unchanged. Rebuild prerendered feeds and index pages after changing credits.

### Correct or withdraw an article

Keep the Markdown path, `publishedAt` and `date` stable for a correction.
Edit the title, description and body in place. Update `category`, `tags`,
`authors` and `image` as needed. Use a public author collection for named
bylines on the page. Set `updatedAt` to the time of a significant edit,
for example `"2026-08-12T14:30:45.123+02:00"`. It accepts the same dates
and zoned timestamps as `publishedAt`. It never schedules publication.

The default page reports that time as `article:modified_time`. The Atom
entry uses it for [`updated`](https://www.rfc-editor.org/rfc/rfc4287#section-4.2.15).
An absent, invalid or pre-publication revision has no modified tag and
the entry keeps its publication time. A nonempty feed reports the latest
entry time across public posts, regardless of display order. RSS `pubDate`
stays at publication. With an explicit `features.syndication.siteUrl`,
the article canonical, `og:url`, permalink GUID and Atom ID agree. Relative
image references resolve against the canonical article URL for `og:image`.

Set `status: draft` to withdraw the article from Blog or remove its file
from the published source. Rebuild and refresh any caches and external
search indexes. Restore the reviewed file at its original path to undo the
change. Blog does not send deletion notices or recall syndicated copies.
The feed time can move back when the most recently edited post leaves
the feed. See the data boundaries below before including private drafts.

### List pagination

Set `itemsPerPage` on a section to define its default page size. `HBlogList`
keeps the current page in the `page` query parameter, resets it when the
category changes, and clamps stale or invalid pages to the available range.
Individual lists can override `itemsPerPage` or hide the controls with
`:show-pagination="false"`, which is useful for a short latest-posts preview.

### Opt into archive search

Set `features.list.search: true` on a section or add `show-search` to an
individual `HBlogList`. The default leaves an application's `?q` untouched.
Override `labels.search` to localize the input. A teaser can opt out with
`<HBlogList section="blog" :show-search="false" />`.

```ts
// nuxt.config.ts — merge into your existing section
export default defineNuxtConfig({
  blog: {
    sections: {
      blog: {
        collection: 'article',
        locale: 'de',
        features: { list: { previewImages: false, search: true } },
      },
    },
  },
})
```

Try `/blog?q=gruesse&category=Notes`. The input searches the title or
Content's resolved description, which may come from the opening paragraph.
It matches a trimmed, case-insensitive literal phrase within one field.
German locales also match `ae`, `oe`, `ue` and `ss` for `ä`, `ö`, `ü` and `ß`.
Changing the search resets `page` and keeps other query parameters.
Search runs on the public index before pagination. Feeds stay section-wide.
The module does not index full bodies or arbitrary custom fields.

For a custom page, pass a reactive `search` to `useBlogPosts`. If your
application already loads a public index and owns extra filters or a
load-more button, use the core predicate before slicing that index.

```ts
import { createBlogSearch } from '@happydesigns/blog/core'

const matching = publicPosts.filter(createBlogSearch(query, 'de'))
const visible = matching.slice(0, limit)
```

The predicate only matches text. The application remains responsible for
visibility in a custom query. Keep private drafts outside all public Content
sources. Reverting the option restores the previous archive without changing
content, article paths or feed IDs.

## Publication rules

Lists, taxonomy archives, adjacent links, public post pages, RSS and Atom
use the same section policy. A section may opt into legacy rows even when
another section using the same collection keeps the default policy.

| Source flag | Standard collection | Section with `includeNullPublished: true` |
| --- | --- | --- |
| Omitted | Eligible | Eligible |
| Explicit `null` | Hidden | Eligible |
| `false` | Hidden | Hidden |
| `true` | Eligible | Eligible |

Use `defineBlogCollection` with the module to preserve the omission default.
When an application supplies an optional or nullable schema without a default,
a missing flag can also be stored as SQL NULL. It then follows the explicit
null row in the table. A Boolean default of true applies only to omissions.
Section settings are evaluated when reading the rows. Changing them does not
require reparsing every document.

Eligibility still depends on status and release time. A draft, an unknown status
or a malformed release stays hidden. A scheduled post needs a valid release.
A published post or one without a status may omit the release. With a release
set, the post becomes public at that instant. Use
`isBlogPostVisible(post, now, { includeNullPublished: true })` only when
custom queries also intend to admit legacy nulls. Preview access is never
inferred from a query parameter.

The collection adapter marks an invalid release or a status that would be
coerced to SQL NULL (such as the quoted strings `"null"` and `"NULL"`) as a
draft before caching. An omitted release or a real YAML null remains unset.
Rebuild the Content database from source when upgrading an existing cache.

### Dates and ordering

- A calendar date such as `2024-02-29` means midnight UTC.
- A timestamp needs a valid day, `T`, hours and minutes and either `Z` or an
  explicit `±HH:MM` offset. Seconds are optional. After seconds, one to three
  fractional digits specify milliseconds, for example
  `2026-08-15T14:00:00.001+02:00`. Invalid dates, local wall times without a
  zone and finer precision are rejected. The core also accepts a valid
  JavaScript `Date`.
- `parseBlogReleaseTime(value)` from `@happydesigns/blog/core` returns epoch
  milliseconds, `'missing'` for null or absent input and `'invalid'` for
  malformed input. The epoch itself is a valid release.
- The default sort remains `date` descending. This display field never schedules
  a release. Set `sort: { field: 'publishedAt', direction: 'DESC' }` for
  chronological release order across offsets. Use `field: 'updatedAt'`
  for revision order. Missing timestamps sort last in descending order
  and first in ascending order. Equal instants use ascending document paths,
  as do equal display dates.

### Upgrade and data boundaries

When moving from an earlier Git checkout, check documents with missing or null
flags and audit each section's opt-in. Rebuild Content once from source to
replace rows with old Boolean defaults or truncated dates. The collection
now preserves the time in `updatedAt` too. Custom code reading that field
must support a string or a `Date`. Timed edits require a zone. Compare
item links, GUIDs and Atom IDs against the previous feeds. Rebuild static
pages and prerendered feeds when changing policy or reaching a release time.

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

The verification script lints, checks types, runs tests and builds the module.
It installs the tarball in clean Nuxt 4.7.1 / Nitro 3 and Nuxt 4.5.2 / Nitro 2
apps. Both check the installed `dist/` inventory, runtime and TypeScript
imports for all three public exports, mounted feeds and both directions of
a section policy change with a warm Content cache. The final step builds
the playground. These Node checks do not exercise Worker storage.
See `ARCHITECTURE.md` for ownership, Comark readiness, extension, and removal
boundaries.

