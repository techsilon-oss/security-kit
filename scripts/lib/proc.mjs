// Find programs on PATH and run them. Every command that security-kit runs goes
// through here, so the tests can replace `which` and `run` with fakes.
import { spawnSync } from 'node:child_process';
import { existsSync, statSync } from 'node:fs';
import { join } from 'node:path';

// The value of PATH, whatever its case (Windows uses "Path").
export function pathValue(env = process.env) {
  const key = Object.keys(env).find((k) => k.toUpperCase() === 'PATH');
  return key ? env[key] || '' : '';
}

// Returns the full path of `name` on PATH, or null. Never runs the program.
export function which(name, env = process.env, platform = process.platform) {
  const sep = platform === 'win32' ? ';' : ':';
  const exts = platform === 'win32'
    ? (env.PATHEXT || '.COM;.EXE;.BAT;.CMD').split(';').filter(Boolean).map((e) => e.toLowerCase())
    : [''];
  for (const dir of pathValue(env).split(sep).filter(Boolean)) {
    for (const ext of exts) {
      const file = join(dir, name + ext);
      try {
        if (existsSync(file) && statSync(file).isFile()) return file;
      } catch {
        // an unreadable PATH entry is not a match
      }
    }
  }
  return null;
}

// Runs a program without a shell. Returns { status, stdout, stderr, error }.
export function run(cmd, args, opts = {}) {
  const r = spawnSync(cmd, args, {
    cwd: opts.cwd,
    env: opts.env || process.env,
    encoding: 'utf8',
    maxBuffer: 512 * 1024 * 1024,
    shell: false,
  });
  return { status: r.status, stdout: r.stdout || '', stderr: r.stderr || '', error: r.error || null };
}

export const defaultDeps = { which, run, env: process.env, platform: process.platform };
