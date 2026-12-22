# @mcpdesc/compare

Offline, directional comparison of parsed MCP Description documents. This
package is independent of `@mcpdesc/core` releases and depends on core for
validation, effective-view selection, and component reference resolution. It is
not a conformance checker for live MCP servers.

```js
import { classifyChanges, compareDescriptions } from '@mcpdesc/compare';

const result = await compareDescriptions({
  from: { document: before, protocolVersion: '2025-11-25', label: 'Before' },
  to: { document: after, protocolVersion: '2026-07-28', label: 'After' },
});

if (result.ok) {
  const analysis = classifyChanges({ diff: result.diff });
  // Use result.diff for structure, analysis.changes for named rule outcomes.
} else {
  // Show result.diagnostics; a failed comparison has no diff.
}
```

## Selection and coverage

- Supports format `0.8.0` with selector `0.8.0-rev.20261021`, stable `0.9.0`
  with selector `0.9.0`, and `0.9.1` with selector `0.9.1-rc.2` by default.
  `$schema` is optional for 0.9.1 documents. `supportedSelectors` and
  `supportedProtocolVersions` expose the supported sets. The pinned core
  validator checks whether a protocol is valid for each document. Choose a view
  explicitly on each multi-version input; a single declared view needs no flag.
  For retired `0.9.1-rc.1` behavior, use compare `0.2.0-rc.2`.
- Accepts parsed JSON-compatible data, not YAML strings or paths. It validates
  the source and selected view, resolves same-document component references
  offline, and does not migrate or modify inputs. Embedded JSON Schema `$ref`
  values are data, not fetched or dereferenced. Labels are inert strings.
- Comparison ignores object-key order and keeps array order unless the existing
  comparison treats a field as a set (such as parameter enum membership).
  `normalize: 'sorted'` is accepted and is the default. Declaration collections
  are compared by identity rather than array position.
- For 0.9.1 inputs, absent primitive lists are unknown, not empty, on both
  sides. A difference in known-list presence produces an unclassified
  `primitive-list-presence-changed` record with boolean `from` and `to` values.
  Individual declarations are compared only when both lists are known.
  List-presence records count as modified in category statistics. To avoid
  inferring capabilities from unknown data, capability comparisons are omitted
  unless both effective views contain explicit capabilities. These records and
  this conservative behavior also apply to cross-format comparisons.
- When either input uses RC.2, matching primitive declarations report an
  unclassified `elicitation-presence-changed` record for transitions between
  `omitted`, `empty`, and `populated`. These states are not compatibility
  judgments, and changes within populated lists are not compared. No record is
  inferred when a root list is unknown.
- When comparing observations, differences may reflect authorization context or
  capture time rather than server drift. The documents do not establish that the
  observation contexts are comparable.
- This is a **described-surface comparison**, not a complete document or JSON
  Schema diff. It starts from the CLI's tool, resource, resource template,
  prompt, server-info, and capability comparisons and adds tool annotations. It
  does not compare transports, Info icons, arbitrary extensions, recorded CORS
  or session behavior, all example fields, or every JSON Schema keyword. No
  differences means no changes in the supported fields, not that the documents
  are identical or their servers are compatible.
- Input-schema comparison preserves the CLI's top-level parameter change types
  and also reports other changed schema content, including nested constraints
  such as `minimum` or `maxLength`. Nested objects are traversed; changed arrays
  are reported as whole values. This is structural comparison, not a JSON Schema
  compatibility proof, and may also report annotation changes. Changes to root
  `required` entries without a corresponding declared property are not reported.
  Selected protocol versions are metadata, not emitted as protocol version
  changes. Rename detection is not implemented.

## Results and CLI parity

`result.diff` keeps the CLI structural layout (`schemaVersion`, `metadata`,
`comparison`, `changes`, `statistics`). The `file` fields are display labels.
The enclosing result records the engine version and effective selections. Change
IDs derive from category, change type, legacy display path, and a collision
ordinal. The display path is not a JSON Pointer. Absent before or after values
are omitted where the CLI would omit them. No timestamps are generated.

`classifyChanges` uses the shipped built-in rule snapshot. Results record the
catalog ID, YAML catalog version and SHA-256 of the source catalog. Rule IDs are
category, change type and match ordinal within that type, interpreted against
that catalog identity. A `no-rule` result is not a pass. The separate
`cliAnalysis` field keeps the CLI breaking-output shape and its legacy fallback
heuristic for consumers who need it. Neither a rule nor that heuristic predicts
live server behavior, entitlements, or whether any particular client will work.
Custom rule catalogs and the CLI's strict catalog are not supported.

The embedded CLI catalog has no rule for `input-schema-constraint-changed`.
These records return `no-rule` even when a constraint becomes stricter. The
separate `cliAnalysis` uses a generic fallback that marks such changes breaking,
including changes that loosen a constraint; do not treat it as a schema
compatibility assessment.

The built-in catalog also has no rule for `elicitation-presence-changed`; the
separate CLI fallback is not an elicitation compatibility assessment.

CLI parity applies to overlapping fields. For different selections, project each
side with `mcpcontract project --view effective --protocol-version VERSION`,
normalize each with `mcpcontract normalize --key-order sorted`, then run `diff`
without a shared protocol flag and `breaking` with the built-in catalog. Compare
semantic changes and their rule outcomes rather than paths used as labels or CLI
UUIDs. The package additionally resolves components and reports annotations and
input-schema changes beyond the CLI's current coverage.

## Runtime and provenance

Apache-2.0. Node.js 22, 24, and 26 and browser engines via the same ESM export;
bundle it for browser use. TypeScript consumers require 5.9.2 or newer. See the
[support policy](https://github.com/mcpdesc/core/blob/main/docs/support-policy.md)
for browser coverage and version details. Run comparison inside a Web Worker and
terminate the worker to cancel. There is no network, telemetry, runtime code
generation, or document logging at comparison time. Validation and normalization
traverse and copy documents; there is no fixed library size limit. Consumers
should cap input sizes, set a worker timeout, and render all text as untrusted
data.

The worker bundle includes core and its offline validator snapshots. To repeat
the Chromium, Firefox, or WebKit check from the workspace root, install that
engine with `npx playwright-core install <engine>`, then run
`MCPDESC_BROWSER=<engine> npm run test:browser --workspace @mcpdesc/compare`.
The default engine is Chromium; `CHROMIUM_PATH` can select an existing binary.

This package includes code and built-in rules derived from Cisco Open
`mcptoolkit-contract` commit `60952763809fbbfd1dfff996d0d8ab17bd944dc9`,
licensed under Apache-2.0. The comparison modules were adapted for deterministic
browser execution, independently selected inputs, and explicit matched-rule
status. The `mcpdesc/core` project maintains this package; upstream copyrights
remain intact. See [NOTICE](NOTICE) and [CHANGELOG.md](CHANGELOG.md).
