# security-kit

security-kit scans a repo for secrets before they are committed, and keeps an SBOM with its sha256 for each release, from one command line.

## What you get

- **A commit that adds a secret is blocked** on your machine, by a pre-commit hook that runs `security-kit secrets --staged`.
- **Every push and pull request is scanned** in GitHub Actions, with a pinned gitleaks release whose checksum is checked before it runs.
- **Each release has an SBOM and its sha256.** `security-kit sbom` writes a CycloneDX file named for the version, and a `.sha256` file that `sha256sum -c` checks.
- **A missing scanner is never a pass.** If gitleaks is not installed, the command says how to install it and exits with code 3.
- **One report for every check.** `security-kit status --json` and `check --json` print the shape that govkit and other tools read.

## Quick start

From the root of your repo, in a terminal:

```sh
npx github:techsilon-oss/security-kit#v0.1.0-pre.1 init --dry-run
npx github:techsilon-oss/security-kit#v0.1.0-pre.1 init
npx github:techsilon-oss/security-kit#v0.1.0-pre.1 check
```

The first command shows what `init` would write, and writes nothing. The second writes `security-kit.json` and `.gitleaks.toml`. The third runs the checks. [Adopt security-kit](docs/guides/howto/HOWTO-adopt-security-kit.md) has every step.

In Claude Code, install the plugin once, then run `/security-init` in any repo:

```text
/plugin marketplace add techsilon-oss/security-kit
/plugin install security-kit@security-kit-marketplace
```

## What it does on your machine

| | |
|---|---|
| **Reads** | `security-kit.json`, `.gitleaks.toml`, `package.json`, `package-lock.json`, and the SBOM folder (`sbom/` by default) |
| **Writes** | `init`: `security-kit.json`, `.gitleaks.toml`, and with `--ci github`, `.github/workflows/secret-scan.yml`. It never overwrites a file. `sbom`: two files in the SBOM folder. `secrets`, `status` and `check` write nothing in your repo (gitleaks writes its report to a temporary folder, which is deleted) |
| **Runs** | `gitleaks` (from `PATH`) for `secrets` and `check`. `npm sbom` (the npm that ships with your Node) for `sbom` and `check`. `status` runs no program |
| **Network** | security-kit makes no network calls. `npx`, `npm install` and the plugin install download security-kit from GitHub. The CI workflow downloads gitleaks from its GitHub release page |
| **Never** | Commits, pushes, installs a tool, sends data anywhere, or prints a secret (gitleaks runs with `--redact`). The Claude Code skills commit only after you say yes, and never push |
| **Depends on** | Node 22 or later, and git. gitleaks 8.25 or later for secret scanning. npm 9.5.0 or later for SBOMs. No runtime dependencies: Node built-ins only |

**Pin a release.** Use the tag, as in the quick start: `github:techsilon-oss/security-kit#v0.1.0-pre.1`. Release tags never move. For a stricter pin, use the commit: `github:techsilon-oss/security-kit#<commit>`. To vendor it instead, copy `scripts/security-kit.mjs`, `scripts/lib/` and `templates/` into your repo, with `LICENSE` and `NOTICE`.

## Uninstall

[Remove security-kit](docs/guides/howto/HOWTO-remove-security-kit.md) has the steps. In short: delete `security-kit.json`, `.gitleaks.toml` and the workflow `init` wrote, and remove the hook line. Your SBOMs stay. To remove the plugin: `claude plugin uninstall security-kit@security-kit-marketplace`.

## What is in it

| Part | What it does | Where |
|---|---|---|
| `security-kit init` | Writes `security-kit.json` and `.gitleaks.toml`, and the GitHub Actions secret scan if you ask. Never overwrites | [Commands](docs/reference/COMMANDS.md#security-kit-init) |
| `security-kit secrets` | Scans the git history, or with `--staged` only the staged changes, with gitleaks | [Commands](docs/reference/COMMANDS.md#security-kit-secrets) |
| `security-kit sbom` | Writes a CycloneDX SBOM and its sha256 | [Commands](docs/reference/COMMANDS.md#security-kit-sbom) |
| `security-kit status` | The state of each check, without running a tool | [Commands](docs/reference/COMMANDS.md#security-kit-status) |
| `security-kit check` | Runs each check | [Commands](docs/reference/COMMANDS.md#security-kit-check) |
| Pre-commit hook | Blocks a commit that adds a secret, with husky, lefthook or plain git hooks | [Add the pre-commit hook](docs/guides/howto/HOWTO-add-the-pre-commit-hook.md) |
| Release SBOM workflow | An example that attaches the SBOM to each GitHub Release | [Attach an SBOM to a release](docs/guides/howto/HOWTO-attach-an-sbom-to-a-release.md) |
| `/security-init` | Claude Code: asks the questions, runs `init`, explains the result | [Adopt security-kit](docs/guides/howto/HOWTO-adopt-security-kit.md) |
| `/security-doctor` | Claude Code: runs `status` and `check`, and explains each finding | [Commands](docs/reference/COMMANDS.md#the-json-report) |
| `/security-help` | Claude Code: answers a question from the docs of the version you have | [FAQ](docs/FAQ.md) |

## The kit family

security-kit works alone. [govkit](https://github.com/techsilon-oss/govkit) connects the kits in a repo that uses it, through the report that `status --json` and `check --json` print. The connection in govkit is planned ([govkit#65](https://github.com/techsilon-oss/govkit/issues/65)).

## Docs

- [Front door](docs/README.md): every doc, by subject.
- [How-tos](docs/guides/README.md): adopt, add the pre-commit hook, attach an SBOM to a release, upgrade, remove.
- [Commands](docs/reference/COMMANDS.md): every command, option, config key, JSON field and exit code.
- [FAQ](docs/FAQ.md) and [Roadmap](docs/ROADMAP.md).

## Develop

Run the tests with `npm test`. Work on a branch, open a pull request into `dev`, and sign off every commit (`git commit -s`). See [CONTRIBUTING](https://github.com/techsilon-oss/.github/blob/main/CONTRIBUTING.md), [CLAUDE.md](CLAUDE.md) and the [CHANGELOG](CHANGELOG.md).

security-kit follows the [techsilon-oss kit standard](https://github.com/techsilon-oss/.github/blob/main/KIT-STANDARD.md).

## License

Apache License 2.0. See [LICENSE](LICENSE) and [NOTICE](NOTICE).

---

Published by Techsilon LLC. Maintained by [@jisujit](https://github.com/jisujit). "security-kit" and "Techsilon" are trademarks of Techsilon LLC: see [TRADEMARKS](https://github.com/techsilon-oss/.github/blob/main/TRADEMARKS.md).
