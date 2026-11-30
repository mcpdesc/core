import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { classifyChanges, compareDescriptions } from '@mcpdesc/compare';

const fixture = JSON.parse(
  readFileSync(
    new URL(
      '../../validator/test/snapshots/0.8.0/fixtures/expected-valid/reusable-components.json',
      import.meta.url,
    ),
    'utf8',
  ),
);

const compare = (from, to) =>
  compareDescriptions({ from: { document: from }, to: { document: to } });

test('resolves local references, ignores object order, and does not mutate inputs', async () => {
  const inline = structuredClone(fixture);
  inline.tools[0].inputSchema = Object.fromEntries(
    Object.entries(inline.components.schemas.Input).reverse(),
  );
  const before = JSON.stringify(inline);
  const result = await compare(fixture, inline);
  assert.equal(result.ok, true, JSON.stringify(result.diagnostics));
  assert.deepEqual(result.diff.changes, []);
  assert.equal(JSON.stringify(inline), before);

  inline.tools[0].inputSchema = {
    $componentRef: 'https://example.org/components#Input',
  };
  const failure = await compare(fixture, inline);
  assert.equal(failure.ok, false);
  assert.ok(
    failure.diagnostics.some(
      (diagnostic) =>
        diagnostic.side === 'to' && diagnostic.severity === 'error',
    ),
  );
  assert.ok(!('diff' in failure));
});

test('retains direction, portable IDs, rule provenance and the CLI compatibility shape', async () => {
  const expanded = structuredClone(fixture);
  expanded.tools.push({ name: 'new-tool', inputSchema: { type: 'object' } });
  const result = await compare(fixture, expanded);
  assert.equal(result.ok, true, JSON.stringify(result.diagnostics));
  assert.equal(result.classification, 'not-evaluated');
  assert.deepEqual(
    result.diff.changes.map((change) => change.changeType),
    ['tool-added'],
  );
  assert.deepEqual(result, await compare(fixture, expanded));
  assert.deepEqual(result, JSON.parse(JSON.stringify(result)));

  const analysis = classifyChanges({ diff: result.diff });
  assert.equal(analysis.ok, true);
  assert.match(analysis.catalog.sha256, /^[a-f0-9]{64}$/);
  assert.equal(analysis.changes[0].ruleId, 'tools/tool-added/1');
  assert.equal(analysis.changes[0].breaking, false);
  assert.equal(analysis.cliAnalysis.summary.breakingChanges, 0);
  assert.deepEqual(analysis, JSON.parse(JSON.stringify(analysis)));
  const noRule = classifyChanges({
    diff: {
      ...result.diff,
      changes: [{ ...result.diff.changes[0], changeType: 'unmatched' }],
    },
  });
  assert.equal(noRule.changes[0].status, 'no-rule');
  assert.equal(
    classifyChanges({ diff: result.diff, rules: 'unsupported' }).ok,
    false,
  );
  const reverse = await compare(expanded, fixture);
  assert.equal(
    classifyChanges({ diff: reverse.diff }).changes[0].breaking,
    true,
  );
});

test('reports annotations without claiming there is a matching built-in rule', async () => {
  const updated = structuredClone(fixture);
  updated.tools[0].annotations = { readOnlyHint: true };
  const result = await compare(fixture, updated);
  assert.equal(result.ok, true, JSON.stringify(result.diagnostics));
  assert.equal(result.diff.changes[0].changeType, 'tool-annotations-changed');
  assert.deepEqual(result.diff.changes[0].to, { readOnlyHint: true });
  assert.equal(
    classifyChanges({ diff: result.diff }).changes[0].status,
    'no-rule',
  );
});

test('compares array-valued types and only own schema properties', async () => {
  const before = structuredClone(fixture);
  before.tools[0].inputSchema = {
    type: 'object',
    properties: { value: { type: ['string', 'null'] } },
  };
  const after = structuredClone(before);
  after.tools[0].inputSchema.properties.constructor = { type: 'string' };
  const result = await compare(before, after);
  assert.equal(result.ok, true, JSON.stringify(result.diagnostics));
  assert.deepEqual(
    result.diff.changes.map((change) => change.changeType),
    ['parameter-added'],
  );
});

test('reports nested input schema constraint changes without claiming compatibility', async () => {
  const before = structuredClone(fixture);
  before.tools[0].inputSchema = {
    type: 'object',
    properties: {
      user: {
        type: 'object',
        properties: { age: { type: 'integer', minimum: 0 } },
      },
    },
  };
  const after = structuredClone(before);
  after.tools[0].inputSchema.properties.user.properties.age.minimum = 18;

  const result = await compare(before, after);
  assert.equal(result.ok, true, JSON.stringify(result.diagnostics));
  assert.deepEqual(
    result.diff.changes.map(({ changeType, path, from, to }) => ({
      changeType,
      path,
      from,
      to,
    })),
    [
      {
        changeType: 'input-schema-constraint-changed',
        path: `tools[${before.tools[0].name}].inputSchema.properties.user.properties.age.minimum`,
        from: 0,
        to: 18,
      },
    ],
  );
  assert.equal(
    classifyChanges({ diff: result.diff }).changes[0].status,
    'no-rule',
  );
});

