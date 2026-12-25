# Changelog

## Unreleased

- Adopted stable `0.9.1` as the default selector for format `0.9.1` and pinned
  core `0.14.0`.

- Clarified that differences between observations may reflect their contexts or
  capture times rather than server drift.

## 0.2.0 (2026-12-25)

- Adopted stable MCP Description `0.9.1` as the default selector.
- Pinned `@mcpdesc/core` to `0.14.0`.

## 0.2.0-rc.3 (2026-12-20)

Prepared for `next`; publication is pending.

- **Breaking:** limit supported Node.js lines to 22, 24, and 26 and document
  TypeScript 5.9.2 as the minimum consumer compiler.
- Adopted `0.9.1-rc.2`, retired RC.1, and pinned core `0.14.0-rc.3`.
- Report unclassified `elicitation-presence-changed` records for matching
  primitive declarations when their omitted, empty, or populated state changes.

## 0.2.0-rc.2 (2026-12-14)

Published to `next`.

- Pinned core `0.14.0-rc.2` and added `0.9.1-rc.1` as the default selector for
  format `0.9.1`; `$schema` is optional.
- For 0.9.1 comparisons, distinguish unknown primitive lists from known lists
  without inferring individual additions or removals. Report unclassified
  `primitive-list-presence-changed` records; compare capabilities only when
  explicitly present on both effective inputs.

## 0.1.0 (2026-11-30)

### CLI extraction and adaptations

Derived the differ, rules engine, and default rule catalog from Cisco Open
`mcptoolkit-contract` commit `60952763809fbbfd1dfff996d0d8ab17bd944dc9`. See
[NOTICE](NOTICE) for upstream attribution and source paths. This package is
maintained by the `mcpdesc/core` project; upstream copyrights remain intact.

- Exposed parsed-document comparison and classification as separate offline
  Node.js and browser APIs, without the CLI's filesystem, YAML, and command-line
  interfaces. Pinned the core dependency and supported stable 0.8.0 and 0.9.0
  selectors.
- Validated each input and selected effective view independently; resolved
  same-document component references through core before comparison and returned
  side-specific diagnostics without modifying the inputs.
- Replaced random CLI change IDs with deterministic category, change type,
  display path, and occurrence IDs; sorted object keys for comparison while
  preserving ordered arrays and the existing enum-set comparison. Corrected
  array-valued parameter type comparison and own-property lookup.
- Added tool annotation changes, retaining the CLI's structural diff shape and
  exposing effective selections and engine version separately. The document
  adapter does not report recorded CORS or session observations.
- Embedded the parsed default rule catalog instead of loading YAML from disk;
  exposed catalog identity, version and source digest, matched rule IDs, and
  explicit `no-rule` results. Retained the CLI-shaped analysis and its fallback
  heuristic separately; custom rule catalogs are not exposed.

### Subsequent compare changes

- Detect previously unreported tool input-schema changes, including nested
  constraints, as `input-schema-constraint-changed` records with their display
  paths and before/after values. Nested objects are traversed; arrays are
  reported as whole values. Existing top-level parameter change types remain
  unchanged. These structural changes have no built-in classification rule;
  `no-rule` does not mean compatible, and CLI fallback results are heuristic.
- Added Node and strict-CSP browser-worker coverage for nested schema changes,
  and covered additions, removals, boolean schemas, array values, direction,
  deterministic output, and preservation of existing top-level change types.
