import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import {
  classifyChanges,
  compareDescriptions,
  supportedSelectors,
} from '@mcpdesc/compare';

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

test('defaults 0.9.1 to stable and compares descriptions without schema pins', async () => {
  const document = {
    mcpdesc: '0.9.1',
    info: { name: 'stable-test', version: '1.0.0' },
    protocolVersions: ['2025-11-25'],
    tools: [],
  };
  const changed = structuredClone(document);
  changed.tools.push({ name: 'added', inputSchema: { type: 'object' } });
  const selector = '0.9.1-rc.2';
  assert.ok(supportedSelectors.includes(selector));
  const result = await compareDescriptions({
    from: { document, selector },
    to: { document: changed, selector },
  });
  assert.equal(result.ok, true, JSON.stringify(result.diagnostics));
  assert.equal(result.from.selector, selector);
  assert.ok(
    result.diff.changes.some((change) => change.changeType === 'tool-added'),
  );

  const unpinned = await compare(document, document);
  assert.equal(unpinned.ok, true, JSON.stringify(unpinned.diagnostics));
  assert.equal(unpinned.from.selector, selector);
  const mismatch = await compareDescriptions({
    from: { document, selector: '0.9.0' },
    to: { document, selector },
  });
  assert.equal(mismatch.ok, false);
  assert.equal(mismatch.diagnostics[0].code, 'selector-format-mismatch');
  const retired = await compareDescriptions({
    from: { document, selector: '0.9.1-rc.1' },
    to: { document, selector },
  });
  assert.equal(retired.ok, false);
  assert.equal(retired.diagnostics[0].code, 'unsupported-selector');
  const withSchema = {
    ...document,
    $schema: 'https://mcpdesc.org/schema/mcp-description/0.9.1-rc.2.json',
  };
  const schemaResult = await compare(withSchema, document);
  assert.equal(schemaResult.ok, true, JSON.stringify(schemaResult.diagnostics));
  const invalid = await compareDescriptions({
    from: { document: { ...document, tools: 'invalid' }, selector },
    to: { document, selector },
  });
  assert.equal(invalid.ok, false);
  assert.ok(
    invalid.diagnostics.some(
      ({ side, severity }) => side === 'from' && severity === 'error',
    ),
  );
});

test('preserves unknown versus known primitive lists for RC.2 comparisons', async () => {
  const document = {
    mcpdesc: '0.9.1',
    info: { name: 'rc2-test', version: '1.0.0' },
    protocolVersions: ['2025-11-25'],
  };
  const known = {
    ...document,
    tools: [{ name: 'known', inputSchema: { type: 'object' } }],
    prompts: [],
    resources: [],
    resourceTemplates: [],
  };
  const selector = '0.9.1-rc.2';
  const compareRc2 = (from, to) =>
    compareDescriptions({
      from: { document: from, selector },
      to: { document: to, selector },
    });
  const result = await compareRc2(document, known);
  assert.equal(result.ok, true, JSON.stringify(result.diagnostics));
  assert.deepEqual(
    result.diff.changes
      .filter(({ category }) => category !== 'serverInfo')
      .map(({ changeType, path, from, to }) => ({
        changeType,
        path,
        from,
        to,
      })),
    ['tools', 'prompts', 'resources', 'resourceTemplates'].map((path) => ({
      changeType: 'primitive-list-presence-changed',
      path,
      from: false,
      to: true,
    })),
  );
  assert.ok(
    classifyChanges({ diff: result.diff }).changes.filter(
      ({ status }) => status === 'no-rule',
    ).length >= 4,
  );
  assert.ok(
    !result.diff.changes.some(
      ({ changeType }) => changeType === 'capability-added',
    ),
  );
  assert.deepEqual(result.diff.metadata.new.capabilities, ['tools']);
  const reverse = await compareRc2(known, document);
  assert.ok(
    reverse.diff.changes.some(
      ({ changeType, from, to }) =>
        changeType === 'primitive-list-presence-changed' &&
        from === true &&
        to === false,
    ),
  );
  assert.deepEqual(result, await compareRc2(document, known));

  const stable = { ...document, mcpdesc: '0.9.0' };
  const crossFormat = await compareDescriptions({
    from: { document: stable },
    to: { document: known, selector },
  });
  assert.equal(crossFormat.ok, true, JSON.stringify(crossFormat.diagnostics));
  assert.ok(
    crossFormat.diff.changes.some(
      ({ changeType, path }) =>
        changeType === 'primitive-list-presence-changed' && path === 'tools',
    ),
  );
  assert.ok(
    !crossFormat.diff.changes.some(
      ({ changeType }) =>
        changeType === 'tool-added' || changeType === 'capability-added',
    ),
  );

  const scoped = {
    ...document,
    protocolVersions: ['2025-11-25', '2026-07-28'],
    tools: [
      {
        name: 'later',
        inputSchema: { type: 'object' },
        protocolVersions: ['2026-07-28'],
      },
    ],
  };
  const projected = await compareDescriptions({
    from: { document, selector },
    to: { document: scoped, selector, protocolVersion: '2025-11-25' },
  });
  assert.equal(projected.ok, true, JSON.stringify(projected.diagnostics));
  assert.ok(
    projected.diff.changes.some(
      ({ changeType, path }) =>
        changeType === 'primitive-list-presence-changed' && path === 'tools',
    ),
  );
});

