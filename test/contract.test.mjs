// The kit-family contract: `status --json` and `check --json` print one shape
// that govkit reads. This schema test fails when the shape drifts.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { check, status } from '../scripts/lib/report.mjs';
import { init } from '../scripts/lib/init.mjs';
import { VERSION, main } from '../scripts/security-kit.mjs';
import { cleanup, fakeDeps, makeProject } from './helpers/fixture.mjs';

const CLI = fileURLToPath(new URL('../scripts/security-kit.mjs', import.meta.url));
const SEMVER = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/;

// The contract, as a small schema. Extra fields on a check are allowed.
export function assertContract(r) {
  assert.deepEqual(Object.keys(r).sort(), ['checks', 'configured', 'kit', 'ok', 'version'].sort(), 'top-level keys');
  assert.equal(r.kit, 'security-kit');
  assert.match(r.version, SEMVER);
  assert.equal(typeof r.configured, 'boolean');
  assert.equal(typeof r.ok, 'boolean');
  assert.ok(Array.isArray(r.checks));
  assert.deepEqual(r.checks.map((c) => c.id), ['secrets', 'sbom']);
  for (const c of r.checks) {
    assert.ok(['ok', 'finding', 'missing', 'skipped'].includes(c.state), `${c.id}: state ${c.state}`);
    assert.equal(typeof c.reason, 'string');
    assert.ok(c.reason.length > 0, `${c.id}: a reason`);
    assert.ok(Number.isInteger(c.findings) && c.findings >= 0, `${c.id}: findings is a whole number`);
  }
  const allGood = r.checks.every((c) => c.state === 'ok' || c.state === 'skipped');
  assert.equal(r.ok, r.configured && allGood, 'ok = configured and every check ok or skipped');
}

test('status --json on a fresh repo: not configured, the contract shape, exit 1', () => {
  const root = makeProject({});
  try {
    const r = spawnSync(process.execPath, [CLI, 'status', '--json'], { cwd: root, encoding: 'utf8' });
    assert.equal(r.status, 1, r.stderr);
    const report = JSON.parse(r.stdout);
    assertContract(report);
    assert.equal(report.configured, false);
    assert.equal(report.ok, false);
    assert.equal(report.version, VERSION);
    assert.ok(report.checks.every((c) => c.state === 'skipped'));
  } finally { cleanup(root); }
});

test('status: gitleaks missing and no SBOM yet → missing, missing, not ok', () => {
  const root = makeProject({ 'package.json': { name: 'example-app', version: '1.0.0' } });
  try {
    init(root);
    const r = status(root, VERSION, fakeDeps());
    assertContract(r);
    assert.deepEqual(r.checks.map((c) => c.state), ['missing', 'missing']);
    assert.equal(r.ok, false);
  } finally { cleanup(root); }
});

test('status runs no tool', () => {
  const root = makeProject({ 'package.json': { name: 'example-app', version: '1.0.0' } });
  try {
    init(root);
    const deps = fakeDeps({ tools: { gitleaks: '/fake/bin/gitleaks' } });
    const r = status(root, VERSION, deps);
    assertContract(r);
    assert.equal(r.checks[0].state, 'ok');
    assert.deepEqual(deps.calls, [], 'status ran a program');
  } finally { cleanup(root); }
});

test('check: both checks off with reasons → skipped, skipped, ok', () => {
  const root = makeProject({
    'security-kit.json': { secrets: { enabled: false, reason: 'scanned elsewhere' }, sbom: { enabled: false, reason: 'no releases' } },
  });
  try {
    const r = check(root, VERSION, fakeDeps());
    assertContract(r);
    assert.equal(r.ok, true);
    assert.deepEqual(r.checks.map((c) => c.reason), ['scanned elsewhere', 'no releases']);
  } finally { cleanup(root); }
});

test('check --json through main prints the contract, and the exit code follows ok', () => {
  const root = makeProject({ 'security-kit.json': { secrets: { enabled: false, reason: 'x' }, sbom: { enabled: false, reason: 'y' } } });
  try {
    const lines = [];
    const code = main(['check', '--json'], { cwd: root, deps: fakeDeps(), out: (l) => lines.push(l), err: () => {} });
    assertContract(JSON.parse(lines.join('\n')));
    assert.equal(code, 0);
  } finally { cleanup(root); }
});

test('status without --json prints a short summary', () => {
  const root = makeProject({});
  try {
    const lines = [];
    main(['status'], { cwd: root, deps: fakeDeps(), out: (l) => lines.push(l), err: () => {} });
    assert.match(lines.join('\n'), /^security-kit .* status\n\s+skipped\s+secrets/m);
    assert.match(lines.join('\n'), /Result: not configured/);
  } finally { cleanup(root); }
});
