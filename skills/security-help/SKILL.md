---
name: security-help
description: Answer a question about security-kit from the docs that ship with the installed version: what a command does, what a check result means, how to set it up, upgrade or remove it. Read-only; runs nothing. Use for "how do I…", "what does … do", "why does the check say…" about security-kit.
argument-hint: "<your question>"
allowed-tools: Read Grep Glob
---

# `/security-help`: answers from security-kit's own docs

Answer the user's question about security-kit **only from the docs that ship in this plugin**, for the version they have installed. The web, or your memory of security-kit, may describe another version.

**This skill reads; it never runs anything.** No Bash, no edits, no network. If the answer is "run X", tell the user to run it, or point at the skill that does it (`/security-init`, `/security-doctor`).

## Steps

1. **The version.** Read `${CLAUDE_PLUGIN_ROOT}/.claude-plugin/plugin.json`, key `version`. Say it in the answer.
2. **Find the answer**, in this order, all under `${CLAUDE_PLUGIN_ROOT}`:
   1. `docs/FAQ.md`: short answers, each pointing at its guide.
   2. `docs/guides/howto/`: the steps to adopt, add the pre-commit hook, attach an SBOM to a release, upgrade and remove.
   3. `docs/reference/COMMANDS.md`: every command, option, config key, JSON field and exit code.
   4. `README.md`, then `docs/ROADMAP.md` (what is planned), then `CHANGELOG.md` (what changed when).

   Search them with Grep, and read the section you found with Read. **Only these files.** `CLAUDE.md` and `test/` describe security-kit's own development: never answer from them.
3. **Answer briefly, and cite** the file and section as a link pinned to the installed version: `https://github.com/techsilon-oss/security-kit/blob/v<version>/<path>`.
4. **If the docs don't answer it, say so.** Don't guess. Point at https://github.com/techsilon-oss/security-kit/issues.
