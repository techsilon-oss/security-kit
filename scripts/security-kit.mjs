#!/usr/bin/env node
// security-kit — secret scanning and SBOMs for a repo, from the command line.
// https://github.com/techsilon-oss/security-kit — Apache-2.0, Techsilon LLC.
//
// Exit codes: 0 ok; 1 findings, or status/check not ok; 2 usage or config
// error, or a tool that did not finish; 3 a tool that is needed is missing.
import { realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { ConfigError, loadConfig } from './lib/config.mjs';
import { CI_TARGETS, init, nextSteps } from './lib/init.mjs';
import { defaultDeps } from './lib/proc.mjs';
import { check, humanSummary, status } from './lib/report.mjs';
import { writeSbom } from './lib/sbom.mjs';
import { scanSecrets } from './lib/secrets.mjs';

export const VERSION = '0.1.0-pre.1';

const HELP = `security-kit ${VERSION}

Usage:
  security-kit init [--ci github] [--dry-run]   write security-kit.json and .gitleaks.toml (never overwrites)
  security-kit secrets [--staged]               scan the git history, or only the staged changes, for secrets
  security-kit sbom [--out <dir>] [--version <v>]  write an SBOM and its .sha256
  security-kit status [--json]                  the state of each check, without running a tool
  security-kit check [--json]                   run each check
  security-kit --version | --help

Exit codes: 0 ok; 1 findings or not ok; 2 usage, config or tool error; 3 a needed tool is missing.
Docs: https://github.com/techsilon-oss/security-kit#readme`;

class UsageError extends Error {}

function takeFlag(args, name) {
  const i = args.indexOf(name);
  if (i === -1) return false;
  args.splice(i, 1);
  return true;
}

function takeValue(args, name) {
  const i = args.indexOf(name);
  if (i === -1) return null;
  const v = args[i + 1];
  if (v === undefined || v.startsWith('--')) throw new UsageError(`${name} needs a value.`);
  args.splice(i, 2);
  return v;
}

function noMore(args, cmd) {
  if (args.length) throw new UsageError(`Unknown option for ${cmd}: ${args.join(' ')}`);
}

export function main(argv, { cwd = process.cwd(), deps = defaultDeps, out = console.log, err = console.error } = {}) {
  const args = [...argv];
  const cmd = args.shift();
  try {
    if (cmd === undefined || cmd === '--help' || cmd === '-h' || cmd === 'help') { out(HELP); return 0; }
    if (cmd === '--version' || cmd === '-v') { out(VERSION); return 0; }

    if (cmd === 'init') {
      const ci = takeValue(args, '--ci');
      const dryRun = takeFlag(args, '--dry-run');
      noMore(args, cmd);
      if (ci && !CI_TARGETS[ci]) throw new UsageError(`Unknown CI "${ci}". Supported: ${Object.keys(CI_TARGETS).join(', ')}.`);
      const results = init(cwd, { ci, dryRun });
      out(dryRun ? 'security-kit init --dry-run (writes nothing):' : 'security-kit init:');
      for (const r of results) out(`  ${r.action === 'create' ? (dryRun ? 'would create' : 'created') : 'kept (exists)'}  ${r.path}`);
      if (results.every((r) => r.action === 'keep')) out('Nothing to do: every file exists.');
      out('');
      out(nextSteps({ ci }));
      return 0;
    }

    if (cmd === 'secrets') {
      const staged = takeFlag(args, '--staged');
      noMore(args, cmd);
      const { config } = loadConfig(cwd);
      const r = scanSecrets(cwd, config, deps, { staged });
      if (r.state === 'missing' && r.install) {
        err(`security-kit secrets: ${r.reason} This is not a pass: nothing was scanned.`);
        err(r.install);
      } else if (r.state === 'finding' || r.state === 'missing') {
        err(`security-kit secrets: ${r.reason}`);
      } else {
        out(`security-kit secrets: ${r.reason}`);
      }
      return r.exitCode;
    }

    if (cmd === 'sbom') {
      const outDir = takeValue(args, '--out');
      const version = takeValue(args, '--version');
      noMore(args, cmd);
      const { config } = loadConfig(cwd);
      if (!config.sbom.enabled) { out(`security-kit sbom: skipped. ${config.sbom.reason}`); return 0; }
      const r = writeSbom(cwd, config, deps, { outDir, version });
      if (!r.ok) { err(`security-kit sbom: ${r.reason}`); return 3; }
      out(`security-kit sbom: wrote ${r.file} (${r.components} components)`);
      out(`security-kit sbom: wrote ${r.shaFile} (sha256 ${r.sha256})`);
      return 0;
    }

    if (cmd === 'status' || cmd === 'check') {
      const json = takeFlag(args, '--json');
      noMore(args, cmd);
      const report = cmd === 'status' ? status(cwd, VERSION, deps) : check(cwd, VERSION, deps);
      out(json ? JSON.stringify(report, null, 2) : humanSummary(report, cmd));
      return report.ok ? 0 : 1;
    }

    throw new UsageError(`Unknown command "${cmd}". Run "security-kit --help".`);
  } catch (e) {
    if (e instanceof UsageError || e instanceof ConfigError) { err(`security-kit: ${e.message}`); return 2; }
    err(`security-kit: ${e.message}`);
    return 2;
  }
}

// Run only when started as a program (also through an npm bin link), not when imported.
function isEntry() {
  try {
    return realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
}

if (isEntry()) process.exitCode = main(process.argv.slice(2));
