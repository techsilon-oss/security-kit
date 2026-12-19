# Changelog

All notable changes to security-kit. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/); versions follow [semver](https://semver.org/).

## [0.1.0-pre.1] - unreleased

The first pre-release. See the [roadmap](docs/ROADMAP.md).

### Added

- `security-kit init [--ci github] [--dry-run]`: writes `security-kit.json` and `.gitleaks.toml`, and with `--ci github`, `.github/workflows/secret-scan.yml`. It never overwrites a file; a second run changes nothing.
- `security-kit secrets [--staged]`: scans the git history, or only the staged changes, with gitleaks. Exits 3 with the install steps when gitleaks is missing.
- `security-kit sbom [--out <dir>] [--version <v>]`: writes a CycloneDX SBOM for an npm project with `npm sbom`, and its sha256 in a `.sha256` file beside it.
- `security-kit status [--json]` and `security-kit check [--json]`: the kit-family report that govkit reads.
- A pre-commit hook (`templates/hooks/pre-commit`) and how-tos for husky, lefthook and plain git hooks.
- An example release workflow (`templates/github/release-sbom.yml`) that attaches the SBOM to a GitHub Release.
- Claude Code plugin: `/security-init`, `/security-doctor`, `/security-help`.
- CI: tests on Node 22 and 24, docs-kit check, plugin manifest validation, a secret scan of this repo, the private-terms check, DCO and plain words.

Files this release writes in your repo: `security-kit.json`, `.gitleaks.toml`, `.github/workflows/secret-scan.yml` (only with `--ci github`), and the files in the SBOM folder.
