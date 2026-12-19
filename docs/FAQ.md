# FAQ

Short answers. Each links to the guide that has the detail.

## Do I need Claude Code?

No. Every part works from a terminal with Node and git. The Claude Code skills (`/security-init`, `/security-doctor`, `/security-help`) are an optional layer over the same commands. See [Adopt security-kit](guides/howto/HOWTO-adopt-security-kit.md).

## Does security-kit replace my scanners?

No. It runs the tools you name in `security-kit.json` and reports their result in one shape. Version 0.1 runs gitleaks for secrets and npm for the SBOM. See [ROADMAP](ROADMAP.md) for the adapters that come later.

## Does it send anything over the network?

security-kit itself makes no network calls. gitleaks scans your git history on your machine. `npm sbom` reads your installed tree or your lockfile; npm's own settings decide whether npm contacts its registry. `npx`, `npm install` and the plugin install download security-kit from GitHub. The CI workflow downloads gitleaks from its GitHub release page. See [What it does on your machine](../README.md#what-it-does-on-your-machine).

## Why does `security-kit secrets` exit 3?

gitleaks is not installed, so nothing was scanned. security-kit never reports a scan that did not run as a pass. The command prints the install steps. See [Commands: secrets](reference/COMMANDS.md#security-kit-secrets).

## What if the scan finds a secret?

1. If the secret is real, rotate it first: change it where it is issued, so the old value stops working. Removing it from git is not enough, because clones and forks keep the history.
2. Then remove it from the code, and keep the new value in your secret store, never in a file in git.
3. If the finding is not a secret, add it to the `[[allowlists]]` section of `.gitleaks.toml`, with a comment that says why.

Run `gitleaks git -v --redact` to see where each finding is.

## Why does the CI workflow not use gitleaks-action?

`gitleaks/gitleaks-action` needs a paid license key for repos that an organization owns. The workflow that `init --ci github` writes downloads a pinned gitleaks release instead, and checks its sha256 before it runs it. See [Commands: init](reference/COMMANDS.md#security-kit-init).

## Why does `status` say `ok` for secrets when no scan ran?

`status` is fast: it runs no tool. For secrets, `ok` from `status` means gitleaks is installed. Run `security-kit check` to scan. See [Commands: status](reference/COMMANDS.md#security-kit-status).

## How does govkit read security-kit?

Through `security-kit status --json` and `security-kit check --json`. Every kit in the govkit family prints the same shape. See [The JSON report](reference/COMMANDS.md#the-json-report).

## Can a release change after I pin it?

No. Release tags never move: a bad release is fixed by a new release. For a stricter pin, use a commit instead of a tag. See [What it does on your machine](../README.md#what-it-does-on-your-machine).

## What if the maintainer stops working on security-kit?

The Apache License 2.0 lets anyone fork it and go on. security-kit has no runtime dependencies and no service behind it, so a pinned release keeps working. A fork uses its own name: see [TRADEMARKS](https://github.com/techsilon-oss/.github/blob/main/TRADEMARKS.md).

## How do I report a security problem in security-kit?

Use **Report a vulnerability** on the repo's **Security** tab, not a public issue. See [SECURITY](https://github.com/techsilon-oss/.github/blob/main/SECURITY.md).
