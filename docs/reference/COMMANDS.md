# Commands

Every command, option, config key, JSON field and exit code of security-kit. Run each command from the root folder of your repo.

## Exit codes

| Code | Meaning |
|---|---|
| `0` | Ok |
| `1` | A finding, or `status` / `check` is not ok |
| `2` | A usage error, a config error, or a tool that started but did not finish |
| `3` | A tool that the command needs is not installed. Nothing was checked. This is never a pass |

## `security-kit init`

Writes the setup files that are missing. It never overwrites a file. A second run changes nothing.

| Option | What it does |
|---|---|
| `--ci github` | Also writes `.github/workflows/secret-scan.yml`: a GitHub Actions job that scans the git history on every push and pull request |
| `--dry-run` | Shows what `init` would write, and writes nothing |

It writes:

- `security-kit.json`: the config. See [security-kit.json](#security-kitjson). Without a `package.json`, the SBOM check is off, with a reason.
- `.gitleaks.toml`: the gitleaks config. It extends the default gitleaks rules (`[extend] useDefault = true`) and has an allow-list section (`[[allowlists]]`) for false positives. It needs gitleaks 8.25 or later.
- With `--ci github`: `.github/workflows/secret-scan.yml`. It downloads a pinned gitleaks release, checks the file against a pinned sha256, and runs `gitleaks git`. It does not use `gitleaks/gitleaks-action`, which needs a paid license key for repos that an organization owns. Every action is pinned by its full commit SHA, and the job has `contents: read` only.

## `security-kit secrets`

Scans for secrets with the tool in `secrets.tool` (gitleaks). The output is redacted: it never shows the secret.

| Option | What it does |
|---|---|
| (none) | Scans the whole git history: `gitleaks git` |
| `--staged` | Scans only the staged changes: `gitleaks git --pre-commit --staged`. Use it in a pre-commit hook |

If `.gitleaks.toml` exists (or the file in `secrets.config`), gitleaks uses it.

Exit codes: `0` no secrets; `1` a possible secret; `2` gitleaks did not finish; `3` gitleaks is not on `PATH`. With `3`, the command prints the install steps. If the secrets check is off, the command prints the reason and exits `0`.

It needs gitleaks 8.25 or later: 8.19 added the `git` command, and 8.25 the `[[allowlists]]` format that `.gitleaks.toml` uses.

## `security-kit sbom`

Writes an SBOM (software bill of materials) in CycloneDX JSON, and its sha256.

| Option | What it does |
|---|---|
| `--out <dir>` | The folder for the files. Default: `sbom.outDir` (`sbom`) |
| `--version <v>` | The version in the file name. Default: `version` in `package.json` |

It writes two files:

- `<name>-<version>.cdx.json`: the SBOM. A scoped name such as `@acme/app` becomes `acme-app`.
- `<name>-<version>.cdx.json.sha256`: its sha256, in the format that `sha256sum -c` reads.

For npm it runs `npm sbom --sbom-format cyclonedx`, which needs npm 9.5.0 or later. The SBOM describes the installed `node_modules` tree, so run `npm ci` first. Without `node_modules` and with a `package-lock.json`, it reads the lockfile (`--package-lock-only`). If npm is older or cannot read the tree, the command says why and exits `3`.

## `security-kit status`

The state of each check. **Fast:** it reads `security-kit.json`, looks for the tool on `PATH`, and reads the SBOM folder. It runs no tool.

| Check | `ok` from `status` means |
|---|---|
| `secrets` | gitleaks is installed. No scan ran: use `check` for that |
| `sbom` | The newest SBOM in the folder matches its `.sha256` file |

| Option | What it does |
|---|---|
| `--json` | Prints the [JSON report](#the-json-report) instead of the summary |

Exit code: `0` when `ok` is true, `1` when it is false.

## `security-kit check`

Runs each check that is on.

| Check | What `check` does |
|---|---|
| `secrets` | Scans the whole git history, as `security-kit secrets` does |
| `sbom` | Checks that the newest SBOM matches its sha256, and that an SBOM can be built now. It builds in memory and writes no file |

| Option | What it does |
|---|---|
| `--json` | Prints the [JSON report](#the-json-report) instead of the summary |

Exit code: `0` when `ok` is true, `1` when it is false.

## The JSON report

`status --json` and `check --json` print one shape. govkit, and any other tool, reads it. A field is never removed or renamed without a major release; a new field can be added.

```json
{
  "kit": "security-kit",
  "version": "0.1.0-pre.1",
  "configured": true,
  "checks": [
    { "id": "secrets", "state": "ok", "reason": "No secrets in the git history.", "findings": 0, "tool": "gitleaks" },
    { "id": "sbom", "state": "missing", "reason": "No SBOM in sbom/ yet. Run \"security-kit sbom\" when you release.", "findings": 0, "ecosystem": "npm" }
  ],
  "ok": false
}
```

| Field | Meaning |
|---|---|
| `kit` | Always `security-kit` |
| `version` | The security-kit version that wrote the report |
| `configured` | `true` when `security-kit.json` exists |
| `checks[].id` | `secrets` or `sbom` |
| `checks[].state` | `ok`; `finding` (something to fix); `missing` (no result: the tool is not installed, did not finish, or there is no SBOM yet); `skipped` (the check is off, or security-kit is not configured) |
| `checks[].reason` | One sentence for a person: what the state means and what to do |
| `checks[].findings` | The number of findings. `0` when the state is not `finding` |
| other fields | Details, such as `tool`, `ecosystem`, `file` and `components` |
| `ok` | `true` when `configured` is true and every check is `ok` or `skipped` |

## `security-kit.json`

```json
{
  "secrets": { "enabled": true, "tool": "gitleaks", "config": ".gitleaks.toml" },
  "sbom": { "enabled": true, "ecosystem": "npm", "format": "cyclonedx", "outDir": "sbom" }
}
```

| Key | Values | Default |
|---|---|---|
| `<check>.enabled` | `true` or `false` | `true` |
| `<check>.reason` | Why the check is off. **Required** when `enabled` is `false` | none |
| `secrets.tool` | `gitleaks` | `gitleaks` |
| `secrets.config` | The gitleaks config file | `.gitleaks.toml` |
| `sbom.ecosystem` | `npm` | `npm` |
| `sbom.format` | `cyclonedx` | `cyclonedx` |
| `sbom.outDir` | The folder for SBOM files | `sbom` |

A key that is missing takes its default. An unknown key, tool, ecosystem or format is an error (exit `2`). To turn a check off:

```json
{
  "sbom": { "enabled": false, "reason": "This repo publishes no releases." }
}
```

## Adapters

security-kit reaches each tool through an adapter. The core code names no tool. `secrets.tool` chooses the secret scanner adapter, and `sbom.ecosystem` chooses the SBOM adapter. Version 0.1 has one of each: gitleaks, and npm. [ROADMAP.md](../ROADMAP.md) lists the adapters that come later.
