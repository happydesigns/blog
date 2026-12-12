import { isBlogPostVisible, parseBlogReleaseTime } from "../../core";
function candidates(query, section) {
  const published = [1, "true"];
  if (section.includeNullPublished !== true)
    return query.where("published", "IN", published);
  return query.orWhere((group) => group.where("published", "IN", published).where("published", "IS NULL"));
}
function visiblePost(row, section, now) {
  const post = row.published === false || row.published === void 0 ? { ...row, published: null } : row;
  return isBlogPostVisible(post, now, section) ? post : null;
}
export async function readPublicBlogPost(query, section, now = /* @__PURE__ */ new Date()) {
  const row = await candidates(query, section).first();
  return row && visiblePost(row, section, now);
}
export async function readPublicBlogPosts(query, section, now = /* @__PURE__ */ new Date()) {
  const { field, direction } = section.sort;
  const result = candidates(query, section);
  if (field !== "publishedAt")
    result.order(field, direction);
  if (field !== "path")
    result.order("path", "ASC");
  const posts = (await result.all()).map((row) => visiblePost(row, section, now)).filter((post) => post !== null);
  if (field !== "publishedAt")
    return posts;
  return posts.map((post) => {
    const time = parseBlogReleaseTime(post.publishedAt);
    return { post, time: typeof time === "number" ? time : Number.NEGATIVE_INFINITY };
  }).sort((a, b) => {
    if (a.time === b.time)
      return 0;
    return direction === "ASC" ? a.time - b.time : b.time - a.time;
  }).map(({ post }) => post);
}
