# security-kit — agent instructions

## Start here
1. Read the [techsilon-oss map](https://github.com/techsilon-oss/.github#how-techsilon-oss-is-organised) and the [kit standard](https://github.com/techsilon-oss/.github/blob/main/KIT-STANDARD.md) before you add or change a command, a skill, a manifest, a doc or a release step. Skill names start with `security-`; `allowed-tools` pre-approves only the plugin's own CLI.
2. Read `docs/ROADMAP.md` and `docs/reference/COMMANDS.md`.
3. Read `git log --oneline -20` and the open issues (`gh issue list`).

## Rules
- **No client or project names anywhere** in this repo or its issues and PRs: docs, code, comments, examples, test fixtures, commit messages. Techsilon LLC owns this kit. Use invented names (`example-app`). The private-terms test checks files and commit messages against a list that is kept out of the repo (`PRIVATE_TERMS` secret, or a git-ignored `.private-terms` file).
- The command line is the product. A skill only runs the CLI.
- The core (`scripts/lib/secrets.mjs`, `scripts/lib/sbom.mjs`) names no tool. A tool is an adapter in `scripts/lib/adapters/`.
- The `status --json` / `check --json` shape is a contract with govkit. `test/contract.test.mjs` guards it. Add fields; never remove or rename one without a major release.
- Scripts use Node built-ins only (`.mjs`), no runtime dependencies.
- Every action in a workflow or template is pinned by its full commit SHA, with the tag in a comment. Minimal `permissions:`.
- Never commit a secret, and never print one.
- Conventional commits (`type(scope): description`), signed off (`git commit -s`, the DCO). Run `npm test` before every commit.
- Work on a branch; open a PR into `dev`; release `dev` to `main` by PR. Every merge needs the owner's explicit approval.
- Docs follow the docs-kit layout (CI runs `docs-kit check`), and ASD-STE100: one action per step, plain words, no filler.
