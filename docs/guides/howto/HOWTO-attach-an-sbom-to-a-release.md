---
title: Attach an SBOM to a release
last_checked: 2026-12-18
---

# How to attach an SBOM to a release

**Purpose:** keep an SBOM, and its sha256, with each release. A reader of the release can then see every package in it, and check that the SBOM file did not change.

## Before you start

- security-kit is set up ([Adopt security-kit](HOWTO-adopt-security-kit.md)), and the SBOM check is on.
- npm 9.5.0 or later (Node 22 has it).

## Steps on your machine

1. In a terminal, go to the root folder of your repo, at the commit you release.
2. Install the dependency tree that the SBOM describes:

   ```sh
   npm ci
   ```

3. Write the SBOM. Give the version you release:

   ```sh
   npx github:techsilon-oss/security-kit#v0.1.0-pre.1 sbom --version 1.2.3
   ```

4. Check the hash:

   ```sh
   cd sbom && sha256sum -c *.sha256 && cd ..
   ```

5. Attach both files to the release. With the GitHub CLI:

   ```sh
   gh release upload v1.2.3 sbom/example-app-1.2.3.cdx.json sbom/example-app-1.2.3.cdx.json.sha256 # example: your tag and file names
   ```

## Steps in GitHub Actions

security-kit ships an example workflow: `templates/github/release-sbom.yml`. It runs when you publish a release, writes the SBOM for the release tag, and attaches both files. `init` does not install it.

1. Copy `templates/github/release-sbom.yml` from the security-kit repo, at the tag you use, to `.github/workflows/release-sbom.yml` in your repo.
2. Read it. It needs `contents: write`, to add files to the release. Every action is pinned by its full commit SHA.
3. Commit it.
4. Publish a release. Check that the release shows the `.cdx.json` file and its `.sha256` file.

## Do I commit the SBOM folder?

You choose. The release copy is the record. To keep SBOMs out of git, add `sbom/` to `.gitignore`. `security-kit status` still reads the local folder.
