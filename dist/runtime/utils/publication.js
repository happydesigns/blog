import { isBlogPostVisible } from "../../core";
export function publicBlogQuery(query, section) {
  if (!section.includeNullPublished)
    return query.where("published", "IN", [1, "true"]);
  return query.orWhere((group) => group.where("published", "IN", [1, "true"]).where("published", "IS NULL"));
}
export function orderedPublicBlogQuery(query, section) {
  const { sort } = section;
  const result = publicBlogQuery(query, section).order(sort.field, sort.direction);
  return sort.field === "path" ? result : result.order("path", "ASC");
}
export function matchesBlogSchedule({ status, publishedAt }) {
  return isBlogPostVisible({ status, publishedAt });
}
