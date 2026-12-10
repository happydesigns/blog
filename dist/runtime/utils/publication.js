import { isBlogPostVisible } from "../../core";
export function publicBlogQuery(query) {
  return query.orWhere((group) => group.where("published", "IN", [1, "true"]).where("published", "IS NULL"));
}
export function orderedPublicBlogQuery(query, sort) {
  const result = publicBlogQuery(query).order(sort.field, sort.direction);
  return sort.field === "path" ? result : result.order("path", "ASC");
}
export function matchesBlogSchedule({ status, publishedAt }) {
  return isBlogPostVisible({ status, publishedAt });
}
