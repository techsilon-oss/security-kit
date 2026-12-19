// Secret scanning, through the adapter that security-kit.json names.
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { secretsAdapter } from './adapters/index.mjs';

// Fast: finds the tool on PATH, never runs it. Used by `status`.
export function secretsStatus(root, cfg, deps) {
  const c = cfg.secrets;
  if (!c.enabled) return { id: 'secrets', state: 'skipped', reason: c.reason, findings: 0, tool: c.tool };
  const adapter = secretsAdapter(c.tool);
  const bin = deps.which(adapter.binary, deps.env, deps.platform);
  if (!bin) return { id: 'secrets', state: 'missing', reason: `${adapter.binary} is not on PATH. Run "security-kit secrets" for the install steps.`, findings: 0, tool: c.tool };
  return { id: 'secrets', state: 'ok', reason: `${adapter.binary} is installed. status does not scan: run "security-kit check" to scan.`, findings: 0, tool: c.tool };
}

// Runs the scan. Returns a check result plus `exitCode` and `install` (when missing).
export function scanSecrets(root, cfg, deps, { staged = false } = {}) {
  const c = cfg.secrets;
  if (!c.enabled) return { id: 'secrets', state: 'skipped', reason: c.reason, findings: 0, tool: c.tool, exitCode: 0 };
  const adapter = secretsAdapter(c.tool);
  const bin = deps.which(adapter.binary, deps.env, deps.platform);
  if (!bin) {
    return { id: 'secrets', state: 'missing', reason: `${adapter.binary} is not on PATH.`, findings: 0, tool: c.tool, exitCode: 3, install: adapter.install };
  }
  const dir = mkdtempSync(join(tmpdir(), 'security-kit-'));
  const reportPath = join(dir, 'report.json');
  try {
    const configPath = c.config && existsSync(join(root, c.config)) ? join(root, c.config) : null;
    const args = adapter.args({ root, staged, reportPath, configPath });
    const r = deps.run(bin, args, { cwd: root });
    const outcome = r.error ? 'error' : adapter.outcome(r.status);
    if (outcome === 'error') {
      const detail = (r.error ? r.error.message : (r.stderr || r.stdout || '').trim().split('\n').slice(-3).join(' ')) || `exit ${r.status}`;
      return { id: 'secrets', state: 'missing', reason: `${adapter.binary} did not finish: ${detail}`, findings: 0, tool: c.tool, exitCode: 2 };
    }
    const report = existsSync(reportPath) ? readFileSync(reportPath, 'utf8') : '';
    const findings = adapter.countFindings(report);
    if (outcome === 'ok' && findings === 0) {
      return { id: 'secrets', state: 'ok', reason: staged ? 'No secrets in the staged changes.' : 'No secrets in the git history.', findings: 0, tool: c.tool, exitCode: 0 };
    }
    return {
      id: 'secrets', state: 'finding', findings: Math.max(findings, 1), tool: c.tool, exitCode: 1,
      reason: `${adapter.binary} found ${Math.max(findings, 1)} possible secret(s). Run "${adapter.binary} git -v --redact" to see where. Rotate a real secret; add a false positive to the allow-list in ${c.config}.`,
    };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
