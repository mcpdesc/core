# Roadmap

This roadmap sequences expected work; it is not a compatibility promise.
Normative MCP Description semantics remain owned by the specification
repository.

## Description comparison

- [x] Add an independent `@mcpdesc/compare` workspace with an offline browser
      and Node API, effective-view selection, and built-in rules.
- [x] Review browser bundle cost and parity limits, and add npm publishing
      automation for compare.
- [x] Detect nested tool input-schema changes and record the CLI extraction and
      subsequent compare changes for provenance and possible backporting.
- [x] Adopt explicit `0.9.1-draft.1` comparison using the prepared core
      candidate, preserving unknown versus known primitive-list states.
- [ ] Decide whether and how to classify input-schema changes using a reviewed
      compatibility policy; structural changes remain explicitly unclassified.
- [ ] Verify npm trusted publishing for the next compare release, test CLI
      parity across representative changes and rules, and review its contents.
- [ ] Adopt the released package in `mcpcontract` and the Observatoire.

## 1. Establish the package

- [x] Land the initial repository baseline and enable required CI checks.
- [x] Review the `@mcpdesc/core@0.1.0` tarball and publish it to npm.
- [x] Make an explicit decision about the first Git tag.
- [x] Document the release process and package provenance before publishing.

## 2. Integrate initial consumers

- [x] Define a Node.js lifecycle, browser-engine, and TypeScript support policy
      and require corresponding CI checks across the three packages.
- [x] Integrate shared MCP Description operations into the `mcpcontract` CLI
      behind its existing parsing and file I/O boundaries.
- [x] Exercise the public packages in both Node.js and browser consumers through
      `mcpcontract` and `mcptoolkit-editor`.
- [x] Provide CSP-safe document and declaration-selection entry points for
      browser consumers.
- [x] Validate the initial `0.x` API through downstream integration feedback
      from `mcpcontract` and `mcptoolkit-editor`.

## 3. Add reusable semantic operations

- [x] Add identity-based declaration selection for focused document subsets.
- [x] Add pure JSON/YAML source parsing and deterministic serialization without
      host file or stream access.
- [x] Preserve object-key order by default in JSON/YAML serialization for editor
      and CLI workflows, with explicit sorted output available.
- [x] Explicitly enforce two-space indented YAML sequences in core serialization
      and mutable repository examples, preserving imported snapshot artifacts.
- [x] Add opt-in normalized YAML presentation using Section 15.9 of the RC.4
      candidate, independently selectable from preservation, sorted, and
      document ordering, without changing input parsing, validator selectors, or
      existing serialization defaults.
- [x] Align YAML input scalar recognition with the approved specification
      clarification: JSON null, boolean, and numeric recognition with string
      fallback, non-finite rejection, and normalized public-parser round trips,
      without changing immutable validator snapshots.
- [x] Add opt-in document-oriented serialization using the approved proposed
      Section 18 profile, with context-specific field sequences and explicit
      opaque boundaries, without changing validator conformance.
- [x] Make effective-view and native projection preservation guarantees explicit
      and add opt-in native document-oriented ordering using shared declaration
      sequences, without changing validation or selector support.
- [x] Add validated 0.7.0-to-Draft-4 migration with deterministic security
      scheme extraction and explicit source-validation responsibility.
- [x] Add exact MCP Description RC.1 snapshot support without changing Draft 4
      selector behavior.
- [x] Extend RC.1 migration with caller-selected protocol defaults and stable
      conversion reports without adding a built-in default.
- [x] Move `@mcpdesc/validator` maintenance and publication from the
      specification repository while preserving immutable snapshot behavior.
- [x] Define and implement deterministic Effective Protocol View merge behavior
      grounded in the RC.2 specification snapshot and conformance fixtures.
- [x] Add exact MCP Description RC.2 migration support from validated 0.7.0
      documents.
- [x] Adopt RC.3 with package-owned selector integrity and decouple
      non-normative specification documentation from validator releases.
