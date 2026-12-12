import { computed, toValue } from "vue";
import { queryCollection, useAsyncData, useRoute } from "#imports";
import { getBlogPostCategories } from "../../../core";
import { matchesBlogSchedule, publicBlogQuery } from "../../utils/publication.js";
import { useBlogSection } from "./useBlogSection.js";
import { resolveBlogAuthors } from "./useBlogPosts.js";
export function useBlogPost(options = {}) {
  const route = useRoute();
  const { key: sectionKey, section } = useBlogSection(options.section);
  const path = computed(() => toValue(options.path) ?? route.path);
  const preview = computed(() => toValue(options.preview) ?? false);
  const asyncKey = computed(() => `happydesigns-blog:${sectionKey.value}:post:${path.value}:${preview.value}`);
  return useAsyncData(asyncKey, async () => {
    const query = queryCollection(section.value.collection);
    const post = await (preview.value ? query : publicBlogQuery(query, section.value)).path(path.value).first();
    if (!post)
      return null;
    if (!preview.value && !matchesBlogSchedule(post))
      return null;
    const authors = await resolveBlogAuthors([post], section.value.features.authors && section.value.features.authors.collection);
    const categoryKey = section.value.features.taxonomy ? getBlogPostCategories(post)[0] : void 0;
    const categoryOptions = categoryKey && section.value.features.taxonomy ? section.value.features.taxonomy.categories[categoryKey] : void 0;
    const resolved = {
      ...post,
      published: !preview.value && post.published === false ? null : post.published,
      resolvedBadge: categoryKey ? {
        label: categoryOptions?.label ?? categoryKey,
        color: categoryOptions?.color ?? "primary",
        icon: categoryOptions?.icon
      } : void 0,
      resolvedAuthors: (post.authors ?? []).flatMap((username) => {
        const author = authors.get(username);
        return author ? [author] : [];
      })
    };
    return resolved;
  });
}
