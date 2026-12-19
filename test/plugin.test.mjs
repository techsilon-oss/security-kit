// The Claude Code plugin and the manifests (KIT-STANDARD.md, "Plugin kits" and "Owner fields").
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { VERSION } from '../scripts/security-kit.mjs';

const at = (rel) => fileURLToPath(new URL(`../${rel}`, import.meta.url));
const text = (rel) => readFileSync(at(rel), 'utf8').replace(/\r\n/g, '\n');
const json = (rel) => JSON.parse(text(rel));

const skills = readdirSync(at('skills')).map((dir) => {
  const body = text(`skills/${dir}/SKILL.md`);
  const fm = /^---\n([\s\S]*?)\n---\n/.exec(body)[1];
  const field = (k) => (new RegExp(`^${k}: (.*)$`, 'm').exec(fm) || [])[1];
  return { dir, body, name: field('name'), description: field('description') || '', tools: field('allowed-tools') || '' };
});

test('one version everywhere: package.json, the CLI, the plugin and the marketplace', () => {
  const pkg = json('package.json');
  const plugin = json('.claude-plugin/plugin.json');
  const market = json('.claude-plugin/marketplace.json');
  assert.equal(VERSION, pkg.version);
  assert.equal(plugin.version, pkg.version);
  assert.equal(market.plugins.length, 1);
  assert.equal(market.plugins[0].version, pkg.version);
  assert.equal(market.plugins[0].name, plugin.name);
  assert.equal(market.plugins[0].source, './');
  assert.equal(market.plugins[0].description, plugin.description);
  assert.equal(market.name, 'security-kit-marketplace');
});

test('owner fields: Techsilon LLC, oss@techsilon.com, homepage and repository', () => {
  const pkg = json('package.json');
  const plugin = json('.claude-plugin/plugin.json');
  const market = json('.claude-plugin/marketplace.json');
  assert.equal(pkg.author, 'Techsilon LLC <oss@techsilon.com>');
  assert.match(pkg.homepage, /^https:\/\/github\.com\/techsilon-oss\/security-kit/);
  assert.match(pkg.repository.url, /techsilon-oss\/security-kit\.git$/);
  assert.deepEqual([plugin.author.name, plugin.author.email], ['Techsilon LLC', 'oss@techsilon.com']);
  assert.match(plugin.homepage, /techsilon-oss\/security-kit/);
  assert.equal(plugin.repository, 'https://github.com/techsilon-oss/security-kit');
  assert.deepEqual(market.owner, { name: 'Techsilon LLC', email: 'oss@techsilon.com' });
});

test('Apache-2.0 with a NOTICE, in every manifest, and shipped with the package', () => {
  assert.match(text('LICENSE'), /Apache License\s+Version 2\.0, January 2004/);
  assert.match(text('NOTICE'), /^security-kit\nCopyright \d{4} Techsilon LLC\n\nThis product includes software developed by Techsilon LLC \(https:\/\/github\.com\/techsilon-oss\/security-kit\)\.\n$/);
  assert.equal(json('package.json').license, 'Apache-2.0');
  assert.equal(json('.claude-plugin/plugin.json').license, 'Apache-2.0');
  for (const f of ['LICENSE', 'NOTICE', 'docs/', 'templates/', 'scripts/lib/']) assert.ok(json('package.json').files.includes(f), `package.json files has ${f}`);
  assert.equal(json('package.json').bin['security-kit'], 'scripts/security-kit.mjs');
  assert.equal(Object.keys(json('package.json').dependencies || {}).length, 0, 'no runtime dependencies');
});

test('every skill name starts with security- and matches its folder', () => {
  assert.deepEqual(skills.map((s) => s.name).sort(), ['security-doctor', 'security-help', 'security-init']);
  for (const s of skills) {
    assert.equal(s.name, s.dir);
    assert.ok(s.description.length >= 40, `${s.dir}: a description`);
  }
});

test('allowed-tools pre-approves only the plugin\'s own CLI, and read-only tools', () => {
  for (const s of skills) {
    for (const t of s.tools.match(/Bash\([^)]*\)|\S+/g) || []) {
      if (['Read', 'Glob', 'Grep'].includes(t)) continue;
      assert.match(t, /^Bash\(node "\$\{CLAUDE_PLUGIN_ROOT\}\/scripts\/security-kit\.mjs" [^*\s]/, `${s.dir}: "${t}" is not the plugin's own script`);
      assert.doesNotMatch(t, /\b(npm|npx|pnpm|yarn)\b|git config \*/, `${s.dir}: "${t}"`);
    }
  }
});

test('a read-only /security-help, and a plugin description that ends with it', () => {
  const help = skills.find((s) => s.name === 'security-help');
  assert.equal(help.tools.trim(), 'Read Grep Glob');
  for (const p of ['docs/FAQ.md', 'docs/reference/COMMANDS.md', 'docs/guides/howto']) {
    assert.ok(help.body.includes(p) && existsSync(at(p)), `it answers from ${p}, which ships`);
  }
  assert.match(json('.claude-plugin/plugin.json').description, / Help: \/security-help$/);
});

test('every skill runs only commands and options the CLI has', () => {
  const cli = text('scripts/security-kit.mjs');
  const used = new Set();
  for (const s of skills) {
    for (const m of s.body.matchAll(/SECURITY_KIT ([a-z]+)((?: --?[a-z-]+(?: [a-z<>0-9.-]+)?)*)/g)) {
      used.add(m[1]);
      assert.ok(cli.includes(`cmd === '${m[1]}'`), `${s.dir}: security-kit ${m[1]}`);
      for (const opt of m[2].match(/--[a-z-]+/g) || []) {
        assert.ok(cli.includes(`takeValue(args, '${opt}')`) || cli.includes(`takeFlag(args, '${opt}')`), `${s.dir}: security-kit ${m[1]} ${opt}`);
      }
    }
  }
  for (const c of ['init', 'status', 'check']) assert.ok(used.has(c), `a skill uses security-kit ${c}`);
});
