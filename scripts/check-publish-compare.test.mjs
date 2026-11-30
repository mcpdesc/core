import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { parse } from 'yaml';

const workflow = parse(
  readFileSync(
    new URL('../.github/workflows/publish-compare.yml', import.meta.url),
    'utf8',
  ),
);
const steps = workflow.jobs.publish.steps;
const step = (name) => steps.find((candidate) => candidate.name === name).run;

test('compare release tags match the package version and current main', () => {
  assert.deepEqual(workflow.on.push.tags, ['compare-v*']);
  const command = step('Verify release version');
  for (const [version, tag, main, expected] of [
    ['0.1.0', 'compare-v0.1.0', 'commit', 0],
    ['0.1.0-rc.1', 'compare-v0.1.0-rc.1', 'commit', 0],
    ['0.1.0', 'compare-v0.1.0-rc.1', 'commit', 1],
    ['0.1.0', 'compare-v0.1.0', 'different', 1],
  ]) {
    const result = spawnSync(
      'bash',
      [
        '-e',
        '-c',
        `node() { printf '%s' "$VERSION"; }; git() { if [[ "$2" == HEAD ]]; then printf commit; else printf '%s' "$MAIN"; fi; }; ${command}`,
      ],
      {
        env: {
          ...process.env,
          VERSION: version,
          GITHUB_REF_NAME: tag,
          MAIN: main,
        },
      },
    );
    assert.equal(result.status, expected, `${tag} on ${main}`);
  }
});

test('compare releases publish only the intended workspace and channel', () => {
  for (const [tag, channel] of [
    ['compare-v0.1.0', 'latest'],
    ['compare-v0.1.0-rc.1', 'next'],
  ]) {
    const result = spawnSync(
      'bash',
      ['-e', '-c', `npm() { printf '%s' "$*"; }; ${step('Publish compare')}`],
      { encoding: 'utf8', env: { ...process.env, GITHUB_REF_NAME: tag } },
    );
    assert.equal(result.status, 0, result.stderr);
    assert.equal(
      result.stdout,
      `publish --workspace @mcpdesc/compare --access public --tag ${channel} --provenance`,
    );
  }
});
