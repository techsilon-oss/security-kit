// security-kit.json: which checks are on, and the settings of each.
// A check that is off has a reason, so a reader knows it was a decision.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

export const CONFIG_FILE = 'security-kit.json';
export const CHECK_IDS = ['secrets', 'sbom'];

export const DEFAULTS = {
  secrets: { enabled: true, tool: 'gitleaks', config: '.gitleaks.toml' },
  sbom: { enabled: true, ecosystem: 'npm', format: 'cyclonedx', outDir: 'sbom' },
};

const ALLOWED = {
  secrets: { tool: ['gitleaks'] },
  sbom: { ecosystem: ['npm'], format: ['cyclonedx'] },
};

export class ConfigError extends Error {}

// The config a new repo gets. `hasPackageJson` decides whether the npm SBOM adapter applies.
export function initialConfig({ hasPackageJson }) {
  const cfg = structuredClone(DEFAULTS);
  if (!hasPackageJson) {
    cfg.sbom = {
      enabled: false,
      reason: 'No package.json. security-kit 0.1 makes an SBOM for npm projects only.',
      ecosystem: 'npm',
      format: 'cyclonedx',
      outDir: 'sbom',
    };
  }
  return cfg;
}

// Returns { configured: false } when there is no config file, otherwise
// { configured: true, config } with the defaults filled in. Throws ConfigError
// when the file is not valid.
export function loadConfig(root) {
  const file = join(root, CONFIG_FILE);
  if (!existsSync(file)) return { configured: false, config: structuredClone(DEFAULTS) };
  let raw;
  try {
    raw = JSON.parse(readFileSync(file, 'utf8'));
  } catch (err) {
    throw new ConfigError(`${CONFIG_FILE} is not valid JSON: ${err.message}`);
  }
  return { configured: true, config: validate(raw) };
}

export function validate(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new ConfigError(`${CONFIG_FILE} must hold a JSON object.`);
  const out = {};
  for (const key of Object.keys(raw)) {
    if (!CHECK_IDS.includes(key)) throw new ConfigError(`${CONFIG_FILE}: unknown key "${key}". Known keys: ${CHECK_IDS.join(', ')}.`);
  }
  for (const id of CHECK_IDS) {
    const given = raw[id] ?? {};
    if (typeof given !== 'object' || Array.isArray(given)) throw new ConfigError(`${CONFIG_FILE}: "${id}" must be an object.`);
    const c = { ...DEFAULTS[id], ...given };
    if (typeof c.enabled !== 'boolean') throw new ConfigError(`${CONFIG_FILE}: "${id}.enabled" must be true or false.`);
    if (!c.enabled && !(typeof c.reason === 'string' && c.reason.trim())) {
      throw new ConfigError(`${CONFIG_FILE}: "${id}" is off. Add "reason" to say why.`);
    }
    for (const [field, values] of Object.entries(ALLOWED[id])) {
      if (!values.includes(c[field])) {
        throw new ConfigError(`${CONFIG_FILE}: "${id}.${field}" is "${c[field]}". security-kit supports: ${values.join(', ')}.`);
      }
    }
    if (id === 'sbom' && !(typeof c.outDir === 'string' && c.outDir.trim())) {
      throw new ConfigError(`${CONFIG_FILE}: "sbom.outDir" must be a folder name.`);
    }
    out[id] = c;
  }
  return out;
}
