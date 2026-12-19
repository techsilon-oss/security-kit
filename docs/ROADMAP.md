# Roadmap

What this pre-release has, and what comes later. The open issues hold the detail: https://github.com/techsilon-oss/security-kit/issues

## Status

**Pre-release (0.1.0-pre.N).** The command line, the two checks, the CI template and the plugin skills work. Names and the JSON report may still change before 0.1.0; a change is listed in the [CHANGELOG](../CHANGELOG.md).

## 0.1: foundations (this pre-release)

- `security-kit init`, `secrets`, `sbom`, `status` and `check`.
- Secret scanning with gitleaks: a pre-commit hook, and a GitHub Actions workflow that downloads a pinned, checksum-verified gitleaks.
- A CycloneDX SBOM with its sha256, for npm projects, and an example workflow that attaches it to a GitHub Release.
- The kit-family report (`status --json`, `check --json`) that govkit reads.
- Claude Code skills: `/security-init`, `/security-doctor`, `/security-help`.

## Later

Each item needs a user who asks for it. None is promised.

- **More SBOM adapters:** other package managers and container images.
- **SPDX** as a second SBOM format.
- **Dependency vulnerability results** from the scanner a team already uses, read through an adapter.
- **Static analysis results** (for example Semgrep or SonarQube), read through an adapter.
- **Policy checks** (for example Open Policy Agent rules) over the results.
- **SBOM signing and provenance**, so a reader can check who made the SBOM.
- **Azure DevOps** as a second CI adapter, after GitHub ([.github#3](https://github.com/techsilon-oss/.github/issues/3)).
- **govkit connection:** `/govkit-init` offers security-kit, and `/govkit-doctor` shows its state ([govkit#65](https://github.com/techsilon-oss/govkit/issues/65)).
