<script setup lang="ts">
import { useRoute } from '#imports'

defineOptions({ name: 'LegacyNewsEntry' })
const route = useRoute()
</script>

<template>
  <HBlogPostPage
    section="legacy"
    :path="`/news/${route.params.slug}`"
  />
</template>
