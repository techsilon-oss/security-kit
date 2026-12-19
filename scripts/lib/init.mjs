// `security-kit init`: writes the setup files that are missing. It never
// overwrites a file, so a second run changes nothing.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CONFIG_FILE, initialConfig } from './config.mjs';

const TEMPLATES = fileURLToPath(new URL('../../templates/', import.meta.url));

export const CI_TARGETS = {
  github: { path: '.github/workflows/secret-scan.yml', template: 'github/secret-scan.yml' },
};

// The files init would write, in order: [{ path, content }].
export function plan(root, { ci = null } = {}) {
  const files = [];
  const cfg = initialConfig({ hasPackageJson: existsSync(join(root, 'package.json')) });
  files.push({ path: CONFIG_FILE, content: `${JSON.stringify(cfg, null, 2)}\n` });
  files.push({ path: '.gitleaks.toml', content: readFileSync(join(TEMPLATES, 'gitleaks.toml'), 'utf8') });
  if (ci) {
    const t = CI_TARGETS[ci];
    if (!t) throw new Error(`Unknown CI "${ci}". Supported: ${Object.keys(CI_TARGETS).join(', ')}.`);
    files.push({ path: t.path, content: readFileSync(join(TEMPLATES, t.template), 'utf8') });
  }
  return files;
}

// Returns [{ path, action: 'create' | 'keep' }]. With dryRun, writes nothing.
export function init(root, { ci = null, dryRun = false } = {}) {
  const results = [];
  for (const f of plan(root, { ci })) {
    const abs = join(root, f.path);
    if (existsSync(abs)) {
      results.push({ path: f.path, action: 'keep' });
      continue;
    }
    if (!dryRun) {
      mkdirSync(dirname(abs), { recursive: true });
      writeFileSync(abs, f.content.replace(/\r\n/g, '\n'));
    }
    results.push({ path: f.path, action: 'create' });
  }
  return results;
}

export function nextSteps({ ci }) {
  const steps = [
    'Next steps:',
    '  1. Read security-kit.json. Turn a check off with "enabled": false and a "reason".',
    '  2. Run "security-kit check" to scan the git history for secrets.',
    '  3. Add the pre-commit hook: https://github.com/techsilon-oss/security-kit/blob/main/docs/guides/howto/HOWTO-add-the-pre-commit-hook.md',
    '  4. At each release, run "security-kit sbom --version <version>".',
  ];
  if (!ci) steps.push('  5. To scan in GitHub Actions too, run "security-kit init --ci github".');
  steps.push('  Commit the new files. security-kit never commits or pushes.');
  return steps.join('\n');
}
