---
name: security-init
description: Set up security-kit in the current repo. Asks the few questions that no default settles (which checks to turn on, and whether to add the GitHub Actions secret scan), runs `security-kit init`, then shows what it wrote and the next steps. Never overwrites a file, never commits without a yes, never pushes. Use when a repo adopts security-kit, or when security-kit.json is missing.
argument-hint: "[--ci github]"
allowed-tools: Bash(node "${CLAUDE_PLUGIN_ROOT}/scripts/security-kit.mjs" init*) Bash(node "${CLAUDE_PLUGIN_ROOT}/scripts/security-kit.mjs" status*) Bash(node "${CLAUDE_PLUGIN_ROOT}/scripts/security-kit.mjs" --version) Read Glob Grep
---

# `/security-init`: set up security-kit in this repo

`security-kit init` does the setup. This skill asks the questions, runs it, and explains the result.

The CLI is the plugin's own copy: `node "${CLAUDE_PLUGIN_ROOT}/scripts/security-kit.mjs"`. Below it is written as `SECURITY_KIT`. Run it from the repo root.

**Rules for the whole skill:**

- Never overwrite a file. `init` keeps every file that exists; do not edit them for the user.
- Never commit without the user's yes. Never push.
- Follow the project's own agent instructions (`CLAUDE.md` or similar): branch rules, commit style, approval rules. Where they differ from this skill, they win.
- Never print a secret. If you see one, say where it is, not what it is.
- Ask with the question tool when there is one (in Claude Code, AskUserQuestion), with your recommendation first and marked "(Recommended)".

## Step 1: preflight (read-only)

1. Run `SECURITY_KIT --version`. Say the version.
2. Run `SECURITY_KIT status --json`. If `configured` is true, say that security-kit is set up already, and go to step 4.
3. Look for `package.json` at the repo root. Without it, `init` turns the SBOM check off, with a reason.

## Step 2: one prompt

Show what `init` will write: `security-kit.json` and `.gitleaks.toml`. Then ask one question with two choices:

1. **Add the GitHub Actions secret scan?** If the repo is on GitHub, recommend yes. It writes `.github/workflows/secret-scan.yml`, which downloads a pinned gitleaks release and checks its sha256. It costs Actions minutes on a private repo.

If the user wants a check off, write down the reason they give. You add it to `security-kit.json` in step 4.

## Step 3: run init

1. Run `SECURITY_KIT init --dry-run`, with `--ci github` if the user said yes. Show the plan.
2. Run `SECURITY_KIT init`, with `--ci github` if the user said yes.
3. Show the lines that say `created` and `kept (exists)`.

## Step 4: explain and finish

1. If the user turned a check off in step 2, show the change to `security-kit.json` (`"enabled": false` and their `"reason"`), and make it only on their yes.
2. Run `SECURITY_KIT status`. Explain each line. `MISSING secrets` means gitleaks is not installed: give the install steps that `security-kit secrets` prints. `MISSING sbom` before the first release is expected.
3. Give the next steps: add the pre-commit hook (`docs/guides/howto/HOWTO-add-the-pre-commit-hook.md`), and attach an SBOM at each release (`docs/guides/howto/HOWTO-attach-an-sbom-to-a-release.md`).
4. Ask: "Commit the setup files?" On yes, commit only the files `init` created, with the project's commit style. Never push.
