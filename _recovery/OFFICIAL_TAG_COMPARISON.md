# Official Tag Comparison

This report explains how the public GitHub tag relates to the recovered source tree.

## Verified Upstream Reference

- Repository: `https://github.com/anthropics/claude-code`
- Tag: `v2.1.88`
- Commit: `2d5c1bab92971bbdaecdb1767481973215ee7f2d`
- Commit date: `2026-03-30T23:53:01Z`
- Commit subject: `chore: Update CHANGELOG.md`

## What The Public Tag Contains

The public tag is a repository-level distribution of documentation, plugins, examples,
GitHub automation, and development-container assets.

Top-level content imported into this recovered tree:

- `.claude/`
- `.claude-plugin/`
- `.devcontainer/`
- `.github/`
- `.vscode/`
- `examples/`
- `plugins/`
- `Script/`
- `scripts/`
- `.gitattributes`
- `.gitignore`
- `CHANGELOG.md`
- `SECURITY.md`
- `demo.gif`

Quantified import summary:

- `.github/`: 2 directories, 17 files
- `plugins/`: 81 directories, 138 files
- `examples/`: 2 directories, 5 files
- `scripts/`: 8 files

See `_recovery/official-tag-scaffold-manifest.json` for the full machine-readable
manifest.

## What The Public Tag Does Not Contain

The public `v2.1.88` tag does not contain the CLI application project root.

Observed missing from the tag checkout:

- `src/`
- root `package.json`
- `bun.lock`

That means the tag cannot by itself recreate the runnable Claude Code application
source tree for `2.1.88`.

## What Still Comes From Sourcemap Recovery

The following are still sourced from the published npm package and `cli.js.map`:

- `src/`
- `vendor/`
- bundled `node_modules/`
- root `package.json`
- `bun.lock`
- `sdk-tools.d.ts`
- `_recovery/` analysis artifacts
- recovery-oriented `tsconfig.json` and `types/`

## Why README Was Not Overwritten

The recovered root `README.md` still comes from the published package.

The public tag has a different repository README for the same version line:

- It marks npm installation as deprecated.
- It documents repository plugins.
- It references local `demo.gif` instead of the GitHub-hosted image used in the
  published package README.

Because the public tag does not include the CLI app root itself, this recovery keeps
the published-package README in place and records the repository-level additions
separately instead of pretending the public README was the original packaged root
README.

## Practical Result

This recovered tree is now a composite:

- Runtime source and bundled code provenance: published package recovery
- Repository scaffolding provenance: public GitHub tag `v2.1.88`

That is the closest publicly reconstructable source project for Claude Code `2.1.88`
without access to Anthropic's internal build repository state.
