---
title: Upgrade security-kit
last_checked: 2026-12-18
---

# How to upgrade security-kit

**Purpose:** move a repo to a newer security-kit release.

## Before you start

1. Read the [CHANGELOG](../../../CHANGELOG.md) from your version to the new one. A release that changes a file in your repo names it.
2. If the new release is a breaking change, read its section in `docs/UPGRADING.md`. Before 1.0, a breaking change is a minor release.

## Steps

1. In every place that pins security-kit, change the tag to the new version. Look in:
   - `package.json` (`devDependencies`), if security-kit is a devDependency;
   - your CI workflows and hooks, where they run `npx github:techsilon-oss/security-kit#v<version>`.
2. If security-kit is a devDependency, run `npm install`.
3. Run `security-kit check`, and fix each `FINDING` and `MISSING` line.
4. `init` never overwrites a file, so it does not update `.gitleaks.toml` or the workflow. To take a newer template, compare your file with the one in `templates/` at the new tag, and copy the change by hand.
5. Commit.

## The Claude Code plugin

1. In a terminal, run `claude plugin marketplace update security-kit-marketplace`.
2. Restart Claude Code.
