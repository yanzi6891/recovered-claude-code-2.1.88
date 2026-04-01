# Project Provenance

This tree is a composite reconstruction of Claude Code `2.1.88`.

It combines two different sources:

1. Published package recovery
   - Recovered from `package/cli.js.map` and the published npm tarball.
   - Supplies the application source tree: `src/`, `vendor/`, bundled `node_modules/`,
     `package.json`, `bun.lock`, and the `_recovery/` analysis artifacts.

2. Public repository scaffolding
   - Verified upstream tag: `v2.1.88`
   - Verified commit: `2d5c1bab92971bbdaecdb1767481973215ee7f2d`
   - Supplies repository-level assets that were not present in the published bundle:
     `.claude/`, `.claude-plugin/`, `.devcontainer/`, `.github/`, `.vscode/`,
     `examples/`, `plugins/`, `Script/`, `scripts/`, `.gitignore`,
     `.gitattributes`, `CHANGELOG.md`, `SECURITY.md`, and `demo.gif`.
   - Detailed comparison: `_recovery/OFFICIAL_TAG_COMPARISON.md`

Important limitations:

- The public `v2.1.88` tag does not contain the CLI application `src/` tree or a root
  `package.json`; those still come from sourcemap recovery.
- Exact dependency versions for the recovered runtime source are still not fully
  recoverable from the published bundle alone.
- Build configuration added in this tree and marked as `recovered` is inferred from
  source-level evidence and should not be treated as an original upstream file.
- Some package manifests and export maps inside recovered `node_modules/` were
  reconstructed locally so that preserved on-disk sources resolve again. Those shims
  are documented under `_recovery/NODE_MODULES_RESOLUTION.md`.
- Some unrecovered packages are now satisfied by local compatibility layers instead of
  original upstream contents, including `cacache` via `src/compat/cacache/index.js`
  and `color-diff-napi` via the recovered TypeScript port at
  `src/native-ts/color-diff/index.ts`.
- Some type-only third-party packages were replaced with minimal local ambient module
  stubs under `types/recovery-third-party.d.ts`; those stubs are inferred recovery
  aids, not original published package contents.

Use this tree as the closest practical "real source project" available from public
materials for version `2.1.88`.
