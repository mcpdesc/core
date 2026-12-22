# MCP Description tooling - AI context

## Architecture

- `packages/core` owns pure MCP Description transformations and source
  operations.
- `packages/validator` owns executable conformance, immutable snapshots, and
  frozen validator fixtures.
- another repo: `mcpdesc/mcpdesc-specification` owns normative text, canonical
  schemas, mutable draft fixtures, and candidate semantics.

## Decision Rules

- For normative behavior changes, update and approve the specification
  repository before importing a new validator selector.
- For validator behavior, use exact immutable selectors and add sibling
  snapshots; never modify a published selector.
- Treat upstream specification tags and commits as informational provenance.
  Validator package integrity is defined by its embedded schema, runtime, frozen
  fixtures, package integrity, and immutable package release.
- A maintainer-approved additive tooling-metadata correction may modify a
  published snapshot implementation only when schemas, conformance behavior,
  diagnostics, and fixtures remain unchanged and the integrity exception is
  recorded explicitly.
- For core validation, import `@mcpdesc/validator/standalone` or `/browser`
  where strict CSP is required.
- For releases, use `v<version>` for core, `validator-v<version>` for validator,
  and `compare-v<version>` for compare.
- Before editing, read the nearest `AGENTS.md`; validator-specific rules live in
  `packages/validator/AGENTS.md`.

## Constraints

- Never duplicate validator semantic rules in core operations.
- The root primitive-list completeness assertion introduced in 0.9.1 means a
  present list, including an empty list, is complete for its described surface
  and applicable protocol versions; omission makes no list assertion. An
  observation describes its authorization context and capture time, not other
  contexts or later server state. Observed lists require a completed,
  sufficiently consistent listing, including all pages, or another reliable
  source. Context is external to the document and must be considered when
  merging or comparing.
- Resolve unpinned documents only through configured format defaults, never by
  sorting selectors. Drafts are never defaults; the `0.9.0` default is frozen to
  stable `0.9.0`, while the `0.9.1` default advances through approved RC
  snapshots until it is frozen to stable `0.9.1`.
- Keep published operations deterministic, browser-safe, offline, and free of
  file or network access.
- Preserve the supported Node.js LTS lines and strict-CSP entry points; see
  `docs/support-policy.md`.
- Treat core snapshot support as operation-specific. Adding a selector requires
  an explicit disposition for every selector-sensitive public operation and an
  updated exhaustive support-contract test.
- Treat snapshot retention as an explicit lifecycle decision. Retired selectors
  leave current registries, declarations, bundles, tarballs, and snapshot trees
  only after their complete source and fixtures are committed to repository
  history; preserve them in validator release tags when available. Keep their
  identity metadata in selector configuration and direct consumers to the older
  immutable package release.

## Documentation Delineation

- Operational setup and commands belong in `AGENTS.md` or package README files.
- Always-on architectural decisions belong here.
- Snapshot intake procedure belongs in the `validator-snapshot-intake` skill.