- [x] Expose reusable-component resolution as a separate RC.1, RC.2, and RC.3
      pure operation with deterministic terminal-target provenance and existing
      unresolved-reference diagnostics.
- [x] Narrow current runtime and package support to RC.2 and RC.3, deprecate
      RC.2, preserving retired snapshot artifacts in repository history.
- [x] Adopt RC.4 across validation and supported core operations, advance the
      active transition window to RC.3 and RC.4, and support component reference
      resolution with terminal-target provenance.
- [x] Adopt stable 0.8.0 across validation and every selector-sensitive core
      operation, advance the active transition window to RC.4 and stable, and
      retire RC.3 from current package APIs and tarballs.
- [x] Add maintainer-configured default selectors, selector-first validation
      APIs, and generated YAML-backed validator configuration while preserving
      explicit selector pins and unsupported-format failures.
- [x] Import the issue #24 `0.8.0-rev.20261021` validator snapshot in
      `@mcpdesc/validator@0.13.0-rc.1`, make it the format default, and
      deprecate stable `0.8.0` while preserving explicit pins.
- [x] Review core adoption for `0.8.0-rev.20261021`: keep `@mcpdesc/core` on
      released validator `0.12.0` and do not widen selector-sensitive core
      operations during this validator-only RC.1 intake.
- [x] Prepare stable `@mcpdesc/validator@0.13.0` from the tested RC.1 behavior,
      including consumer migration guidance, without releasing `@mcpdesc/core`.
- [x] Adopt validator defaults in `@mcpdesc/core@0.12.0`: make selectors
      optional across selector-sensitive operations, support
      `0.8.0-rev.20261021`, and pin `@mcpdesc/validator@0.13.1`.
- [x] Integrate `0.9.0-draft.1` from specification PR #81, preserve its
      conformance and native-projection fixtures, and test the explicit selector
      across validator and supported core operations.
- [x] Add Draft 1 native MCP projection for individual declarations and ordered
      lists, with optional diagnostic rule identities and strict-CSP checks.
- [x] Integrate the published `v0.9.0-draft.2` selector, frozen fixtures, and
      native-projection fixtures without making a draft selector the default.
- [x] Implement the separate 0.8.0-to-0.9.0 conversion profile with explicit
      author-requested fixes and JSON Patch output; native projection remains a
      second explicit step. The profile and Proposal 0028 remain under review.
- [x] Publish validator `0.14.0-rc.2` then core `0.13.0-rc.2` on `next`.
- [x] Integrate the published `v0.9.0-draft.3` validator snapshot with frozen
      conformance, projection postcondition, and conversion fixtures.
- [x] Implement native MCP schema postcondition validation with deterministic
      failure diagnostics and no partial projected list results.
- [x] Integrate the immutable `0.9.0-draft.4` selector with validator
      conformance, result-format, conversion, and view/merge fixtures; adopt it
      across supported core operations without changing earlier selector merge
      behavior.
- [x] Adopt immutable specification `0.9.0-rc.1` across validator and supported
      core operations, including result format `1.3.0` and renamed identifiers,
      without changing earlier snapshots.
- [x] Make RC.1 the configured `0.9.0` default and have conversion follow it;
      advance through approved RC intakes and freeze to `0.9.0` at final
      release.
- [x] Import immutable RC.2 with conditional discriminated-union validation and
      frozen fixtures, then adopt it across supported validator and core
      operations as the `0.9.0` default without changing earlier selectors.
- [x] Add opt-in structured explanations for RC.2 transport member diagnostics
      while preserving the default diagnostic shape and snapshot conformance.
- [x] Publish validator `0.14.0-rc.5` and core `0.13.0-rc.5`.
- [x] Publish validator `0.14.0-rc.6` then core `0.13.0-rc.6` on `next`.
- [x] Adopt immutable specification RC.3 across validator and supported core
      operations, including result format `1.4.0`, source-aware diagnostics,
      related component locations, and the intentional response-object closure.
- [x] Add per-call validator schema selection and explicit fallback controls for
      downstream consumers without changing configured selector defaults.
