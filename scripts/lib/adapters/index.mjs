// The adapter registry. The core (secrets.mjs, sbom.mjs) names no tool or
// ecosystem: it asks this registry for the adapter that security-kit.json names.
// To add a tool, write an adapter with the same shape and add it here.
import { gitleaks } from './gitleaks.mjs';
import { npm } from './npm.mjs';

export const secretsTools = { gitleaks };
export const sbomEcosystems = { npm };

export function secretsAdapter(id) {
  const a = secretsTools[id];
  if (!a) throw new Error(`No secret scanner adapter named "${id}".`);
  return a;
}

export function sbomAdapter(id) {
  const a = sbomEcosystems[id];
  if (!a) throw new Error(`No SBOM adapter named "${id}".`);
  return a;
}
