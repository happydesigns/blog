# Contributing

Read `README.md` and `ARCHITECTURE.md` before making changes.

Keep changes focused and use Conventional Commits. Treat module options,
content schemas, routes, feeds, exports, components, composables, and status
semantics as public contracts. Add regression tests when any of them changes.

Prefer explicit types, meaningful errors, and small adapters. Do not add a
dependency when the current Nuxt stack or a small deterministic function solves
the problem. Never hardcode secrets, customer content, brand assets, or
deployment-specific endpoints.

Before review, run:

```bash
pnpm lint
pnpm typecheck
pnpm test
pnpm build
pnpm test:consumer
pnpm dev:build
```

Compare generated `dist` files with the Node version pinned in
`.github/workflows/ci.yml` and the pnpm version in `package.json`.

## Prepare a release

Start from a clean checkout with complete history and tags. Set the intended
version in `package.json` and put the matching user-facing notes first in
`CHANGELOG.md`. The initial version is already set to `0.1.0`. Rebuild and
review any changes to tracked `dist` before preparing a candidate.

```bash
pnpm install --frozen-lockfile
pnpm release:prepare
```

`pnpm release` is also preparation only. It runs `pnpm verify`, uses
changelogen at the manifest version, and writes draft notes and a tarball
under `reports/release/`. It leaves the version, history, tags and registry
untouched. Avoid `changelogen --release` on the preselected first version
because it bumps the version again.

Review the generated notes and install the exact tarball in a fresh app.
Check section links, direct article requests, RSS GUIDs and Atom IDs. Record
the Git SHA and artifact checksum. Before a separate authorized publication,
recheck CI, the registry version and package ownership, finalize the notes
and confirm the approved tag and tarball refer to the same reviewed commit.
Consumer deployment and data migration require their own acceptance checks.

