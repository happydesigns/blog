const defaultLabels = {
  all: "All",
  empty: "No posts found.",
  previous: "Previous",
  next: "Next"
};
function defineBlogConfig(config) {
  return config;
}
function normalizeBasePath(path) {
  const trimmed = path.trim();
  if (!trimmed)
    return "/";
  const withLeadingSlash = trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
  const normalized = withLeadingSlash.replace(/\/{2,}/g, "/").replace(/\/$/, "");
  return normalized || "/";
}
function normalizeRoute(path, fallback) {
  if (path === false)
    return false;
  return normalizeBasePath(path ?? fallback);
}
function normalizeBlogConfig(options = {}) {
  const inputSections = options.sections && Object.keys(options.sections).length > 0 ? options.sections : { blog: { collection: "blog", basePath: "/blog" } };
  const sections = {};
  const registeredRoutes = /* @__PURE__ */ new Map();
  for (const [key, input] of Object.entries(inputSections)) {
    if (!/^[a-z][a-z0-9-]*$/i.test(key))
      throw new Error(`[happydesigns/blog] Invalid section key "${key}".`);
    if (!input.collection?.trim())
      throw new Error(`[happydesigns/blog] Section "${key}" needs a collection.`);
    const basePath = normalizeBasePath(input.basePath ?? `/${key}`);
    const routesDisabled = input.routes === false;
    let routeInput = {};
    if (input.routes)
      routeInput = input.routes;
    const routes = {
      index: routesDisabled ? false : normalizeRoute(routeInput?.index, basePath),
      post: routesDisabled ? false : normalizeRoute(routeInput?.post, `${basePath}/[...slug]`),
      category: routesDisabled ? false : normalizeRoute(routeInput?.category, `${basePath}/category/:category`),
      tag: routesDisabled ? false : normalizeRoute(routeInput?.tag, `${basePath}/tag/:tag`),
      author: routesDisabled ? false : normalizeRoute(routeInput?.author, `${basePath}/author/:author`)
    };
    const syndicationInput = input.features?.syndication !== void 0 ? input.features.syndication : input.feed;
    const syndication = syndicationInput === false ? false : {
      ...syndicationInput,
      rss: normalizeRoute(syndicationInput?.rss, `${basePath}/rss.xml`),
      atom: normalizeRoute(syndicationInput?.atom, `${basePath}/atom.xml`)
    };
    const authors = input.features?.authors !== void 0 ? input.features.authors : input.authors ?? false;
    const taxonomyInput = input.features?.taxonomy !== void 0 ? input.features.taxonomy : { categories: input.categories };
    const taxonomy = taxonomyInput === false ? false : { categories: taxonomyInput.categories ?? {} };
    const previewImages = input.features?.list?.previewImages ?? input.showPreviewImages ?? true;
    for (const [routeKind, route] of Object.entries({ ...routes, rss: syndication && syndication.rss, atom: syndication && syndication.atom })) {
      if (!route)
        continue;
      const owner = registeredRoutes.get(route);
      if (owner)
        throw new Error(`[happydesigns/blog] Route "${route}" is used by both ${owner} and ${key}.${routeKind}.`);
      registeredRoutes.set(route, `${key}.${routeKind}`);
    }
    sections[key] = {
      key,
      collection: input.collection,
      basePath,
      title: input.title ?? key.charAt(0).toUpperCase() + key.slice(1),
      description: input.description,
      locale: input.locale ?? "en",
      itemsPerPage: input.itemsPerPage ?? 12,
      includeNullPublished: input.includeNullPublished === true,
      sort: {
        field: input.sort?.field ?? "date",
        direction: input.sort?.direction ?? "DESC"
      },
      labels: { ...defaultLabels, ...input.labels },
      features: {
        list: { previewImages },
        authors,
        taxonomy,
        syndication
      },
      routes
    };
  }
  return { sections };
}
const releasePattern = /^(\d{4}-\d{2}-\d{2})(?:T(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d{1,3})?)?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d))?$/;
function parseBlogReleaseTime(value) {
  if (value == null)
    return "missing";
  if (value instanceof Date)
    return Number.isFinite(value.getTime()) ? value.getTime() : "invalid";
  if (typeof value !== "string")
    return "invalid";
  const day = releasePattern.exec(value)?.[1];
  if (!day)
    return "invalid";
  const midnight = new Date(day);
  if (!Number.isFinite(midnight.getTime()) || !midnight.toISOString().startsWith(day))
    return "invalid";
  const timestamp = value === day ? midnight.getTime() : Date.parse(value);
  return Number.isFinite(timestamp) ? timestamp : "invalid";
}
function isBlogPostVisible(post, now = /* @__PURE__ */ new Date(), { includeNullPublished = false } = {}) {
  const published = post.published === null ? includeNullPublished === true : post.published === void 0 || post.published === true;
  if (!published)
    return false;
  if (post.status != null && post.status !== "published" && post.status !== "scheduled")
    return false;
  const publishAt = parseBlogReleaseTime(post.publishedAt);
  if (publishAt === "missing")
    return post.status !== "scheduled";
  return publishAt !== "invalid" && publishAt <= now.getTime();
}
function getBlogPostCategories(post) {
  return [.../* @__PURE__ */ new Set([
    ...post.category ? [post.category] : [],
    ...post.categories ?? []
  ])];
}
function paginateBlogItems(items, requestedPage, requestedItemsPerPage) {
  const itemsPerPage = Number.isFinite(requestedItemsPerPage) ? Math.max(1, Math.floor(requestedItemsPerPage)) : 1;
  const total = items.length;
  const pageCount = Math.ceil(total / itemsPerPage);
  const normalizedPage = Number.isFinite(requestedPage) ? Math.max(1, Math.floor(requestedPage)) : 1;
  const page = pageCount > 0 ? Math.min(normalizedPage, pageCount) : 1;
  const start = (page - 1) * itemsPerPage;
  return {
    items: items.slice(start, start + itemsPerPage),
    page,
    pageCount,
    total
  };
}
function joinBlogUrl(base, path) {
  return `${base.replace(/\/$/, "")}/${path.replace(/^\//, "")}`;
}

export { defineBlogConfig, getBlogPostCategories, isBlogPostVisible, joinBlogUrl, normalizeBasePath, normalizeBlogConfig, paginateBlogItems, parseBlogReleaseTime };
