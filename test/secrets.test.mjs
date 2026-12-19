// secrets: a missing gitleaks is never a silent pass, and findings fail.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { scanSecrets } from '../scripts/lib/secrets.mjs';
import { validate } from '../scripts/lib/config.mjs';
import { FINDINGS_EXIT, gitleaks } from '../scripts/lib/adapters/gitleaks.mjs';
import { which } from '../scripts/lib/proc.mjs';
import { cleanup, envWithPath, fakeDeps, makeProject } from './helpers/fixture.mjs';

const CLI = fileURLToPath(new URL('../scripts/security-kit.mjs', import.meta.url));
const cfg = validate({});

// A fake gitleaks run: writes `report` to the --report-path, exits with `status`.
function gitleaksAnswer(status, report) {
  return (cmd, args) => {
    const i = args.indexOf('--report-path');
    if (report !== undefined) writeFileSync(args[i + 1], report);
    return { status, stdout: '', stderr: status === 2 ? 'fatal: not a git repository' : '' };
  };
}

test('gitleaks not on PATH: exit 3, the install steps, and "not a pass"', () => {
  const root = makeProject({});
  const emptyBin = makeProject({});
  try {
    const r = spawnSync(process.execPath, [CLI, 'secrets'], { cwd: root, encoding: 'utf8', env: envWithPath(emptyBin) });
    assert.equal(r.status, 3, r.stdout + r.stderr);
    assert.match(r.stderr, /gitleaks is not on PATH/);
    assert.match(r.stderr, /not a pass/);
    assert.match(r.stderr, /Install gitleaks/);
    const s = spawnSync(process.execPath, [CLI, 'secrets', '--staged'], { cwd: root, encoding: 'utf8', env: envWithPath(emptyBin) });
    assert.equal(s.status, 3);
  } finally { cleanup(root); cleanup(emptyBin); }
});

test('which() finds nothing on an empty PATH, and never runs a program', () => {
  const dir = makeProject({});
  try {
    assert.equal(which('gitleaks', { PATH: dir }, 'linux'), null);
    assert.equal(which('gitleaks', { Path: dir, PATHEXT: '.EXE' }, 'win32'), null);
  } finally { cleanup(dir); }
});

test('which() finds a program, with PATHEXT on Windows', () => {
  const dir = makeProject({ 'gitleaks.exe': '', 'other': '' });
  try {
    assert.match(which('gitleaks', { Path: dir, PATHEXT: '.COM;.EXE' }, 'win32'), /gitleaks\.exe$/);
    // The PATH separator is ':' on Linux and macOS, so this runs only there.
    if (process.platform !== 'win32') assert.match(which('other', { PATH: dir }, 'linux'), /other$/);
  } finally { cleanup(dir); }
});

test('the gitleaks command: git mode, redacted, JSON report, distinct findings exit code', () => {
  const a = gitleaks.args({ root: '/repo', staged: false, reportPath: '/tmp/r.json', configPath: null });
  assert.deepEqual(a, ['git', '--no-banner', '--redact', '--exit-code', String(FINDINGS_EXIT), '--report-format', 'json', '--report-path', '/tmp/r.json', '/repo']);
  const s = gitleaks.args({ root: '/repo', staged: true, reportPath: '/tmp/r.json', configPath: '/repo/.gitleaks.toml' });
  assert.ok(s.includes('--staged') && s.includes('--pre-commit'));
  assert.deepEqual(s.slice(s.indexOf('--config'), s.indexOf('--config') + 2), ['--config', '/repo/.gitleaks.toml']);
});

test('no findings: ok, exit 0', () => {
  const root = makeProject({});
  try {
    const deps = fakeDeps({ tools: { gitleaks: '/fake/bin/gitleaks' }, answer: gitleaksAnswer(0, '[]') });
    const r = scanSecrets(root, cfg, deps);
    assert.equal(r.state, 'ok');
    assert.equal(r.exitCode, 0);
    assert.equal(deps.calls[0].cmd, '/fake/bin/gitleaks');
  } finally { cleanup(root); }
});

test('findings: state finding, the count from the report, exit 1', () => {
  const root = makeProject({});
  try {
    const deps = fakeDeps({ tools: { gitleaks: '/fake/bin/gitleaks' }, answer: gitleaksAnswer(FINDINGS_EXIT, JSON.stringify([{ RuleID: 'a' }, { RuleID: 'b' }])) });
    const r = scanSecrets(root, cfg, deps, { staged: true });
    assert.equal(r.state, 'finding');
    assert.equal(r.findings, 2);
    assert.equal(r.exitCode, 1);
    assert.ok(deps.calls[0].args.includes('--staged'));
  } finally { cleanup(root); }
});

test('gitleaks fails (not a finding): state missing, exit 2, the error shown', () => {
  const root = makeProject({});
  try {
    const deps = fakeDeps({ tools: { gitleaks: '/fake/bin/gitleaks' }, answer: gitleaksAnswer(2) });
    const r = scanSecrets(root, cfg, deps);
    assert.equal(r.state, 'missing');
    assert.equal(r.exitCode, 2);
    assert.match(r.reason, /not a git repository/);
  } finally { cleanup(root); }
});

test('secrets off: skipped with its reason, exit 0, nothing run', () => {
  const root = makeProject({});
  try {
    const deps = fakeDeps();
    const r = scanSecrets(root, validate({ secrets: { enabled: false, reason: 'the host scans' } }), deps);
    assert.equal(r.state, 'skipped');
    assert.equal(r.reason, 'the host scans');
    assert.equal(r.exitCode, 0);
    assert.deepEqual(deps.calls, []);
  } finally { cleanup(root); }
});
