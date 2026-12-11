import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import process from 'node:process';

const packageJson = JSON.parse(
  fs.readFileSync(new URL('../package.json', import.meta.url), 'utf8'),
);
const changelog = fs.readFileSync(
  new URL('../CHANGELOG.md', import.meta.url),
  'utf8',
);
if (!changelog.includes(`## [${packageJson.version}] - `)) {
  throw new Error(
    `CHANGELOG.md has no dated ${packageJson.version} release section`,
  );
}

const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
const output = execFileSync(
  npm,
  ['pack', '--dry-run', '--json', '--ignore-scripts'],
  {
    cwd: new URL('..', import.meta.url),
    encoding: 'utf8',
  },
);
const packResults = JSON.parse(output);
const pack = Array.isArray(packResults)
  ? packResults[0]
  : packResults[packageJson.name];
if (!pack || !Array.isArray(pack.files)) {
  throw new Error(`Unexpected npm pack JSON output for ${packageJson.name}`);
}
const actual = pack.files.map((file) => file.path).sort();

const expected = [
  'CHANGELOG.md',
  'LICENSE',
  'MCP-SCHEMAS-LICENSE',
  'MCP-SCHEMAS.md',
  'MODIFICATIONS.md',
  'NOTICE',
  'ORIGIN.md',
  'README.md',
  'dist/components.d.ts',
  'dist/components.js',
  'dist/components.js.map',
  'dist/conversion.d.ts',
  'dist/conversion.js',
  'dist/conversion.js.map',
  'dist/document-ordering.d.ts',
  'dist/document-ordering.js',
  'dist/document-ordering.js.map',
  'dist/documents.d.ts',
  'dist/documents.js',
  'dist/documents.js.map',
  'dist/mcp-schemas/2024-11-05/schema.json',
  'dist/mcp-schemas/2025-03-26/schema.json',
  'dist/mcp-schemas/2025-06-18/schema.json',
  'dist/mcp-schemas/2025-11-25/schema.json',
  'dist/mcp-schemas/2026-07-28/schema.json',
  'dist/index.d.ts',
  'dist/index.js',
  'dist/index.js.map',
  'dist/model.d.ts',
  'dist/model.js',
  'dist/model.js.map',
  'dist/normalized-yaml.d.ts',
  'dist/normalized-yaml.js',
  'dist/normalized-yaml.js.map',
  'dist/migration.d.ts',
  'dist/migration.js',
  'dist/migration.js.map',
  'dist/merge.d.ts',
  'dist/merge.js',
  'dist/merge.js.map',
  'dist/projection.d.ts',
  'dist/projection.js',
  'dist/projection.js.map',
  'dist/selection.d.ts',
  'dist/selection.js',
  'dist/selection.js.map',
  'dist/snapshot.d.ts',
  'dist/snapshot.js',
  'dist/snapshot.js.map',
  'package.json',
].sort();

if (JSON.stringify(actual) !== JSON.stringify(expected)) {
  throw new Error(`Unexpected package contents:\n${actual.join('\n')}`);
}

console.log(
  `Package tarball passed (${pack.files.length} files, ${pack.size} bytes).`,
);
