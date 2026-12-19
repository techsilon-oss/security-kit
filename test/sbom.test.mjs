// sbom: the npm command, the file name, the sha256 beside it, and the status.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { appendFileSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { checkSbom, sbomFileName, sbomStatus, writeSbom } from '../scripts/lib/sbom.mjs';
import { npm, resolveNpm } from '../scripts/lib/adapters/npm.mjs';
import { sbomAdapter, sbomEcosystems } from '../scripts/lib/adapters/index.mjs';
import { validate } from '../scripts/lib/config.mjs';
import { cleanup, fakeDeps, makeProject } from './helpers/fixture.mjs';

const NPM_CLI = '/fake/node/bin/node_modules/npm/bin/npm-cli.js';
const BOM = JSON.stringify({ bomFormat: 'CycloneDX', specVersion: '1.5', components: [{ name: 'a' }, { name: 'b' }] });
const cfg = validate({});

// Fake npm: `--version` answers `version`; `sbom` answers the BOM.
function npmDeps({ version = '10.9.0', sbom = BOM, sbomStatus = 0, files = [] } = {}) {
  return fakeDeps({
    exists: (p) => p.replace(/\\/g, '/') === NPM_CLI || files.some((f) => p.replace(/\\/g, '/').endsWith(f)),
    answer: (cmd, args) => (args.includes('--version') ? { status: 0, stdout: `${version}\n` } : { status: sbomStatus, stdout: sbom, stderr: sbomStatus ? 'npm error missing: x' : '' }),
  });
}

test('the npm command: node runs npm-cli.js, no shell, CycloneDX format', () => {
  const root = makeProject({ 'package.json': { name: 'example-app', version: '1.2.3' } });
  try {
    const deps = npmDeps();
    const r = writeSbom(root, cfg, deps, { outDir: 'out' });
    assert.ok(r.ok, r.reason);
    const call = deps.calls.find((c) => c.args.includes('sbom'));
    assert.equal(call.cmd, '/fake/node/bin/node');
    assert.deepEqual(call.args.map((a) => a.replace(/\\/g, '/')), [NPM_CLI, 'sbom', '--sbom-format', 'cyclonedx']);
    assert.equal(call.opts.cwd, root);
  } finally { cleanup(root); }
});

test('a lockfile without node_modules adds --package-lock-only; with node_modules it does not', () => {
  const runner = { cmd: 'node', prefix: ['npm-cli.js'] };
  const lockOnly = npm.command('/r', { format: 'cyclonedx', runner, exists: (p) => p.replace(/\\/g, '/').endsWith('package-lock.json') });
  assert.ok(lockOnly.args.includes('--package-lock-only'));
  const installed = npm.command('/r', { format: 'cyclonedx', runner, exists: () => true });
  assert.ok(!installed.args.includes('--package-lock-only'));
});

test('the file name has the version; --version wins over package.json; scoped names are safe', () => {
  assert.equal(sbomFileName('@acme/example-app', '1.2.3', 'cyclonedx'), 'acme-example-app-1.2.3.cdx.json');
  assert.equal(sbomFileName('example-app', '2.0.0-rc.1', 'cyclonedx'), 'example-app-2.0.0-rc.1.cdx.json');
  const root = makeProject({ 'package.json': { name: 'example-app', version: '1.2.3' } });
  try {
    const r = writeSbom(root, cfg, npmDeps(), { version: '9.9.9' });
    assert.match(r.file.replace(/\\/g, '/'), /\/sbom\/example-app-9\.9\.9\.cdx\.json$/);
  } finally { cleanup(root); }
});

test('the .sha256 file holds the sha256 of the SBOM, in sha256sum format', () => {
  const root = makeProject({ 'package.json': { name: 'example-app', version: '1.2.3' } });
  try {
    const r = writeSbom(root, cfg, npmDeps());
    const want = createHash('sha256').update(readFileSync(r.file)).digest('hex');
    assert.equal(r.sha256, want);
    assert.equal(readFileSync(r.shaFile, 'utf8'), `${want}  example-app-1.2.3.cdx.json\n`);
    assert.equal(r.components, 2);
  } finally { cleanup(root); }
});