test('reports added and removed schema content and compares arrays as values', async () => {
  const before = structuredClone(fixture);
  delete before.tools[0].examples;
  before.tools[0].inputSchema = {
    type: 'object',
    properties: {
      user: {
        type: 'object',
        properties: {
          age: { type: 'integer', minimum: 0 },
          roles: { type: 'array', items: { enum: ['reader', 'writer'] } },
        },
      },
    },
  };
  const after = structuredClone(before);
  const user = after.tools[0].inputSchema.properties.user;
  delete user.properties.age.minimum;
  user.properties.age.maximum = 120;
  user.properties.roles.items.enum = ['reader'];
  user.properties.constructor = { type: 'string' };
  after.tools[0].inputSchema.additionalProperties = false;

  const result = await compare(before, after);
  assert.equal(result.ok, true, JSON.stringify(result.diagnostics));
  const changes = result.diff.changes;
  assert.equal(changes.length, 5);
  assert.ok(
    changes.every(
      ({ changeType }) => changeType === 'input-schema-constraint-changed',
    ),
  );
  assert.ok(
    changes.some(
      ({ path, from, to }) =>
        path.endsWith('.additionalProperties') &&
        from === undefined &&
        to === false,
    ),
  );
  assert.ok(
    changes.some(
      ({ path, from, to }) =>
        path.endsWith('.age.minimum') && from === 0 && to === undefined,
    ),
  );
  assert.ok(
    changes.some(
      ({ path, from, to }) =>
        path.endsWith('.age.maximum') && from === undefined && to === 120,
    ),
  );
  assert.ok(
    changes.some(
      ({ path, from, to }) =>
        path.endsWith('.roles.items.enum') &&
        from.length === 2 &&
        to.length === 1,
    ),
  );
  assert.ok(
    changes.some(
      ({ path, from, to }) =>
        path.endsWith('.properties.constructor') &&
        from === undefined &&
        to.type === 'string',
    ),
  );
  assert.ok(
    classifyChanges({ diff: result.diff }).changes.every(
      ({ status }) => status === 'no-rule',
    ),
  );
  assert.deepEqual(result, await compare(before, after));

  const reverse = await compare(after, before);
  assert.equal(reverse.ok, true, JSON.stringify(reverse.diagnostics));
  assert.ok(
    reverse.diff.changes.some(
      ({ path, from, to }) =>
        path.endsWith('.age.minimum') && from === undefined && to === 0,
    ),
  );
});

test('reports boolean parameter schema changes', async () => {
  const before = structuredClone(fixture);
  before.tools[0].inputSchema = {
    type: 'object',
    properties: { value: false },
  };
  const after = structuredClone(before);
  after.tools[0].inputSchema.properties.value = true;
  const result = await compare(before, after);
  assert.equal(result.ok, true, JSON.stringify(result.diagnostics));
  assert.deepEqual(
    result.diff.changes.map(({ changeType, from, to }) => ({
      changeType,
      from,
      to,
    })),
    [{ changeType: 'input-schema-constraint-changed', from: false, to: true }],
  );
});

test('preserves existing top-level change types without duplicate schema changes', async () => {
  const before = structuredClone(fixture);
  before.tools[0].inputSchema = {
    type: 'object',
    properties: { value: { type: 'string', description: 'old', minLength: 1 } },
  };
  const after = structuredClone(before);
  after.tools[0].inputSchema.properties.value = {
    minLength: 2,
    description: 'new',
    type: 'integer',
  };
  const result = await compare(before, after);
  assert.equal(result.ok, true, JSON.stringify(result.diagnostics));
  assert.deepEqual(
    result.diff.changes.map(({ changeType }) => changeType),
    [
      'input-schema-constraint-changed',
      'parameter-type-changed',
      'parameter-description-changed',
    ],
  );
});

test('requires explicit selection for multi-version inputs and validates each side independently', async () => {
  const document = {
    mcpdesc: '0.9.0',
    info: { name: 'comparison-test', version: '1.0.0' },
    protocolVersions: ['2025-11-25', '2026-07-28'],
    tools: [
      {
        name: 'later',
        inputSchema: { type: 'object' },
        protocolVersions: ['2026-07-28'],
      },
    ],
  };
  const ambiguous = await compare(document, document);
  assert.equal(ambiguous.ok, false);
  assert.deepEqual(
    ambiguous.diagnostics.map(({ side, code }) => [side, code]),
    [
      ['from', 'ambiguous-protocol-view'],
      ['to', 'ambiguous-protocol-view'],
    ],
  );
  const selected = await compareDescriptions({
    from: { document, protocolVersion: '2025-11-25', label: 'Baseline' },
    to: { document, protocolVersion: '2026-07-28' },
  });
  assert.equal(selected.ok, true, JSON.stringify(selected.diagnostics));
  assert.equal(selected.from.label, 'Baseline');
  assert.equal(selected.to.protocolVersion, '2026-07-28');
  assert.equal(selected.diff.statistics.tools.added, 1);
  const unsupported = await compareDescriptions({
    from: { document, protocolVersion: 'future' },
    to: { document, protocolVersion: '2026-07-28' },
  });
  assert.equal(unsupported.ok, false);
  assert.equal(unsupported.diagnostics[0].code, 'unsupported-protocol-view');
});
