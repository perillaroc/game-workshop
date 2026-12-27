import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdir, readFile, rmdir, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { siteUrl } from '../scripts/site-url.mjs';

/** Exercise the same preflight that runs before every build in the isolated fixture project. */
export async function testValidation(project) {
  const production = { WORKERS_CI: '1', WORKERS_CI_BRANCH: 'main' };
  assert.equal(siteUrl({}), undefined);
  assert.equal(siteUrl({ WORKERS_CI_BRANCH: 'main' }), undefined);
  assert.equal(siteUrl({ ...production, WORKERS_CI_BRANCH: 'preview' }), undefined);
  assert.equal(siteUrl(production), 'https://game-workshop.perillaroc.workers.dev');
  assert.equal(siteUrl({ ...production, URL: 'https://host.example' }), 'https://host.example');
  assert.equal(siteUrl({ ...production, SITE_URL: 'https://site.example', URL: 'https://host.example' }), 'https://site.example');

  function validate(expectedCode, ...diagnostics) {
    const result = spawnSync(process.execPath, ['scripts/validate-content.mjs'], {
      cwd: project,
      encoding: 'utf8',
    });
    if (result.error) throw result.error;
    const output = (result.stdout + result.stderr).replaceAll('\\', '/');
    assert.equal(result.status, expectedCode, output);
    for (const diagnostic of diagnostics) {
      assert.ok(output.includes(diagnostic), `Expected "${diagnostic}" in:\n${output}`);
    }
  }

  const guide = 'src/content/docs/games/tide-atlas/guide';
  const first = `${guide}/first-chart.md`;
  const firstPath = path.join(project, first);
  const original = await readFile(firstPath, 'utf8');
  validate(0);

  const duplicateDir = path.join(project, guide, 'first-chart');
  const duplicate = `${guide}/first-chart/index.md`;
  await mkdir(duplicateDir);
  try {
    const duplicatePath = path.join(project, duplicate);
    await writeFile(duplicatePath, original, { flag: 'wx' });
    try {
      validate(1, first, duplicate, '/games/tide-atlas/guide/first-chart/');
    } finally {
      await unlink(duplicatePath);
    }
  } finally {
    await rmdir(duplicateDir);
  }

  try {
    const missingDraft = original.replace(/^draft: false\r?\n/m, '');
    assert.notEqual(missingDraft, original);
    await writeFile(firstPath, missingDraft);
    validate(1, first, 'draft');
  } finally {
    await writeFile(firstPath, original);
  }

  const tool = 'src/content/tools/tide-ruler.md';
  const toolPath = path.join(project, tool);
  const originalTool = await readFile(toolPath, 'utf8');
  try {
    const badReference = originalTool.replace('[tide-atlas]', '[unknown-test-game]');
    assert.notEqual(badReference, originalTool);
    await writeFile(toolPath, badReference);
    validate(1, tool, 'unknown-test-game');
  } finally {
    await writeFile(toolPath, originalTool);
  }
  validate(0);
}
