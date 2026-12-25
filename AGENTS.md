# AGENTS.md - MCP Description tooling and validation

## Mission

Maintain small, deterministic MCP Description operations and executable
validation without creating a second source of normative specification text.

## Starting a work session

- Work from this repository, not from a consumer or specification repository.
- Read `README.md`, `CHANGELOG.md`, the relevant package changelog, and
  `ROADMAP.md` before selecting work.
- Inspect the current branch and worktree before editing; do not assume roadmap
  items have been approved or started.
- Confirm the next milestone with the maintainer when it requires publication, a
  new public operation, a cross-repository integration, or a package-boundary
  decision.
- Record repository structure, maintainer workflow, development script, and
  release infrastructure changes in the root `CHANGELOG.md`. Record published
  behavior and package-content changes in the owning package changelog. Keep
  `ROADMAP.md` synchronized with delivered behavior and approved sequencing.

## Ownership boundaries

- The MCP Description specification repository owns normative text, canonical
  schemas, mutable draft fixtures, and candidate semantic validation used while
  developing a snapshot.
- This repository owns executable tooling packages, immutable validator
  snapshots, frozen package-test fixtures, and their public APIs.
- `@mcpdesc/validator` is the executable conformance authority. Core operations
  must consume it rather than duplicate its schema or semantic rules.
- Do not copy validator semantic rules into core operations.
- Keep file access, network access, capture, and generation outside the pure
  core package. Pure source parsing and serialization may live in core when they
  do not read files or streams and remain browser-compatible.

## Snapshot discipline

- Require exact immutable snapshot selectors.
- Do not infer a draft selector from a format version alone. Unpinned documents
  use configured defaults. The `0.9.0` default is frozen to stable `0.9.0`; the
  `0.9.1` default follows approved RC snapshots until final `0.9.1` is adopted,
  then remains frozen to that release.
- Do not change behavior captured for a published selector silently.
- Import a new selector only from approved specification artifacts. Review and
  freeze the exact schema, semantic implementation, and fixtures owned by the
  validator package. Upstream tags and commits are informational provenance;
  never require a sibling specification checkout in routine CI.
- Existing non-retired directories under `packages/validator/src/snapshots/` and
  `packages/validator/test/snapshots/` are immutable. Add sibling selectors.
- Runtime and package support is an explicit lifecycle decision. Retiring a
  selector removes it from registries, declarations, generated bundles, and
  package contents. After confirming its complete source and fixtures are
  committed to repository history, remove both retired snapshot directories from
  `HEAD`, retain its identity metadata in `config/selectors.yaml`, and direct
  consumers to the older immutable package release. Preserve retired trees in
  validator release tags when the release sequence provides one.
- A maintainer may approve an additive tooling-metadata correction to a
  published snapshot implementation only when its schema, conformance results,
  diagnostics, and frozen fixtures remain unchanged. Record each exception in
  `snapshot-integrity.json` and the validator changelog.
- Keep npm versions, format versions, snapshot selectors, schema identities, and
  MCP protocol revisions separate.
- Non-normative specification changelogs, FAQs, guides, governance, and release
  prose may evolve without a validator or core release when package-owned
  schema, behavior, and fixtures remain unchanged.

## New snapshot adoption

- Treat adding a validator selector or extending `SupportedCoreSpecification` as
  an impact review across every selector-sensitive public core operation:
  projection, merge, declaration selection, migration, and component reference
  resolution.
- Update the operation-by-selector matrix in `packages/core/README.md` and the
  exhaustive contract in `packages/core/test/specification-support.test.ts`.
  Every operation must be marked supported or intentionally unsupported with a
  concrete reason; do not leave an implicit gap.
- For each supported operation, add an exact-selector behavior test and cover
  its exports and types in the browser and isolated-consumer checks where
  applicable. For each unsupported operation, assert its deterministic failure.
- Review root and package documentation, changelogs, roadmap status, package
  contents, and public declarations before describing core as supporting the new
  snapshot.
- When a core operation depends on snapshot-owned validator behavior, resolve
  any result-contract differences explicitly before widening its selector type.

## Validation

Before preparing or publishing a release, run both test suites:

```bash
npm run test
npm run check
```

`npm run test` is the aggregate package test suite, including core, validator,
and compare tests. `npm run check` is the full repository gate and includes
those tests plus formatting, typechecking, builds, browser checks, package
contents, README examples, and installed-consumer checks. Do not prepare or
publish a release with failing test output; fix stale fixtures or tests first.

Validator changes must preserve the default, browser, and standalone entry
points, the Node.js support policy, deterministic diagnostics, offline behavior,
and strict-CSP checks. See `packages/validator/AGENTS.md` for package-specific
rules. Projection changes must validate their source and result and include
focused tests for protocol scopes, omission, input immutability, and browser
bundling.

## AI disclosure

Pull requests containing AI-assisted content must disclose the tool and extent
of assistance. The human author remains accountable for the result.
