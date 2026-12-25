# Roadmap

This roadmap sequences expected work; it is not a compatibility promise.
Normative MCP Description semantics remain owned by the specification
repository.

## Current direction

- Stable MCP Description `0.9.1` support is the active baseline for validator,
  core, and compare releases.
- Intermediate candidates remain immutable historical package behavior; they are
  not new format defaults.
- Retire candidate selectors one at a time, after stable publication and
  historical package provenance are verified.

### Iteration 0.9.1-RC.2 retirement

Retire only `0.9.1-rc.2` in this iteration. Keep `0.9.0-rc.3`, `0.8.0`, and all
other remaining selectors unchanged.

- [ ] Verify stable `0.15.0` validator and `0.14.0` core packages are published,
      and that `validator-v0.15.0` and `v0.14.0` preserve the immutable RC.2
      runtime and fixtures for consumers that need historical behavior.
- [ ] Establish a green baseline with `npm ci` and `npm run check`.
- [ ] Change only the RC.2 lifecycle to `retired` while preserving its YAML
      identity tombstone and exact specification tag, schema URI, and digest.
- [ ] Remove RC.2 runtime and fixture snapshots together, after confirming both
      complete trees are committed and available in release history.
- [ ] Remove RC.2 from validator and core public selectors, declarations,
      package allowlists, standalone generation, support matrices, and tests.
- [ ] Update READMEs, package changelogs, migration guidance, and
      `MIGRATING-0.15.md` to direct exact historical users to the earlier
      immutable package releases.
- [ ] Regenerate selector configuration, standalone bundles, declarations, and
      snapshot integrity; verify browser, strict-CSP, tarball, and consumer
      checks.
- [ ] Prepare breaking pre-1.0 releases only after explicit maintainer approval:
      validator `0.16.0` and core `0.15.0`, then publish validator before core.

Stop the iteration for missing publication provenance, an uncleared baseline,
any retained snapshot hash change, tarball or declaration regressions, or an
unexplained browser/standalone/core failure.

## Upcoming

- Decide whether and how to classify input-schema changes using a reviewed
  compatibility policy; structural changes remain explicitly unclassified until
  that decision.
- Verify npm trusted publishing for compare, test CLI parity across
  representative changes and rules, and review package contents.
- Adopt the released compare package in `mcpcontract` and the Observatoire.
- Adopt shared operations in Inspector where they replace duplicated semantics.

## Long-term boundaries

- Keep file, stream, network, capture, generation, and deployed-server access
  outside `@mcpdesc/core`.
- Add later immutable snapshots only through an explicit support decision that
  covers every selector-sensitive operation and updates the exhaustive contract.
- Retire selector implementations one at a time after stable publication,
  migration guidance, and historical package provenance are available.
- Preserve stable `1.0` API commitments until the maintained format and public
  package contracts justify that commitment.
