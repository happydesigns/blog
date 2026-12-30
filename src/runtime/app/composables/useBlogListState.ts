import type { Ref } from 'vue'
import { computed, onMounted, ref, watch } from 'vue'
import { navigateTo, useRoute } from '#imports'
import { buildBlogListQuery, readBlogPage, readBlogQueryValue } from '../utils/blogListQuery'

export interface UseBlogListStateOptions {
  allLabel: Ref<string>
  fixedCategory?: Ref<string | undefined>
}

export function useBlogListState({ allLabel, fixedCategory }: UseBlogListStateOptions) {
  const route = useRoute()
  const routeCategory = () => readBlogQueryValue(route.query.category)
  const page = ref(readBlogPage(route.query.page))
  const selectedCategory = ref(fixedCategory?.value ?? routeCategory() ?? allLabel.value)
  // URL fragments are only available after hydration.
  const mounted = ref(false)
  onMounted(() => {
    mounted.value = true
  })

  watch(() => fixedCategory?.value, (value) => {
    if (value)
      selectedCategory.value = value
  })

  watch(() => route.query, () => {
    page.value = readBlogPage(route.query.page)
    if (!fixedCategory?.value)
      selectedCategory.value = routeCategory() ?? allLabel.value
  })

  function queryForPage(targetPage: number, { resetPage = false, search }: { resetPage?: boolean, search?: string } = {}) {
    return buildBlogListQuery(route.query, {
      page: targetPage,
      selectedCategory: selectedCategory.value,
      allLabel: allLabel.value,
      fixedCategory: fixedCategory?.value,
      resetPage,
      search,
    })
  }

  function linkForPage(targetPage: number) {
    return { query: queryForPage(targetPage), hash: mounted.value ? route.hash : '' }
  }

  async function updateQuery({ resetPage = false, replace = false } = {}) {
    await navigateTo({ query: queryForPage(page.value, { resetPage }), hash: route.hash }, { replace })
  }

  const search = computed({
    get: () => readBlogQueryValue(route.query.q) ?? '',
    set(value: string) {
      const query = queryForPage(1, { search: value })
      // Preserve a paginated starting point, then replace consecutive edits.
      const replace = page.value === 1 && Boolean(route.query.q && value)
      void navigateTo({ query, hash: route.hash }, { replace })
    },
  })

  return { page, selectedCategory, search, queryForPage, linkForPage, updateQuery }
}
