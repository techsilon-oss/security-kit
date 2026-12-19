---
title: Add the pre-commit hook
last_checked: 2026-12-18
---

# How to add the pre-commit hook

**Purpose:** block a commit that adds a secret, on your machine, before it reaches the remote.

The hook runs one command: `security-kit secrets --staged`. It scans only the staged changes. Exit `1` blocks the commit because of a possible secret. Exit `3` blocks it because gitleaks is not installed: that is not a pass.

security-kit does not choose a hook manager for you. Use the section for the one your repo has.

## Before you start

- security-kit is set up ([Adopt security-kit](HOWTO-adopt-security-kit.md)).
- gitleaks 8.25 or later is installed.
- security-kit is a devDependency, so the hook runs the version you pinned:

  ```sh
  npm install --save-dev github:techsilon-oss/security-kit#v0.1.0-pre.1
  ```

## Husky

1. Open `.husky/pre-commit`. If it does not exist, create it.
2. Add this line:

   ```sh
   npx --no-install security-kit secrets --staged
   ```

3. Commit `.husky/pre-commit` and `package.json`.

## Lefthook

1. Open `lefthook.yml`.
2. Add this command under `pre-commit`:

   ```yaml
   pre-commit:
     commands:
       secrets:
         run: npx --no-install security-kit secrets --staged
   ```

3. Commit `lefthook.yml` and `package.json`.

## Plain git hooks (no hook manager)

1. Copy the hook from the installed package into your hooks folder:

   ```sh
   cp node_modules/security-kit/templates/hooks/pre-commit .git/hooks/pre-commit
   ```

2. Make it executable (macOS and Linux):

   ```sh
   chmod +x .git/hooks/pre-commit
   ```

**Warning:** `.git/hooks/` is not committed. Each person who clones the repo does steps 1 and 2. To share the hook, put it in a committed folder such as `.githooks/`, and run `git config core.hooksPath .githooks` once in each clone.

## Check

1. Stage a file that holds a test value in the format of a key, for example a line `aws_access_key_id = AKIA` followed by 16 capital letters or digits.
2. Run `git commit`. The hook blocks the commit.
3. Run `git restore --staged <file>` and delete the file.

## If a finding is a false positive

Add an entry to the `[[allowlists]]` section of `.gitleaks.toml`, with a comment that says why. Never allow a real secret: rotate it.
