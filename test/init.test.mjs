// init: writes what is missing, never overwrites, and a second run changes nothing.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { init } from '../scripts/lib/init.mjs';
import { loadConfig } from '../scripts/lib/config.mjs';
import { main } from '../scripts/security-kit.mjs';
import { cleanup, makeProject } from './helpers/fixture.mjs';

function snapshot(root) {
  const out = {};
  const walk = (dir) => {
    for (const n of readdirSync(dir)) {
      const abs = join(dir, n);
      if (statSync(abs).isDirectory()) walk(abs);
      else out[relative(root, abs).replace(/\\/g, '/')] = readFileSync(abs, 'utf8');
    }
  };
  walk(root);
  return out;
}

test('init writes security-kit.json and .gitleaks.toml, and the config loads', () => {
  const root = makeProject({ 'package.json': { name: 'example-app', version: '1.0.0' } });
  try {
    const r = init(root);
    assert.deepEqual(r, [
      { path: 'security-kit.json', action: 'create' },
      { path: '.gitleaks.toml', action: 'create' },
    ]);
    const { configured, config } = loadConfig(root);
    assert.equal(configured, true);
    assert.equal(config.secrets.tool, 'gitleaks');
    assert.equal(config.sbom.format, 'cyclonedx');
    assert.equal(config.sbom.enabled, true);
    const toml = readFileSync(join(root, '.gitleaks.toml'), 'utf8');
    assert.match(toml, /\[extend\]\n(?:#.*\n)*useDefault = true/);
    assert.match(toml, /\[\[allowlists\]\]/);
  } finally { cleanup(root); }
});

test('init is idempotent: the second run keeps every file and changes nothing', () => {
  const root = makeProject({ 'package.json': { name: 'example-app', version: '1.0.0' } });
  try {
    init(root, { ci: 'github' });
    const before = snapshot(root);
    const second = init(root, { ci: 'github' });
    assert.ok(second.every((x) => x.action === 'keep'), JSON.stringify(second));
    assert.deepEqual(snapshot(root), before);
  } finally { cleanup(root); }
});

test('init never overwrites an existing file', () => {
  const root = makeProject({ 'security-kit.json': '{"secrets":{"enabled":false,"reason":"mine"}}\n', '.gitleaks.toml': '# mine\n' });
  try {
    const r = init(root);
    assert.deepEqual(r.map((x) => x.action), ['keep', 'keep']);
    assert.equal(readFileSync(join(root, '.gitleaks.toml'), 'utf8'), '# mine\n');
    assert.equal(readFileSync(join(root, 'security-kit.json'), 'utf8'), '{"secrets":{"enabled":false,"reason":"mine"}}\n');
  } finally { cleanup(root); }
});

test('init --dry-run writes nothing', () => {
  const root = makeProject({});
  try {
    const lines = [];
    const code = main(['init', '--dry-run', '--ci', 'github'], { cwd: root, out: (l) => lines.push(l), err: (l) => lines.push(l) });
    assert.equal(code, 0);
    assert.deepEqual(readdirSync(root), []);
    assert.ok(lines.some((l) => /would create\s+\.github\/workflows\/secret-scan\.yml/.test(l)), lines.join('\n'));
  } finally { cleanup(root); }
});

test('init without package.json turns the SBOM check off, with a reason', () => {
  const root = makeProject({});
  try {
    init(root);
    const { config } = loadConfig(root);
    assert.equal(config.sbom.enabled, false);
    assert.match(config.sbom.reason, /package\.json/);
  } finally { cleanup(root); }
});

test('init --ci github writes the workflow only when asked', () => {
  const root = makeProject({});
  try {
    init(root);
    assert.throws(() => readFileSync(join(root, '.github/workflows/secret-scan.yml')));
    init(root, { ci: 'github' });
    assert.match(readFileSync(join(root, '.github/workflows/secret-scan.yml'), 'utf8'), /sha256sum -c/);
  } finally { cleanup(root); }
});

test('init rejects an unknown CI, and writes nothing', () => {
  const root = makeProject({});
  try {
    const errs = [];
    assert.equal(main(['init', '--ci', 'nope'], { cwd: root, out: () => {}, err: (l) => errs.push(l) }), 2);
    assert.deepEqual(readdirSync(root), []);
    assert.match(errs.join('\n'), /Unknown CI/);
  } finally { cleanup(root); }
});

test('an existing user file is never changed by a later init (written files are LF)', () => {
  const root = makeProject({});
  try {
    init(root);
    writeFileSync(join(root, 'security-kit.json'), '{}\n');
    init(root);
    assert.equal(readFileSync(join(root, 'security-kit.json'), 'utf8'), '{}\n');
    assert.ok(!readFileSync(join(root, '.gitleaks.toml'), 'utf8').includes('\r'));
  } finally { cleanup(root); }
});
