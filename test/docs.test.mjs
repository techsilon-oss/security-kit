// security-kit's own docs (KIT-STANDARD.md, "Documentation"): every security-kit
// command they show runs, the version they pin is this one, every relative link
// resolves, and the how-tos the standard asks for exist.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, posix } from 'node:path';
import { fileURLToPath } from 'node:url';
import { VERSION, main } from '../scripts/security-kit.mjs';
import { defaultDeps } from '../scripts/lib/proc.mjs';
import { cleanup, makeProject } from './helpers/fixture.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const read = (rel) => readFileSync(join(ROOT, rel), 'utf8').replace(/\r\n/g, '\n');

function mdFiles(dir) {
  const out = [];
  for (const n of readdirSync(join(ROOT, dir))) {
    const rel = posix.join(dir, n);
    if (statSync(join(ROOT, rel)).isDirectory()) out.push(...mdFiles(rel));
    else if (n.endsWith('.md')) out.push(rel);
  }
  return out;
}
const DOCS = ['README.md', 'CHANGELOG.md', ...mdFiles('docs')];
const HOWTOS = DOCS.filter((f) => f.startsWith('docs/guides/howto/'));

function shellLines(file) {
  const out = [];
  let inSh = false;
  read(file).split('\n').forEach((l, i) => {
    const fence = /^\s*```(\w*)/.exec(l);
    if (fence) { inSh = !inSh && fence[1] === 'sh'; return; }
    if (inSh && l.trim() && !l.trim().startsWith('#')) out.push({ file, line: i + 1, text: l.trim() });
  });
  return out;
}

// A fake gitleaks that finds nothing; npm and everything else are real.
const FAKE_GITLEAKS = '/fake/bin/gitleaks';
const docDeps = {
  ...defaultDeps,
  which: (name, ...rest) => (name === 'gitleaks' ? FAKE_GITLEAKS : defaultDeps.which(name, ...rest)),
  run: (cmd, args, opts) => (cmd === FAKE_GITLEAKS ? { status: 0, stdout: '', stderr: '', error: null } : defaultDeps.run(cmd, args, opts)),
};

test('the standard\'s how-tos exist: adopt, upgrade, remove', () => {
  for (const t of ['adopt', 'upgrade', 'remove']) assert.ok(HOWTOS.some((f) => f.includes(`HOWTO-${t}-`)), `a how-to to ${t}`);
  for (const f of HOWTOS) assert.match(read(f), /^---\ntitle: .+\nlast_checked: \d{4}-\d{2}-\d{2}\n---\n/, `${f}: front matter`);
});

test('every security-kit command the README and the how-tos show runs, on a fixture repo', () => {
  const OTHER = /^(npm|git|gh|claude|brew|cp|chmod|cd|sha256sum)\b/;
  const ours = [];
  for (const l of ['README.md', ...HOWTOS].flatMap(shellLines)) {
    if (/#\s*example:/.test(l.text)) continue;
    const m = /^npx (?:-y )?(?:--no-install )?(?:github:techsilon-oss\/security-kit#v[\w.-]+|security-kit) (.+)$/.exec(l.text);
    if (m) ours.push({ ...l, args: m[1].split(/\s+/) });
    else assert.match(l.text, OTHER, `${l.file}:${l.line}: "${l.text}" is not a security-kit command, a known tool, or marked "# example:"`);
  }
  assert.ok(ours.length >= 5, ours.map((o) => o.text).join('\n'));
  for (const o of ours) {
    const root = makeProject({ 'package.json': { name: 'example-app', version: '1.0.0' } });
    try {
      // Every command except init runs in a repo that init has set up.
      if (o.args[0] !== 'init') main(['init'], { cwd: root, deps: docDeps, out: () => {}, err: () => {} });
      const lines = [];
      const code = main(o.args, { cwd: root, deps: docDeps, out: (x) => lines.push(x), err: (x) => lines.push(x) });
      // check exits 1 only because there is no SBOM yet in a fresh fixture.
      const okCodes = o.args[0] === 'check' ? [0, 1] : [0];
      assert.ok(okCodes.includes(code), `${o.file}:${o.line}: ${o.text} exited ${code}\n${lines.join('\n')}`);
      if (o.args[0] === 'check') assert.doesNotMatch(lines.join('\n'), /FINDING|MISSING\s+secrets/, `${o.file}:${o.line}`);
    } finally { cleanup(root); }
  }
});

test('the docs pin this release', () => {
  for (const f of [...DOCS, 'templates/github/release-sbom.yml']) {
    for (const m of read(f).matchAll(/security-kit#v([\w.-]+?)(?=[\s`"')]|$)/gm)) {
      assert.equal(m[1], VERSION, `${f}: pins v${m[1]}; this release is ${VERSION}`);
    }
  }
});

test('every relative link in the docs resolves', () => {
  for (const f of DOCS) {
    const text = read(f).replace(/```[\s\S]*?```/g, '');
    for (const m of text.matchAll(/\]\(([^)\s]+)\)/g)) {
      const target = m[1].split('#')[0];
      if (!target || /^[a-z]+:/.test(target)) continue;
      assert.ok(existsSync(join(ROOT, dirname(f), target)), `${f}: link "${m[1]}" does not resolve`);
    }
  }
});

test('every template that a doc names exists', () => {
  for (const f of DOCS) {
    for (const m of read(f).matchAll(/`(templates\/[\w./-]+)`/g)) assert.ok(existsSync(join(ROOT, m[1])), `${f}: ${m[1]}`);
  }
});
