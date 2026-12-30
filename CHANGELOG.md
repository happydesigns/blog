# Changelog

## 0.1.0 (unreleased)

- Document the installation and archive upgrade with an API reference checked
  against the TypeScript and Vue sources.
- Add opt-in, URL-backed title and description search before pagination.
  Reuse `createBlogSearch` with application-owned filters and load-more lists.
- Keep malformed release dates and quoted null statuses hidden when Nuxt
  Content converts text to SQL NULL. Rebuild cached Content from source.
- Preserve zoned `updatedAt` values in Content, article metadata and Atom.
  The feed uses the latest visible entry time. Rebuild Content from source
  when upgrading from date-only storage. Existing URLs, RSS publication
  dates and feed IDs remain stable.
- Use the configured article canonical for Open Graph URLs and image resolution.
- Localize section labels for German locales and preserve explicit overrides.
- Credit Atom entries from post authors or `features.syndication.author`.
  With no feed author, empty or partly uncredited archives omit Atom discovery
  and return 404 for Atom. Set an explicit public credit to keep the feed
  available. RSS is unaffected.
- Provide configurable Nuxt Content sections with optional pages, RSS and Atom.
- Respect the Nuxt app mount path in feed routing, discovery and fallback
  article URLs. Keep explicit canonical bases and their feed IDs unchanged.
- Apply one publication policy to lists, adjacent posts, direct links and feeds.
  Preserve release times and sort equal dates by ascending path.
- Keep omitted flags public in the standard schema. Explicit null and stored
  NULL flags require a per-section `includeNullPublished: true`. A shared
  collection stores the same values regardless of section settings. Rebuild
  Content from source when upgrading from an earlier Git checkout.
- Retain date-only UTC releases and default display-date ordering. Reject
  invalid dates, time values without a zone and sub-millisecond precision.
  Optional `publishedAt` ordering compares instants across UTC offsets.
- Prepare Nuxt types on a clean build and refuse to pack missing, empty or
  development-only module files or mismatched package metadata.
- Generate `dist/` during the build and ship it in the npm tarball. Direct
  Git consumers should keep their previous pin until switching to a built
  package.
- Stage the tarball and changelogen notes at the selected manifest version.
  `pnpm release` now prepares local files only.
- Test the packaged module and both public subpaths in a separate Nuxt app.
