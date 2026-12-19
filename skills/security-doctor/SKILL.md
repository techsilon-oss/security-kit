---
name: security-doctor
description: Report the security-kit state of the current repo and explain each finding. Runs `security-kit status`, and `security-kit check` on a yes, then says for each check what it means and how to fix it. Changes no file. Use for "is this repo set up", "why does the secret scan fail", or before a release.
argument-hint: "[--check]"
allowed-tools: Bash(node "${CLAUDE_PLUGIN_ROOT}/scripts/security-kit.mjs" status*) Bash(node "${CLAUDE_PLUGIN_ROOT}/scripts/security-kit.mjs" check*) Bash(node "${CLAUDE_PLUGIN_ROOT}/scripts/security-kit.mjs" --version) Read Glob Grep
---

# `/security-doctor`: the state of each check, and how to fix it

The CLI is the plugin's own copy: `node "${CLAUDE_PLUGIN_ROOT}/scripts/security-kit.mjs"`. Below it is written as `SECURITY_KIT`. Run it from the repo root.

**This skill changes no file.** It reads and explains. A fix is the user's to make, or another skill's (`/security-init`).

**Never print a secret.** gitleaks output from security-kit is redacted. If the user pastes a finding, do not repeat the value.

## Steps

1. Run `SECURITY_KIT status --json`. It runs no tool and takes a moment.
2. If `configured` is false, say so, and suggest `/security-init`. Stop.
3. If the user passed `--check`, or says yes when you ask "Run the full check now? It scans the git history.", run `SECURITY_KIT check --json`.
4. For each entry in `checks`, give one line: the `id`, the `state`, and what to do. Use this table:

| id | state | What it means | What to do |
|---|---|---|---|
| any | `skipped` | The check is off. `reason` says why | Nothing, if the reason still holds. To turn it on, set `"enabled": true` in `security-kit.json` |
| `secrets` | `missing` | gitleaks is not installed, or it did not finish. Nothing was scanned | Run `security-kit secrets`: it prints the install steps. If gitleaks is installed, read the error in `reason` |
| `secrets` | `finding` | gitleaks found a possible secret | Run `gitleaks git -v --redact` to see where. If it is a real secret: rotate it first, then remove it. If it is a false positive: add it to the allow-list in `.gitleaks.toml`, with a comment that says why |
| `secrets` | `ok` | From `status`: gitleaks is installed, no scan ran. From `check`: no secrets in the git history | Nothing |
| `sbom` | `missing` | No SBOM yet, or npm cannot write one | Before the first release, this is expected. Otherwise read `reason`, and run `security-kit sbom --version <version>` |
| `sbom` | `finding` | The newest SBOM no longer matches its `.sha256` file | The file changed after it was written. Make it again with `security-kit sbom` |
| `sbom` | `ok` | The newest SBOM matches its sha256, or (from `check`) an SBOM can be built | Nothing |

5. End with the overall result (`ok` true or false) and, for each fix, the link to its guide in the security-kit docs: `docs/reference/COMMANDS.md` for the commands, `docs/guides/howto/` for the steps.