test('reports elicitation presence for matching primitive identities without classifying it', async () => {
  const document = {
    mcpdesc: '0.9.1',
    info: { name: 'presence-test', version: '1.0.0' },
    protocolVersions: ['2025-11-25'],
    tools: [{ name: 'tool', inputSchema: { type: 'object' } }],
    prompts: [{ name: 'prompt' }],
    resources: [{ name: 'resource', uri: 'file:///resource' }],
    resourceTemplates: [{ name: 'template', uriTemplate: 'file:///{name}' }],
  };
  const empty = structuredClone(document);
  const populated = structuredClone(document);
  const categories = ['tools', 'prompts', 'resources', 'resourceTemplates'];
  for (const category of categories) {
    empty[category][0].elicitations = [];
    populated[category][0].elicitations = [
      {
        name: 'approval',
        mode: 'form',
        message: 'Approve?',
        requestedSchema: { type: 'object', properties: {} },
      },
    ];
  }
  const original = JSON.stringify([document, empty, populated]);
  for (const [before, after, from, to] of [
    [document, empty, 'omitted', 'empty'],
    [empty, document, 'empty', 'omitted'],
    [empty, populated, 'empty', 'populated'],
    [populated, empty, 'populated', 'empty'],
  ]) {
    const result = await compare(before, after);
    assert.equal(result.ok, true, JSON.stringify(result.diagnostics));
    const changes = result.diff.changes.filter(
      ({ changeType }) => changeType === 'elicitation-presence-changed',
    );
    assert.deepEqual(
      changes.map(({ category }) => category),
      categories,
    );
    assert.ok(
      changes.every((change) => change.from === from && change.to === to),
    );
    assert.ok(
      categories.every(
        (category) => result.diff.statistics[category].modified === 1,
      ),
    );
    const classification = classifyChanges({ diff: result.diff });
    assert.ok(
      classification.changes.every(({ status }) => status === 'no-rule'),
    );
    assert.deepEqual(result, await compare(before, after));
  }
  const unknown = { ...document };
  delete unknown.tools;
  const unknownResult = await compare(unknown, empty);
  assert.equal(unknownResult.ok, true);
  assert.ok(
    !unknownResult.diff.changes.some(
      ({ category, changeType }) =>
        category === 'tools' && changeType === 'elicitation-presence-changed',
    ),
  );
  const stable = { ...document, mcpdesc: '0.9.0' };
  const mixed = await compare(stable, empty);
  assert.equal(mixed.ok, true, JSON.stringify(mixed.diagnostics));
  assert.equal(
    mixed.diff.changes.filter(
      ({ changeType }) => changeType === 'elicitation-presence-changed',
    ).length,
    4,
  );
  const scoped = structuredClone(populated);
  scoped.protocolVersions.push('2026-07-28');
  for (const category of categories) {
    scoped[category][0].elicitations[0].protocolVersions = ['2026-07-28'];
  }
  const filtered = await compareDescriptions({
    from: { document },
    to: { document: scoped, protocolVersion: '2025-11-25' },
  });
  assert.equal(filtered.ok, true, JSON.stringify(filtered.diagnostics));
  assert.ok(
    !filtered.diff.changes.some(
      ({ changeType }) => changeType === 'elicitation-presence-changed',
    ),
  );
  assert.equal(JSON.stringify([document, empty, populated]), original);
});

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