- [x] Prepare validator `0.14.0-rc.8` followed by core `0.13.0-rc.7`, with
      consumer migration guidance and core pinned to the matching validator.
- [x] Retire older selectors from current validator and core support, retaining
      only `0.8.0-rev.20261021`, `0.8.0`, and `0.9.0-rc.3`; preserve selector
      tombstones and historical artifacts.
- [x] Publish validator `0.14.0-rc.8` then core `0.13.0-rc.7` on `next`.
- [x] Prepare validator `0.14.0-rc.9` followed by core `0.13.0-rc.8`, with
      retired-selector migration notes and core pinned to the matching
      validator.
- [x] Publish validator `0.14.0-rc.9` then core `0.13.0-rc.8` on `next`.
- [x] Prepare core `0.13.0-rc.9` with normalized YAML output and the approved
      input scalar-resolution contract, retaining validator `0.14.0-rc.9`.
- [x] Publish core `0.13.0-rc.9` on `next` after the reviewed PR merge and
      required CI pass.
- [x] Prepare core `0.13.0-rc.10` with opt-in sorted ordering for normalized
      YAML; keep validator `0.14.0-rc.9` unchanged.
- [x] Supersede the pending core `0.13.0-rc.10` publication with the approved
      stable releases for the final MCP Description 0.9.0 selector.
- [x] Import the tagged stable `0.9.0` snapshot, freeze it as the validator and
      core default, adopt it across supported core operations, and retain RC.3
      as deprecated for explicit reproducibility.
- [x] Import tagged `0.9.1-rc.1` across validator, supported core operations,
      and compare; make it the configured `0.9.1` default, preserve Proposal
      0038 list-presence semantics, and retire the unneeded draft.1 selector.
- [x] Implement the specification branch’s 0.9.0-to-0.9.1 conversion profile,
      preserving source root-list presence and validating against RC.1 by
      default without claiming to establish list completeness.
- [x] Prepare validator `0.15.0-rc.2`, core `0.14.0-rc.2`, and compare
      `0.2.0-rc.2` for `next`, with exact dependency pins.
- [x] Publish the RC.1-supporting validator, core, and compare candidates.
- [x] Import `0.9.1-rc.2`, retire RC.1, and adopt elicitation-presence and
      native projection changes across validator, core, and compare.
- [x] Prepare validator `0.15.0-rc.3`, core `0.14.0-rc.3`, and compare
      `0.2.0-rc.3` for `next` with exact dependency pins.
- [x] Publish stable `0.9.1` support in validator `0.15.0`, core `0.14.0`, and
      compare `0.2.0` after reviewed preparation and required CI pass.
- [x] Prepare validator `0.14.0` followed by core `0.13.0`, with core pinned to
      the exact validator version.
- [ ] Publish validator `0.14.0` then core `0.13.0` on `latest` after reviewed
      PR merge, required CI, and specification-tag verification.
- Add normalization or comparison operations only where multiple consumers
  demonstrate the same requirement.

Each operation should remain side-effect free, return structured diagnostics,
avoid mutating inputs, support browser bundling, and validate its result when a
normative schema applies.

## 4. Expand ecosystem adoption

- [x] Adopt shared operations in `mcptoolkit-editor` where they replace
      duplicated semantic logic.
- Adopt shared operations in Inspector where they replace duplicated semantic
  logic.
- Add later immutable MCP Description snapshots through an explicit active
  support decision. Record every selector-sensitive operation as supported or
  intentionally unsupported, retire selectors from current packages when their
  transition window closes, and keep the exhaustive support contract current.
- Revisit package boundaries as concrete parser, serialization, or capture
  requirements emerge; keep file and network access out of `@mcpdesc/core`.

## Deferred decisions

- Stable `1.0` API commitments while MCP Description 0.8 remains a community
  working draft.
- Network reference retrieval, filesystem or stream access, transport selection,
  runtime discovery, or deployed-server fidelity claims in the core package.
