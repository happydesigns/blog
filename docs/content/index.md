---
title: Blog for Nuxt Content
description: Publish Markdown articles with consistent archives, article links and feeds.
---

::u-page-hero
---
title: Publish a collection with Nuxt Content
description: Turn Markdown files into a searchable archive with article pages, RSS and Atom. Keep your own routes when a site already has them.
orientation: horizontal
links:
  - label: Install Blog
    to: /docs/getting-started
    trailingIcon: i-lucide-arrow-right
  - label: API reference
    to: /docs/api
    color: neutral
    variant: outline
---
```vue [app/pages/blog/index.vue]
<template>
  <HBlogList section="blog" show-search />
</template>
```
::

::u-page-section
---
title: Already have an archive?
description: Add title and description search to an existing list. Keep application filters, article paths and feed identifiers through an upgrade.
links:
  - label: Adapt an archive
    to: /docs/archive
    trailingIcon: i-lucide-arrow-right
---
::
