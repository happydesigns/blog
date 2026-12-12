import { computed, toValue } from "vue";
import { queryCollection, useAsyncData, useRoute } from "#imports";
import { getBlogPostCategories } from "../../../core";
import { readPublicBlogPost } from "../../utils/publication.js";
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
    const byPath = query.path(path.value);
    const post = preview.value ? await byPath.first() : await readPublicBlogPost(byPath, section.value);
    if (!post)
      return null;
    const authors = await resolveBlogAuthors([post], section.value.features.authors && section.value.features.authors.collection);
    const categoryKey = section.value.features.taxonomy ? getBlogPostCategories(post)[0] : void 0;
    const categoryOptions = categoryKey && section.value.features.taxonomy ? section.value.features.taxonomy.categories[categoryKey] : void 0;
    const resolved = {
      ...post,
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
