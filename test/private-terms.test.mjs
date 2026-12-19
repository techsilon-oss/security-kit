// No file and no commit message names a project that uses this kit.
// The term list never enters the repo: it comes from the git-ignored file
// .private-terms, or the PRIVATE_TERMS environment variable (a CI secret).
// Locally without a list, the test skips. In CI (PRIVATE_TERMS_REQUIRED=true), a missing list fails.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { cleanup, makeProject } from './helpers/fixture.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const SCRIPT = join(ROOT, 'scripts/check-private-terms.mjs');

test('no tracked file or commit message has a private term', (t) => {
  const hasList = existsSync(join(ROOT, '.private-terms')) || Boolean(process.env.PRIVATE_TERMS);
  const required = process.env.PRIVATE_TERMS_REQUIRED === 'true';
  if (!hasList) {
    if (required) assert.fail('No private terms configured. Set the PRIVATE_TERMS repository secret.');
    t.skip('no private terms configured (local run): set PRIVATE_TERMS or create .private-terms to run it');
    return;
  }
  const r = spawnSync(process.execPath, [SCRIPT], { cwd: ROOT, encoding: 'utf8' });
  assert.equal(r.status, 0, r.stdout + r.stderr);
});

test('the guard finds a term in a file and in a commit message, and never prints the term', () => {
  const repo = makeProject({ 'notes.txt': 'Built for Zebracorn Industries.\n' });
  const git = (...args) => spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.invalid', ...args], { cwd: repo, encoding: 'utf8' });
  try {
    git('init', '-q');
    git('add', '.');
    git('commit', '-q', '-m', 'docs: add a note for zebracorn');
    const env = { ...process.env, PRIVATE_TERMS: 'zebracorn' };
    const r = spawnSync(process.execPath, [SCRIPT], { cwd: repo, encoding: 'utf8', env });
    assert.equal(r.status, 1, r.stdout + r.stderr);
    assert.match(r.stderr, /notes\.txt:1: matches private term #1/);
    assert.match(r.stderr, /commit [0-9a-f]+, message line 1/);
    assert.doesNotMatch(r.stdout + r.stderr, /zebracorn/i);
    const clean = spawnSync(process.execPath, [SCRIPT], { cwd: repo, encoding: 'utf8', env: { ...process.env, PRIVATE_TERMS: 'unicornzebra' } });
    assert.equal(clean.status, 0, clean.stderr);
  } finally { cleanup(repo); }
});

test('--require fails when no list is configured', () => {
  const repo = makeProject({ 'a.txt': 'a\n' });
  try {
    spawnSync('git', ['init', '-q'], { cwd: repo });
    const env = { ...process.env };
    delete env.PRIVATE_TERMS;
    const r = spawnSync(process.execPath, [SCRIPT, '--require'], { cwd: repo, encoding: 'utf8', env });
    assert.equal(r.status, 1);
    assert.match(r.stderr, /no private terms configured/);
  } finally { cleanup(repo); }
});
