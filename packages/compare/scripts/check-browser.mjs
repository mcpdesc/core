// Verify compare worker parity under strict CSP, blocked network access,
// and RC.1 list-presence behavior.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { gzipSync } from 'node:zlib';
import { build } from 'esbuild';
import { chromium } from 'playwright-core';
import { classifyChanges, compareDescriptions } from '@mcpdesc/compare';

const bundle = await build({
  stdin: {
    contents: `import { compareDescriptions, classifyChanges } from '@mcpdesc/compare';
      self.onmessage = async ({ data }) => {
        const result = await compareDescriptions(data);
        const analysis = result.ok ? classifyChanges({ diff: result.diff }) : null;
        const blocked = await fetch('/network-probe').then(() => false, () => true);
        postMessage({ result, analysis, blocked });
      };`,
    resolveDir: new URL('..', import.meta.url).pathname,
  },
  bundle: true,
  minify: true,
  platform: 'browser',
  format: 'esm',
  write: false,
});
const worker = bundle.outputFiles[0].contents;
let probeCount = 0;
const server = createServer((request, response) => {
  response.setHeader(
    'Content-Security-Policy',
    "default-src 'none'; script-src 'self'; worker-src 'self'; connect-src 'none'",
  );
  if (request.url === '/worker.js') {
    response.setHeader('Content-Type', 'text/javascript');
    response.end(worker);
  } else if (request.url === '/') {
    response.setHeader('Content-Type', 'text/html');
    response.end('<!doctype html><title>Compare worker check</title>');
  } else {
    if (request.url === '/network-probe') probeCount++;
    response.writeHead(404).end();
  }
});
const document = JSON.parse(
  readFileSync(
    new URL(
      '../../validator/test/snapshots/0.8.0/fixtures/expected-valid/reusable-components.json',
      import.meta.url,
    ),
    'utf8',
  ),
);
document.components.schemas.Input.properties.user = {
  type: 'object',
  properties: { age: { type: 'integer', minimum: 0 } },
};
const target = structuredClone(document);
target.components.schemas.Input.properties.user.properties.age.minimum = 18;
target.tools.push({ name: 'browser-test', inputSchema: { type: 'object' } });
const input = { from: { document }, to: { document: target } };
const rc1 = {
  mcpdesc: '0.9.1',
  info: { name: 'browser-rc1', version: '1.0.0' },
  protocolVersions: ['2025-11-25'],
};
const rc1Input = {
  from: { document: rc1 },
  to: { document: { ...rc1, tools: [] } },
};
const result = await compareDescriptions(input);
assert.equal(result.ok, true, JSON.stringify(result.diagnostics));
const analysis = classifyChanges({ diff: result.diff });
assert.ok(
  result.diff.changes.some(
    (change) => change.changeType === 'input-schema-constraint-changed',
  ),
);
assert.ok(analysis.changes.some((change) => change.status === 'no-rule'));

await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
let browser;
try {
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH,
  });
  const page = await browser.newPage();
  await page.goto(`http://127.0.0.1:${server.address().port}/`);
  const actual = await page.evaluate(
    (data) =>
      new Promise((resolve, reject) => {
        const worker = new Worker('/worker.js', { type: 'module' });
        const timer = setTimeout(() => {
          worker.terminate();
          reject(new Error('Worker timed out'));
        }, 15_000);
        worker.onmessage = (event) => {
          clearTimeout(timer);
          worker.terminate();
          resolve(event.data);
        };
        worker.onerror = (error) => {
          clearTimeout(timer);
          worker.terminate();
          reject(new Error(error.message));
        };
        worker.postMessage(data);
      }),
    input,
  );
  assert.deepEqual(actual, { result, analysis, blocked: true });
  const rc1Result = await compareDescriptions(rc1Input);
  assert.equal(rc1Result.ok, true, JSON.stringify(rc1Result.diagnostics));
  assert.ok(
    rc1Result.diff.changes.some(
      ({ changeType }) => changeType === 'primitive-list-presence-changed',
    ),
  );
  const rc1Actual = await page.evaluate(
    (data) =>
      new Promise((resolve, reject) => {
        const worker = new Worker('/worker.js', { type: 'module' });
        const timer = setTimeout(() => {
          worker.terminate();
          reject(new Error('Worker timed out'));
        }, 15_000);
        worker.onmessage = (event) => {
          clearTimeout(timer);
          worker.terminate();
          resolve(event.data);
        };
        worker.onerror = (error) => {
          clearTimeout(timer);
          worker.terminate();
          reject(new Error(error.message));
        };
        worker.postMessage(data);
      }),
    rc1Input,
  );
  assert.deepEqual(rc1Actual, {
    result: rc1Result,
    analysis: classifyChanges({ diff: rc1Result.diff }),
    blocked: true,
  });
  assert.equal(probeCount, 0);
  console.log(
    `Chromium worker matches Node under strict CSP (${worker.byteLength} bytes minified; ${gzipSync(worker).byteLength} gzipped).`,
  );
} finally {
  await browser?.close();
  server.close();
}
