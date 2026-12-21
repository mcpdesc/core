import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import YAML from 'yaml';

const workflow = YAML.parse(
  readFileSync(
    new URL('../.github/workflows/validate.yml', import.meta.url),
    'utf8',
  ),
);

test('Node engine ranges match the supported CI matrix', () => {
  const versions =
    workflow.jobs['validate-runtime'].strategy.matrix['node-version'];
  assert.deepEqual(versions, [22, 24, 26]);
  const expected = versions.map((version) => `^${version}.0.0`).join(' || ');
  for (const filename of [
    '../package.json',
    '../packages/validator/package.json',
    '../packages/core/package.json',
    '../packages/compare/package.json',
  ]) {
    const manifest = JSON.parse(
      readFileSync(new URL(filename, import.meta.url), 'utf8'),
    );
    assert.equal(manifest.engines.node, expected, filename);
  }
});

test('the aggregate check requires browser and TypeScript matrices', () => {
  assert.deepEqual(workflow.jobs['browser-runtime'].strategy.matrix.browser, [
    'chromium',
    'firefox',
    'webkit',
  ]);
  assert.deepEqual(
    workflow.jobs['typescript-consumer'].strategy.matrix.typescript,
    ['5.9.2', '6.0.3', 'latest'],
  );
  assert.deepEqual(workflow.jobs.validate.needs, [
    'validate-runtime',
    'browser-runtime',
    'typescript-consumer',
  ]);
});

test('release gates require the aggregate validation check', () => {
  for (const filename of [
    'publish.yml',
    'publish-validator.yml',
    'publish-compare.yml',
  ]) {
    const publish = YAML.parse(
      readFileSync(
        new URL(`../.github/workflows/${filename}`, import.meta.url),
        'utf8',
      ),
    );
    const step = publish.jobs.publish.steps.find(
      (candidate) => candidate.name === 'Verify required checks',
    );
    assert.ok(step, filename);
    for (const [count, expected] of [
      ['1', 0],
      ['0', 1],
    ]) {
      const result = spawnSync(
        'bash',
        [
          '-e',
          '-c',
          `
        git() { printf 'commit'; }
        gh() {
          case "$*" in
            *validator-node-20*) printf '0' ;;
            *validate*) printf '%s' "$CHECK_COUNT" ;;
            *) return 1 ;;
          esac
        }
        ${step.run}
      `,
        ],
        {
          env: {
            ...process.env,
            CHECK_COUNT: count,
            GITHUB_REPOSITORY: 'mcpdesc/core',
          },
        },
      );
      assert.equal(
        result.status,
        expected,
        `${filename}: check count ${count}`,
      );
    }
  }
  const release = readFileSync(
    new URL('./release.mjs', import.meta.url),
    'utf8',
  );
  assert.match(release, /for \(const name of \['validate'\]\)/);
  assert.doesNotMatch(release, /validator-node-20/);
});
