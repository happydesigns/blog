# Changelog

## 0.1.0 (unreleased)

- Provide configurable Nuxt Content sections with optional pages, RSS and Atom.
- Apply one publication policy to lists, adjacent posts, direct links and feeds.
  Preserve release times and sort equal dates by ascending path.
- Keep omitted flags public in the standard schema. Explicit null and stored
  NULL flags require `includeNullPublished: true`. Review legacy data and
  rebuild Content from source when upgrading from an earlier Git checkout.
- Test the packaged module and both public subpaths in a separate Nuxt app.
