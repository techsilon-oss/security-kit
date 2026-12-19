---
title: Remove security-kit
last_checked: 2026-12-18
---

# How to remove security-kit

**Purpose:** take security-kit out of a repo, and out of Claude Code. Your SBOMs and their release copies stay.

## Before you start

- A clean working tree (`git status` shows nothing).

## Steps for a repo

1. Delete `security-kit.json` from the repo root.
2. If you do not run gitleaks another way, delete `.gitleaks.toml`.
3. Delete `.github/workflows/secret-scan.yml`, if `init --ci github` wrote it, and any release workflow you copied.
4. Remove the `security-kit secrets --staged` line from your pre-commit hook.
5. If security-kit is a devDependency, run:

   ```sh
   npm uninstall security-kit
   ```

6. Commit.

The SBOM files in `sbom/` and on your releases stay. Delete them only if you no longer need the record.

## Steps for the Claude Code plugin

1. In a terminal, run `claude plugin uninstall security-kit@security-kit-marketplace`.
2. Run `claude plugin marketplace remove security-kit-marketplace`.

## Check

- `git grep security-kit` finds nothing you did not mean to keep.
