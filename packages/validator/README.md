# @mcpdesc/validator

[![npm](https://img.shields.io/npm/v/@mcpdesc/validator.svg)](https://www.npmjs.com/package/@mcpdesc/validator)
[![mcpdesc: 0.9](https://img.shields.io/badge/mcpdesc-0.9-blue.svg)](https://mcpdesc.org)
[![Node.js: 22, 24, 26](https://img.shields.io/badge/Node.js-22%20%7C%2024%20%7C%2026-brightgreen.svg)](https://nodejs.org/)
[![License: Apache-2.0](https://img.shields.io/badge/License-Apache_2.0-blue.svg)](https://github.com/mcpdesc/core/blob/main/LICENSE)

Validate [MCP Description](https://mcpdesc.org) documents. Tested for MCP
Description v0.8 and stable v0.9.0 and v0.9.1. Validator `0.15.0` imports the
tagged stable `0.9.1` snapshot as the default for format `0.9.1`. `$schema`
remains optional for 0.9.1 documents.

The validator:

- checks document structure against the MCP Description JSON Schema;
- applies semantic rules that JSON Schema cannot express, such as protocol
  revision applicability, security scheme references, and tool example
  conformance;
- returns deterministic errors and warnings, each with a path into the
  document; and
- runs synchronously and offline in Node.js 22, 24, and 26 and in browsers, including pages
  with a strict Content Security Policy.

It validates description documents, not live MCP servers or protocol messages.
TypeScript consumers require 5.9.2 or newer. See the
[support policy](https://github.com/mcpdesc/core/blob/main/docs/support-policy.md)
for browser coverage and version details.

## Install

```bash
npm install @mcpdesc/validator
```

Install this release explicitly with
`npm install @mcpdesc/validator@0.15.0`.

Upgrading from 0.12.x? See the
[0.13.0 migration guide](https://github.com/mcpdesc/core/blob/main/packages/validator/MIGRATING-0.13.md).
Upgrading from 0.13.x? See the
[0.14.0 migration guide](https://github.com/mcpdesc/core/blob/main/packages/validator/MIGRATING-0.14.md).
Upgrading from 0.14.x? See the
[0.15.0 migration guide](https://github.com/mcpdesc/core/blob/main/packages/validator/MIGRATING-0.15.md).

## Quick start

```js
import { validateMcpDescription } from '@mcpdesc/validator';

const result = validateMcpDescription(document); // a parsed JavaScript value

if (result.valid) {
  console.log('Valid');
}
for (const { severity, path, message } of result.diagnostics) {
  console.log(`${severity} at ${path.join('.') || '(root)'}: ${message}`);
}
```

The validator accepts an already parsed value. To read JSON or YAML text, use
`parseMcpDescriptionSource` from
[`@mcpdesc/core/documents`](https://www.npmjs.com/package/@mcpdesc/core) or any
JSON/YAML parser.

## Understanding results

```ts
interface McpDescriptionValidationResult {
  valid: boolean; // false when at least one diagnostic is an error
  selector: string | null; // the validation rules used, or null if none applied
  defaulted: boolean; // true when the selector came from the document's format version
  diagnostics: Array<{
    code?: string; // producer-defined category
    severity: 'error' | 'warning';
    message?: string; // human-readable explanation
    path: Array<string | number>; // location, for example ['tools', 0, 'inputSchema']
    rule?: string; // registered rule, for example 'mcp.meta.key-format'
    protocolVersions?: string[]; // revisions the finding concerns, when applicable
    detail?: McpDescriptionDiagnosticDetail; // factual explanation for 0.9 schema findings
    relatedLocations?: McpDescriptionRelatedLocation[]; // component definition locations
  }>;
  results?: Array<{
    rule: string;
    protocolVersion?: string;
    status: 'passed' | 'failed' | 'warning' | 'not-applicable' | 'not-evaluated' | 'delegated';
    reason?: 'earlier-stage-failed' | 'not-implemented' | 'operation';
  }>;
  /** @deprecated Use `selector`. */
  specification: string | null;
}

interface McpDescriptionDiagnosticDetail {
  kind: string; // extensible; render recognized kinds and fall back for unknown kinds
  member?: string;
  members?: string[];
  allowedValues?: unknown[];
  allowedMembers?: string[];
  allowedMemberPatterns?: string[];
  expectedTypes?: string[];
  keyword?: string;
  limit?: number | string;
  selector?: { member: string; value: unknown };
}

interface McpDescriptionRelatedLocation {
  path: Array<string | number>;
  relation: 'component-definition';
}

interface McpDescriptionDiagnosticExplanation {
  kind: 'unexpected-property';
  property: string;
  discriminator: { property: 'type'; value: string };
  suggestedProperty?: string;
}
```

- **Errors** make a document invalid.
- **Warnings** leave it valid but point out risks, such as deprecated features
  or checks that could not be completed offline.
- Paths are relative to the source document. In 0.9.0, a missing member points
  to its enclosing object and names the absent member in `detail.member`;
  unexpected members point to the member that exists in the source.
- Diagnostics are deterministic: the same document and selector always produce
  the same results.
- 0.9.0 diagnostics include factual `detail` for schema-derived findings.
  `detail.kind` is extensible: render known kinds and fall back to `message`
  when the kind is unknown or detail is absent. Findings reached through a
  `$componentRef` use the reference site as `path` and add a related
  `component-definition` location.
- 0.9.0 diagnostics identify the specification `rule` they report and use result
  format `1.4.0`. Treat `not-applicable` and `not-evaluated` as unconfirmed, not
  passed. The retained 0.8 selectors keep their four-field diagnostic output.

## Choosing validation rules

A **selector** names one exact, immutable set of validation rules. Normally you
do not pass one: the validator reads the document's `mcpdesc` format version and
uses the default selector chosen for it.

| Selector             | Status                   | Use                                      |
| -------------------- | ------------------------ | ---------------------------------------- |
| `0.8.0-rev.20261021` | Default for `0.8.0`      | Current rules for MCP Description 0.8.   |
| `0.8.0`              | Deprecated, pin only     | Original 0.8.0 rules.                    |
| `0.9.0`              | Default for `0.9.0`      | Stable MCP Description 0.9.0 rules.      |
| `0.9.0-rc.3`         | Deprecated, pin only    | MCP Description 0.9 Release Candidate 3. |
| `0.9.1`              | Default for `0.9.1`     | Stable MCP Description 0.9.1 rules.     |
| `0.9.1-rc.2`         | Deprecated, pin only    | MCP Description 0.9.1 RC.2 rules.       |

Pin a selector when results must stay identical across upgrades, for example in
CI:

```js
validateMcpDescription(document, { selector: '0.8.0-rev.20261021' });
```

`mcpdesc: "0.9.0"` defaults to stable `0.9.0`, with or without `$schema`.
Stable 0.9.0 uses guarded union schemas and returns structured, source-aware
diagnostics. The deprecated RC.3 selector remains available for exact
reproduction; earlier selectors are available from their historical package
releases.

`mcpdesc: "0.9.1"` defaults to RC.2, with or without `$schema`. Use an explicit
`selector` only when a workflow needs to pin exact validation rules. RC.1 is
retired; use validator `0.15.0-rc.2` to reproduce its behavior. RC.2 rejects
Tool interaction examples that contradict `elicitations: []`. Filters for
`mcpdesc.example.members` must recognize `mcpdesc.primitive-example.members`
and `mcpdesc.completion-example.members` for RC.2 results.

```js
validateMcpDescription(document, { selector: '0.9.0-rc.3' });
```

For consumers that want a recognized `$schema` identity to select its exact
shipped snapshot, opt in per call:

```js
validateMcpDescription(document, { schemaPolicyIfPresent: true });
```

By default, the configured format selector remains in use. A recognized schema
identity for an unavailable selector returns `unsupported-selector`; set
`fallbackIfSelectorIsUnknown: true` together with `schemaPolicyIfPresent: true`
to use the configured default instead. Unknown, ambiguous, or contradictory
schema identities remain errors. Neither option changes package defaults, and
explicit `selector` pins take precedence.

A document whose format version has no default, such as an unknown future
version, is reported as invalid with `unsupported-format-version`; the validator
never falls back to older rules. Passing an unsupported selector throws a
`RangeError`. Earlier drafts and release candidates are available from older
package releases.

To find out which selector a document would use, without validating it:

```js
import { resolveMcpDescriptionSpecification } from '@mcpdesc/validator';

const resolution = resolveMcpDescriptionSpecification(document);
if (resolution.status === 'resolved') {
  console.log(resolution.selector, resolution.defaulted, resolution.schemaUri);
} else {
  console.error(resolution.diagnostics); // e.g. contradictory $schema and mcpdesc
}
```

The format version comes from `mcpdesc`. A `$schema` value must agree with it.
By default, recognized schema URIs do not pin a particular selector; use
`schemaPolicyIfPresent` to opt into schema-based selection or `options.selector`
for an exact pin.

## Browser and strict CSP use

| Import                          | Strict CSP (no `unsafe-eval`) | Notes                                        |
| ------------------------------- | ----------------------------- | -------------------------------------------- |
| `@mcpdesc/validator`            | No                            | Fastest; compiles schemas at runtime.        |
| `@mcpdesc/validator/browser`    | Yes                           | Precompiled schemas; recommended for browsers. |
| `@mcpdesc/validator/standalone` | Yes                           | Same as `/browser`; kept for compatibility.  |

```js
import { validateMcpDescription } from '@mcpdesc/validator/browser';
```

All entry points have the same API and produce the same results. The CSP-safe
entries are larger and slower: they precompile the MCP Description schemas and
interpret schemas embedded in documents, such as tool input schemas, instead of
compiling them. Choose the entry point explicitly; the package does not switch
implementations automatically.

## Resolve component references

```js
import { resolveMcpDescriptionComponentReferences } from '@mcpdesc/validator';

const { document: resolved, provenance, diagnostics } =
  resolveMcpDescriptionComponentReferences(document, { specification: '0.8.0-rev.20261021' });
```

Each `$componentRef` is replaced by a copy of its target, and `provenance`
maps each authored reference path to its final component path. For validated,
non-mutating resolution with an `ok` result, use
[`@mcpdesc/core`](https://www.npmjs.com/package/@mcpdesc/core).

## Support metadata

The package also exports frozen metadata:

| Export                      | Contents                                                     |
| --------------------------- | ------------------------------------------------------------ |
| `supportedSpecifications`   | Supported selectors.                                         |
| `deprecatedSpecifications`  | Supported selectors that are deprecated.                     |
| `defaultSpecifications`     | Default selector for each format version.                    |
| `supportedProtocolVersions` | MCP protocol revisions the supported selectors understand.   |
| `specificationProvenance`   | Each selector's source tag, schema URI, and schema SHA-256.  |
| `mcpExtensionCatalogue`     | Known official MCP extension identifiers and their source.   |
| `mcpExtensionMaturity()`    | Classifies an extension identifier.                          |

Names containing "specification" are historical; they list or describe
selectors.

## Troubleshooting

| Symptom                                       | Cause and fix                                                                                                    |
| --------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| `unsupported-format-version`                  | The document's `mcpdesc` has no supported rules. Check the value, or use a package release supporting it.        |
| `contradictory-format-version` or `-snapshot-identity` | `$schema`, `mcpdesc`, or the requested selector disagree. Make them consistent.                        |
| Error importing the package in a browser      | The page blocks `eval`. Import `@mcpdesc/validator/browser`.                                                    |
| Warning about an unresolved external reference | External `$ref` targets are never fetched. The reference is kept and that part is not validated.               |

## More information

- [Changelog](https://github.com/mcpdesc/core/blob/main/packages/validator/CHANGELOG.md)
- [Terminology guide](https://github.com/mcpdesc/core/blob/main/docs/validator-terminology.md):
  format versions, selectors, schema URIs, and protocol revisions
- [MCP Description specification](https://github.com/mcpdesc/mcpdesc-specification)
- [Contributing](https://github.com/mcpdesc/core/blob/main/CONTRIBUTING.md) and
  [maintainer guide](https://github.com/mcpdesc/core/blob/main/docs/validator-maintainer-guide.md)
- [Issues](https://github.com/mcpdesc/core/issues)

## License

[Apache-2.0](https://github.com/mcpdesc/core/blob/main/LICENSE)
