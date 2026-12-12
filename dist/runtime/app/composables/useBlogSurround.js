import { computed, toValue } from "vue";
import { queryCollection, useAsyncData, useRoute } from "#imports";
import { readPublicBlogPosts } from "../../utils/publication.js";
import { useBlogSection } from "./useBlogSection.js";
function toSurroundLink(post) {
  if (!post)
    return null;
  return {
    path: post.path,
    title: post.title,
    description: post.description
  };
}
export function useBlogSurround(options = {}) {
  const route = useRoute();
  const { key: sectionKey, section } = useBlogSection(options.section);
  const path = computed(() => toValue(options.path) ?? route.path);
  const asyncKey = computed(() => `happydesigns-blog:${sectionKey.value}:surround:${path.value}`);
  return useAsyncData(asyncKey, async () => {
    const currentSection = section.value;
    const query = queryCollection(currentSection.collection);
    const index = query.select("path", "title", "description", "published", "status", "publishedAt");
    const visiblePosts = await readPublicBlogPosts(index, currentSection);
    const currentIndex = visiblePosts.findIndex((post) => post.path === path.value);
    if (currentIndex === -1)
      return [null, null];
    return [
      toSurroundLink(visiblePosts[currentIndex - 1]),
      toSurroundLink(visiblePosts[currentIndex + 1])
    ];
  });
}