test('status: ok when the hash matches; finding when the SBOM changed after', () => {
  const root = makeProject({ 'package.json': { name: 'example-app', version: '1.2.3' } });
  try {
    assert.equal(sbomStatus(root, cfg).state, 'missing');
    const r = writeSbom(root, cfg, npmDeps());
    assert.equal(sbomStatus(root, cfg).state, 'ok');
    appendFileSync(r.file, ' ');
    const s = sbomStatus(root, cfg);
    assert.equal(s.state, 'finding');
    assert.equal(s.findings, 1);
    assert.match(s.reason, /does not match/);
    assert.equal(checkSbom(root, cfg, npmDeps()).state, 'finding');
  } finally { cleanup(root); }
});

test('npm older than 9.5.0: a clear message, nothing written', () => {
  const root = makeProject({ 'package.json': { name: 'example-app', version: '1.2.3' } });
  try {
    const r = writeSbom(root, cfg, npmDeps({ version: '9.4.2' }));
    assert.equal(r.ok, false);
    assert.match(r.reason, /npm 9\.4\.2 cannot write an SBOM.*9\.5\.0 or later/);
    assert.equal(sbomStatus(root, cfg).state, 'missing');
  } finally { cleanup(root); }
});

test('npm sbom fails or prints something that is not CycloneDX: not ok, with the reason', () => {
  const root = makeProject({ 'package.json': { name: 'example-app', version: '1.2.3' } });
  try {
    assert.match(writeSbom(root, cfg, npmDeps({ sbomStatus: 1 })).reason, /could not write the SBOM: npm error missing/);
    assert.match(writeSbom(root, cfg, npmDeps({ sbom: '{"bomFormat":"SPDX"}' })).reason, /not CycloneDX/);
    assert.match(writeSbom(root, cfg, npmDeps({ sbom: 'nope' })).reason, /not valid JSON/);
  } finally { cleanup(root); }
});

test('no package.json: the adapter says so', () => {
  const root = makeProject({});
  try {
    assert.match(writeSbom(root, cfg, npmDeps()).reason, /no package\.json/i);
  } finally { cleanup(root); }
});

test('check builds in memory and writes nothing to the repo', () => {
  const root = makeProject({ 'package.json': { name: 'example-app', version: '1.2.3' } });
  try {
    const r = checkSbom(root, cfg, npmDeps());
    assert.equal(r.state, 'ok');
    assert.equal(r.components, 2);
    assert.throws(() => readFileSync(join(root, 'sbom', 'example-app-1.2.3.cdx.json')));
  } finally { cleanup(root); }
});

test('resolveNpm: falls back to an npm binary on PATH, never a .cmd through a shell', () => {
  const base = { env: {}, execPath: '/x/node', exists: () => false, platform: 'linux' };
  assert.deepEqual(resolveNpm({ ...base, which: () => '/usr/bin/npm' }), { cmd: '/usr/bin/npm', prefix: [] });
  assert.equal(resolveNpm({ ...base, which: () => 'C:\\node\\npm.cmd' }), null);
  assert.equal(resolveNpm({ ...base, which: () => null }), null);
});

test('adapter seam: the core reaches npm only through the registry', () => {
  assert.equal(sbomAdapter('npm'), npm);
  assert.deepEqual(Object.keys(sbomEcosystems), ['npm']);
  assert.throws(() => sbomAdapter('pip'), /No SBOM adapter/);
  const core = readFileSync(new URL('../scripts/lib/sbom.mjs', import.meta.url), 'utf8') + readFileSync(new URL('../scripts/lib/secrets.mjs', import.meta.url), 'utf8');
  assert.doesNotMatch(core.replace(/^\s*\/\/.*$/gm, ''), /\bnpm\b|\bgitleaks\b/, 'the core names no tool');
});
