# Runtime and TypeScript support policy

This policy applies to `@mcpdesc/validator`, `@mcpdesc/core`, and
`@mcpdesc/compare`. Package versions, Node.js versions, MCP Description
selectors, and TypeScript versions are independent.

## Node.js

The supported Node.js lines are **22, 24, and 26**. Each package declares
`^22.0.0 || ^24.0.0 || ^26.0.0` in its `engines` metadata. npm normally treats
this metadata as advisory unless engine enforcement is enabled. CI runs the full
repository check on the current patch release of each supported line; earlier
patch releases are not separately tested. Use an up-to-date patch release for
security fixes.

Support follows the
[Node.js release lifecycle](https://nodejs.org/en/about/previous-releases).
Review new LTS lines, test them, and add them to package metadata and CI before
claiming support. When a line reaches end of life, remove it in a subsequent
package release after maintainer review, with migration guidance. Do not infer
support solely from a version number or an untested future release.

Node.js 20 is no longer supported by the prepared packages. Consumers that
cannot upgrade may use the earlier validator `0.15.0-rc.2` release, which
declared Node.js 20 support and uses the older `0.9.1-rc.1` selector; Node.js 20
itself no longer receives upstream security fixes.

## Browsers

The browser target is the current Playwright-managed **Chromium, Firefox, and
WebKit engines**. CI runs a strict-CSP Web Worker parity check for
representative validator, core, and compare operations in all three engines, in
addition to bundle and no-runtime-code-generation checks. Playwright and its
browser builds are locked by the repository dependency lockfile and should be
updated as part of regular maintenance.

These are engine tests, not certification of every browser product, version,
operating system, or mobile device. Playwright WebKit is not Apple Safari, and
Playwright Chromium is not branded Chrome or Edge. Older browser versions and
mobile devices are not separately tested or guaranteed. Report compatibility
issues with the browser and version involved.

Packages are ESM and should be bundled for browser use. Browser environments
must provide the JavaScript and Web APIs used by the packages, including
`structuredClone` and `Object.hasOwn`; the packages do not install polyfills.
For validator use under strict Content Security Policy, import
`@mcpdesc/validator/browser` or `@mcpdesc/validator/standalone`, not the default
runtime entry point. The browser and standalone entries are behavior-identical.

## TypeScript consumers

The minimum supported stable consumer compiler is **TypeScript 5.9.2**. CI
compiles representative APIs and declarations from installed tarballs of all
three packages with TypeScript 5.9.2, TypeScript 6.0.3, and the latest stable
TypeScript. Both `NodeNext` and `bundler` module resolution are checked. The
latest-version check intentionally follows npm's `latest` tag; review the
intervening-major checks whenever a new major is released.

These checks do not exercise every compiler version or consumer configuration.
Older TypeScript versions and prereleases are not supported. TypeScript is a
development and consumer typechecking tool, not a runtime dependency of the
published libraries.

## Verification and release

The aggregate GitHub `validate` job requires the Node.js matrix, browser-engine
matrix, and TypeScript consumer matrix to pass. Package release preparation must
also follow [RELEASING.md](../RELEASING.md); this policy does not authorize
tagging or publication. Record support changes in the affected package
changelogs, update the package metadata and CI together, and retain previously
published releases unchanged.
