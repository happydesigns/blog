<script setup lang="ts">
import { ref } from 'vue'
import { useHead, useRuntimeConfig, useSeoMeta } from '#imports'
import { joinBlogUrl } from '../../../core'
import { useBlogSection } from '../composables/useBlogSection'

defineOptions({ name: 'HBlogIndexPage' })

const { section } = useBlogSection()
const { baseURL } = useRuntimeConfig().app
const atomAvailable = ref(false)

useSeoMeta({
  title: () => section.value.title,
  description: () => section.value.description,
})
useHead({
  link: () => {
    const feed = section.value.features.syndication
    if (!feed)
      return []
    return [
      ...(feed.rss ? [{ rel: 'alternate' as const, type: 'application/rss+xml', href: joinBlogUrl(baseURL, feed.rss), title: `${section.value.title} RSS` }] : []),
      ...(feed.atom && atomAvailable.value ? [{ rel: 'alternate' as const, type: 'application/atom+xml', href: joinBlogUrl(baseURL, feed.atom), title: `${section.value.title} Atom` }] : []),
    ]
  },
})
</script>

<template>
  <UContainer>
    <UPageHeader
      :title="section.title"
      :description="section.description"
    />
    <UPageBody>
      <HBlogList
        :section="section.key"
        @atom-available="atomAvailable = $event"
      />
    </UPageBody>
  </UContainer>
</template>
