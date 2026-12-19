// Every workflow this repo runs or installs: each action pinned by its full
// commit SHA, and minimal permissions set at the top.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const FILES = [
  ...readdirSync(join(ROOT, '.github/workflows')).map((f) => `.github/workflows/${f}`),
  ...readdirSync(join(ROOT, 'templates/github')).map((f) => `templates/github/${f}`),
];
// The org's own reusable workflows (DCO, plain words) follow the standard at @main.
const ORG_REUSABLE = /^techsilon-oss\/\.github\/\.github\/workflows\/[a-z-]+\.yml@main$/;

test('every action is pinned by a full commit SHA, with the tag in a comment', () => {
  assert.ok(FILES.length >= 3, FILES.join(', '));
  for (const f of FILES) {
    const text = readFileSync(join(ROOT, f), 'utf8');
    for (const m of text.matchAll(/^\s*(?:-\s*)?uses:\s*(\S+)(.*)$/gm)) {
      if (ORG_REUSABLE.test(m[1])) continue;
      assert.match(m[1], /^[\w.-]+\/[\w./-]+@[0-9a-f]{40}$/, `${f}: "${m[1]}" is not pinned by a full SHA`);
      assert.match(m[2], /#\s*v\d/, `${f}: "${m[1]}" has no "# v<tag>" comment`);
    }
  }
});

test('every workflow sets permissions at the top, and grants write only where it says why', () => {
  for (const f of FILES) {
    const text = readFileSync(join(ROOT, f), 'utf8');
    assert.match(text, /^permissions:\n/m, `${f}: no top-level permissions`);
    for (const m of text.matchAll(/^\s+([a-z-]+):\s*write(.*)$/gm)) {
      assert.match(m[2], /#\s*\S/, `${f}: "${m[1]}: write" has no comment saying why`);
    }
  }
});

test('the gitleaks download is checked against a pinned sha256 before it runs', () => {
  for (const f of ['templates/github/secret-scan.yml', '.github/workflows/ci.yml']) {
    const text = readFileSync(join(ROOT, f), 'utf8');
    assert.match(text, /GITLEAKS_VERSION: \d+\.\d+\.\d+/, f);
    assert.match(text, /GITLEAKS_SHA256: [0-9a-f]{64}/, f);
    assert.ok(text.indexOf('sha256sum -c') < text.indexOf('tar -xzf'), `${f}: verify before unpacking`);
    assert.doesNotMatch(text, /gitleaks\/gitleaks-action/, `${f}: gitleaks-action needs a license key for organization repos`);
  }
  const a = readFileSync(join(ROOT, 'templates/github/secret-scan.yml'), 'utf8').match(/GITLEAKS_(?:VERSION|SHA256): \S+/g);
  const b = readFileSync(join(ROOT, '.github/workflows/ci.yml'), 'utf8').match(/GITLEAKS_(?:VERSION|SHA256): \S+/g);
  assert.deepEqual(a, b, 'the template and this repo\'s CI pin the same gitleaks');
});
