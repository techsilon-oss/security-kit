// `status` and `check`: the kit-family contract. govkit, and any other tool,
// reads this JSON shape; it never changes without a major version:
//
//   { "kit": "security-kit", "version": "<semver>", "configured": true|false,
//     "checks": [ { "id": "secrets"|"sbom", "state": "ok"|"finding"|"missing"|"skipped",
//                   "reason": "...", "findings": <number>, ...extra fields } ],
//     "ok": true|false }
//
// ok is true when security-kit is configured and every check is "ok" or "skipped".
import { CHECK_IDS, loadConfig } from './config.mjs';
import { scanSecrets, secretsStatus } from './secrets.mjs';
import { checkSbom, sbomStatus } from './sbom.mjs';

export const KIT = 'security-kit';
export const STATES = ['ok', 'finding', 'missing', 'skipped'];

function assemble(version, configured, checks) {
  const ok = configured && checks.every((c) => c.state === 'ok' || c.state === 'skipped');
  return { kit: KIT, version, configured, checks, ok };
}

function notConfigured(version) {
  return assemble(version, false, CHECK_IDS.map((id) => ({
    id, state: 'skipped', reason: 'security-kit.json is missing. Run "security-kit init".', findings: 0,
  })));
}

// Fast: reads the config, PATH and the SBOM folder. Runs no tool.
export function status(root, version, deps) {
  const { configured, config } = loadConfig(root);
  if (!configured) return notConfigured(version);
  return assemble(version, true, [secretsStatus(root, config, deps), sbomStatus(root, config)]);
}

// Runs every check that is on.
export function check(root, version, deps) {
  const { configured, config } = loadConfig(root);
  if (!configured) return notConfigured(version);
  const { exitCode, install, ...secrets } = scanSecrets(root, config, deps);
  return assemble(version, true, [secrets, checkSbom(root, config, deps)]);
}

const MARK = { ok: 'ok     ', finding: 'FINDING', missing: 'MISSING', skipped: 'skipped' };

export function humanSummary(report, command) {
  const lines = [`security-kit ${report.version} ${command}`];
  for (const c of report.checks) lines.push(`  ${MARK[c.state]}  ${c.id.padEnd(8)} ${c.reason}`);
  if (!report.configured) lines.push('Result: not configured. Run "security-kit init".');
  else lines.push(report.ok ? 'Result: ok' : 'Result: not ok. Fix each FINDING and MISSING line above.');
  return lines.join('\n');
}
