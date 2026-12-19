// Temporary project folders and fake tools for the tests.
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

export function makeProject(files = {}) {
  const root = mkdtempSync(join(tmpdir(), 'security-kit-test-'));
  for (const [rel, content] of Object.entries(files)) {
    const abs = join(root, rel);
    mkdirSync(dirname(abs), { recursive: true });
    writeFileSync(abs, typeof content === 'string' ? content : JSON.stringify(content, null, 2));
  }
  return root;
}

export function cleanup(root) {
  rmSync(root, { recursive: true, force: true });
}

// Fake deps: `tools` maps a program name to its path (or null), and `run`
// records each call and answers with `answer(cmd, args, opts)`.
export function fakeDeps({ tools = {}, answer = () => ({ status: 0, stdout: '', stderr: '' }), exists } = {}) {
  const calls = [];
  return {
    calls,
    env: { PATH: '/fake/bin' },
    platform: 'linux',
    execPath: '/fake/node/bin/node',
    exists: exists || (() => false),
    which: (name) => (name in tools ? tools[name] : null),
    run: (cmd, args, opts = {}) => {
      calls.push({ cmd, args, opts });
      return { error: null, ...answer(cmd, args, opts) };
    },
  };
}

// An env with PATH set to `dir` only, whatever the case of the PATH key.
export function envWithPath(dir) {
  const env = { ...process.env };
  for (const k of Object.keys(env)) if (k.toUpperCase() === 'PATH') delete env[k];
  env.PATH = dir;
  return env;
}
