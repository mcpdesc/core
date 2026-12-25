# Migrating to `@mcpdesc/validator` 0.15

Validator 0.15 adopts the stable MCP Description `0.9.1` snapshot as the default
for `mcpdesc: "0.9.1"`. It remains compatible with the maintained 0.8.0 revision
and stable 0.9.0 selectors.

## Default change

Unpinned 0.9.1 documents now resolve to `0.9.1` instead of
`0.9.1-rc.2`:

```js
const result = validateMcpDescription({
  mcpdesc: '0.9.1',
  info: { name: 'example', version: '1.0.0' }
});

console.log(result.selector); // "0.9.1"
console.log(result.defaulted); // true
```

A declared stable `0.9.1` `$schema` identity follows the configured default.
When exact historical behavior matters, pin an exact selector.

## Deprecated selector

`0.9.1-rc.2` remains available only as a deprecated exact pin in the 0.15
release line:

```js
validateMcpDescription(document, { selector: '0.9.1-rc.2' });
```

Migrating to stable 0.9.1 does not alter the document format version. Update
schema identities from the RC.2 URI to the stable URI:

```text
https://mcpdesc.org/schema/mcp-description/0.9.1-rc.2.json
-> https://mcpdesc.org/schema/mcp-description/0.9.1.json
```

Revalidate documents after changing defaults or schema identities. Diagnostic
paths, counts, rule attribution, and validity may differ between the candidate
and stable snapshots.

## Core and compare

Use `@mcpdesc/core@0.14.0` or later and `@mcpdesc/compare@0.2.0` or later for
stable 0.9.1 operations. Core pins `@mcpdesc/validator@0.15.0` in that release
line.

Stable 0.9.1 preserves the existing `0.9.1` primitive-list completeness and
observation-context rules. Applications comparing observations should continue
to treat authorization context and capture time as external document context.

## Retired candidates

Do not rely on `0.9.1-draft.1` or `0.9.1-rc.1`. They are not part of the current
validator runtime. Applications requiring exact historical validation must use
the earlier immutable package release that shipped that selector.

## Stability policy

- Stable and revision selectors are maintained public implementations.
- Release-candidate and draft selectors are historical candidates, not format
  defaults.
- Exact pins preserve behavior only within the package release that ships the
  snapshot.
- A later retired selector must be migrated to its stable replacement or an
  older package release.
