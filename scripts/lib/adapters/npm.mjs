// SBOM adapter: npm. Runs `npm sbom`, which npm has had since 9.5.0.
// What it cannot do: describe a project that has no package.json, or a
// dependency tree that npm cannot read (run `npm install` or `npm ci` first,
// or keep a package-lock.json).
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

export const MIN_NPM = [9, 5, 0];

const FORMAT_FLAG = { cyclonedx: 'cyclonedx' };

function newerOrEqual(v, min) {
  for (let i = 0; i < 3; i++) {
    if ((v[i] || 0) > min[i]) return true;
    if ((v[i] || 0) < min[i]) return false;
  }
  return true;
}

// How to start npm. Prefer the npm CLI script that ships beside node, run by
// node itself: no shell, on every platform.
export function resolveNpm(deps) {
  const env = deps.env || process.env;
  const execPath = deps.execPath || process.execPath;
  const candidates = [
    env.npm_execpath,
    join(dirname(execPath), 'node_modules', 'npm', 'bin', 'npm-cli.js'),
    join(dirname(execPath), '..', 'lib', 'node_modules', 'npm', 'bin', 'npm-cli.js'),
  ].filter((p) => p && /npm-cli\.js$/.test(p));
  const exists = deps.exists || existsSync;
  const script = candidates.find((p) => exists(p));
  if (script) return { cmd: execPath, prefix: [script] };
  const bin = deps.which('npm', env, deps.platform);
  if (bin && !/\.(cmd|bat)$/i.test(bin)) return { cmd: bin, prefix: [] };
  return null;
}

export const npm = {
  id: 'npm',
  install: 'Install Node.js 22 or later, which includes npm 10 or later: https://nodejs.org/',

  // The project the SBOM describes: { name, version } from package.json.
  project(root) {
    const file = join(root, 'package.json');
    if (!existsSync(file)) return { error: 'There is no package.json in this folder.' };
    const pkg = JSON.parse(readFileSync(file, 'utf8'));
    return { name: pkg.name || 'project', version: pkg.version || '0.0.0' };
  },

  // Checks that this npm can write an SBOM. Returns { ok, reason, npm }.
  supported(deps) {
    const runner = resolveNpm(deps);
    if (!runner) return { ok: false, reason: `npm was not found. ${this.install}` };
    const r = deps.run(runner.cmd, [...runner.prefix, '--version'], {});
    const text = (r.stdout || '').trim();
    const v = /^(\d+)\.(\d+)\.(\d+)/.exec(text);
    if (r.status !== 0 || !v) return { ok: false, reason: `npm did not report its version. ${(r.stderr || '').trim()}`.trim() };
    const parts = v.slice(1).map(Number);
    if (!newerOrEqual(parts, MIN_NPM)) {
      return { ok: false, reason: `npm ${text} cannot write an SBOM. npm sbom needs npm ${MIN_NPM.join('.')} or later. ${this.install}` };
    }
    return { ok: true, npm: text, runner };
  },

  // The command that writes the SBOM to stdout.
  command(root, { format, runner, exists = existsSync }) {
    const args = [...runner.prefix, 'sbom', '--sbom-format', FORMAT_FLAG[format]];
    // Without node_modules, npm reads the lockfile instead of the installed tree.
    if (exists(join(root, 'package-lock.json')) && !exists(join(root, 'node_modules'))) args.push('--package-lock-only');
    return { cmd: runner.cmd, args };
  },
};
