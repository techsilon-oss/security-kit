---
title: Adopt security-kit
last_checked: 2026-12-18
---

# How to adopt security-kit

**Purpose:** set up secret scanning and SBOMs in a repo.

## Before you start

- Node 22 or later, and git.
- A clean working tree (`git status` shows nothing).
- gitleaks 8.25 or later, for the secret scan. If it is not installed, `security-kit secrets` prints the install steps.

## Steps

1. In a terminal, go to the root folder of your repo.
2. Run `init` with `--dry-run`. It shows what it would write, and writes nothing:

   ```sh
   npx github:techsilon-oss/security-kit#v0.1.0-pre.1 init --dry-run
   ```

3. If your repo is on GitHub and you want the secret scan in GitHub Actions, add `--ci github` to the next command.
4. Run `init`:

   ```sh
   npx github:techsilon-oss/security-kit#v0.1.0-pre.1 init
   ```

5. Open `security-kit.json`. If you do not want a check, set `"enabled": false` and add a `"reason"`.
6. Run the checks:

   ```sh
   npx github:techsilon-oss/security-kit#v0.1.0-pre.1 check
   ```

7. If the result shows `MISSING secrets`, install gitleaks, then do step 6 again.
8. If the result shows `FINDING secrets`, read [What if the scan finds a secret?](../../FAQ.md#what-if-the-scan-finds-a-secret).
9. Commit the files that `init` created.

## In Claude Code

1. Install the plugin once:

   ```text
   /plugin marketplace add techsilon-oss/security-kit
   /plugin install security-kit@security-kit-marketplace
   ```

2. In your repo, run `/security-init`. It asks the questions and runs `init`.

## Check

- `security-kit status` shows a line for `secrets` and for `sbom`.
- `MISSING sbom` is expected before your first release.

## Next

- [Add the pre-commit hook](HOWTO-add-the-pre-commit-hook.md).
- [Attach an SBOM to a release](HOWTO-attach-an-sbom-to-a-release.md).
