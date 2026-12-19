// SBOMs, through the adapter that security-kit.json names. Each SBOM file has
// a .sha256 file beside it, in the format `sha256sum -c` reads.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { sbomAdapter } from './adapters/index.mjs';

const EXT = { cyclonedx: '.cdx.json' };

export function sha256(buf) {
  return createHash('sha256').update(buf).digest('hex');
}

// A file name that is safe on every platform: "@scope/name" becomes "scope-name".
export function sbomFileName(name, version, format) {
  const safe = (s) => String(s).replace(/^@/, '').replace(/[^A-Za-z0-9._-]+/g, '-').replace(/^-+|-+$/g, '') || 'project';
  return `${safe(name)}-${safe(version)}${EXT[format]}`;
}

export function shaLine(hex, fileName) {
  return `${hex}  ${fileName}\n`;
}

function parseBom(text, format) {
  let bom;
  try {
    bom = JSON.parse(text);
  } catch (err) {
    throw new Error(`the SBOM is not valid JSON: ${err.message}`);
  }
  if (format === 'cyclonedx' && bom.bomFormat !== 'CycloneDX') throw new Error('the SBOM is not CycloneDX (bomFormat)');
  return bom;
}

// Builds the SBOM text. Returns { ok: true, text, components, project } or { ok: false, reason }.
export function buildSbomText(root, cfg, deps) {
  const c = cfg.sbom;
  const adapter = sbomAdapter(c.ecosystem);
  const project = adapter.project(root);
  if (project.error) return { ok: false, reason: project.error };
  const sup = adapter.supported(deps);
  if (!sup.ok) return { ok: false, reason: sup.reason };
  const { cmd, args } = adapter.command(root, { format: c.format, runner: sup.runner, exists: deps.exists });
  const r = deps.run(cmd, args, { cwd: root });
  if (r.error || r.status !== 0) {
    const detail = r.error ? r.error.message : (r.stderr || '').trim().split('\n').slice(0, 4).join(' ');
    return { ok: false, reason: `${c.ecosystem} could not write the SBOM: ${detail || `exit ${r.status}`}` };
  }
  let bom;
  try {
    bom = parseBom(r.stdout, c.format);
  } catch (err) {
    return { ok: false, reason: err.message };
  }
  return { ok: true, text: r.stdout, components: Array.isArray(bom.components) ? bom.components.length : 0, project };
}

// `security-kit sbom`: writes <outDir>/<name>-<version>.cdx.json and its .sha256.
export function writeSbom(root, cfg, deps, { outDir, version } = {}) {
  const c = cfg.sbom;
  const built = buildSbomText(root, cfg, deps);
  if (!built.ok) return { ok: false, reason: built.reason };
  const dir = resolve(root, outDir || c.outDir);
  mkdirSync(dir, { recursive: true });
  const fileName = sbomFileName(built.project.name, version || built.project.version, c.format);
  const file = join(dir, fileName);
  writeFileSync(file, built.text);
  const hex = sha256(readFileSync(file));
  writeFileSync(`${file}.sha256`, shaLine(hex, fileName));
  return { ok: true, file, shaFile: `${file}.sha256`, sha256: hex, components: built.components };
}

// The newest SBOM in the folder, and whether its .sha256 matches.
export function latestSbom(dir, format) {
  if (!existsSync(dir)) return null;
  const files = readdirSync(dir).filter((f) => f.endsWith(EXT[format]));
  if (files.length === 0) return null;
  files.sort((a, b) => statSync(join(dir, b)).mtimeMs - statSync(join(dir, a)).mtimeMs || b.localeCompare(a));
  const file = join(dir, files[0]);
  const shaFile = `${file}.sha256`;
  if (!existsSync(shaFile)) return { file, hashOk: false, why: 'it has no .sha256 file' };
  const want = readFileSync(shaFile, 'utf8').trim().split(/\s+/)[0];
  const got = sha256(readFileSync(file));
  return { file, hashOk: want === got, why: want === got ? '' : 'its sha256 does not match the .sha256 file' };
}

function rel(root, p) {
  return relative(resolve(root), p).replace(/\\/g, '/');
}

// Fast: reads the SBOM folder only. Used by `status`.
export function sbomStatus(root, cfg) {
  const c = cfg.sbom;
  if (!c.enabled) return { id: 'sbom', state: 'skipped', reason: c.reason, findings: 0, ecosystem: c.ecosystem };
  const dir = resolve(root, c.outDir);
  const last = latestSbom(dir, c.format);
  if (!last) return { id: 'sbom', state: 'missing', reason: `No SBOM in ${c.outDir}/ yet. Run "security-kit sbom" when you release.`, findings: 0, ecosystem: c.ecosystem };
  if (!last.hashOk) return { id: 'sbom', state: 'finding', reason: `${rel(root, last.file)}: ${last.why}. Make it again with "security-kit sbom".`, findings: 1, ecosystem: c.ecosystem, file: rel(root, last.file) };
  return { id: 'sbom', state: 'ok', reason: `${rel(root, last.file)} matches its sha256.`, findings: 0, ecosystem: c.ecosystem, file: rel(root, last.file) };
}

// Runs the check: the newest SBOM still matches its hash, and an SBOM can be
// built now (in memory; nothing is written to the repo).
export function checkSbom(root, cfg, deps) {
  const c = cfg.sbom;
  if (!c.enabled) return { id: 'sbom', state: 'skipped', reason: c.reason, findings: 0, ecosystem: c.ecosystem };
  const last = latestSbom(resolve(root, c.outDir), c.format);
  if (last && !last.hashOk) {
    return { id: 'sbom', state: 'finding', reason: `${rel(root, last.file)}: ${last.why}. Make it again with "security-kit sbom".`, findings: 1, ecosystem: c.ecosystem, file: rel(root, last.file) };
  }
  const built = buildSbomText(root, cfg, deps);
  if (!built.ok) return { id: 'sbom', state: 'missing', reason: built.reason, findings: 0, ecosystem: c.ecosystem };
  const where = last ? `${rel(root, last.file)} matches its sha256` : `no SBOM in ${c.outDir}/ yet; run "security-kit sbom" when you release`;
  return { id: 'sbom', state: 'ok', reason: `An SBOM can be built (${built.components} components). ${where[0].toUpperCase()}${where.slice(1)}.`, findings: 0, ecosystem: c.ecosystem, components: built.components };
}
