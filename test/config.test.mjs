// security-kit.json: defaults, validation, and "off needs a reason".
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ConfigError, DEFAULTS, loadConfig, validate } from '../scripts/lib/config.mjs';
import { main } from '../scripts/security-kit.mjs';
import { cleanup, makeProject } from './helpers/fixture.mjs';

test('no config file: not configured, defaults returned', () => {
  const root = makeProject({});
  try {
    const r = loadConfig(root);
    assert.equal(r.configured, false);
    assert.deepEqual(r.config, DEFAULTS);
  } finally { cleanup(root); }
});

test('missing keys take the defaults', () => {
  const c = validate({ sbom: { outDir: 'dist/sbom' } });
  assert.equal(c.sbom.outDir, 'dist/sbom');
  assert.equal(c.sbom.format, 'cyclonedx');
  assert.equal(c.secrets.tool, 'gitleaks');
  assert.equal(c.secrets.enabled, true);
});

test('a check that is off needs a reason', () => {
  assert.throws(() => validate({ secrets: { enabled: false } }), ConfigError);
  assert.throws(() => validate({ secrets: { enabled: false, reason: '  ' } }), /reason/);
  assert.equal(validate({ secrets: { enabled: false, reason: 'scanned by the host' } }).secrets.enabled, false);
});

test('unknown keys, tools and formats are refused with a clear message', () => {
  assert.throws(() => validate({ semgrep: {} }), /unknown key "semgrep"/);
  assert.throws(() => validate({ secrets: { tool: 'other' } }), /supports: gitleaks/);
  assert.throws(() => validate({ sbom: { format: 'spdx' } }), /supports: cyclonedx/);
  assert.throws(() => validate({ sbom: { ecosystem: 'pip' } }), /supports: npm/);
  assert.throws(() => validate({ sbom: { outDir: '' } }), /outDir/);
  assert.throws(() => validate([]), ConfigError);
  assert.throws(() => validate({ secrets: { enabled: 'yes' } }), /true or false/);
});

test('a config file that is not JSON: exit 2 and a message, not a crash', () => {
  const root = makeProject({ 'security-kit.json': '{ nope' });
  try {
    const errs = [];
    assert.equal(main(['status'], { cwd: root, out: () => {}, err: (l) => errs.push(l) }), 2);
    assert.match(errs.join('\n'), /not valid JSON/);
  } finally { cleanup(root); }
});
