# Buildability Report

This report describes what is currently recoverable into a source project and what still blocks a faithful rebuild.

## What Exists

- Full restored `src/` tree from `cli.js.map` with `sourcesContent`.
- Restored bundled third-party source under `node_modules/` for packages preserved inside the bundle.
- Reconnected local package entrypoints for recovered packages that shipped source but lost their manifests, including `@ant/*`, `lodash-es`, `qrcode`, `sharp`, `signal-exit`, `vscode-jsonrpc/node.js`, and vendor-backed native wrappers such as `audio-capture-napi`.
- Restored TypeScript wrappers for packaged native modules under `vendor/*-src`.
- Published package metadata (`package.json`, `bun.lock`, `README.md`, `LICENSE.md`, `sdk-tools.d.ts`).
- Recovery-focused editor configuration (`tsconfig.json`) and ambient declarations under `types/`.
- Minimal local third-party type stubs for the unrecovered SDK/LSP utility packages under `types/recovery-third-party.d.ts`.

## Likely Build Characteristics

- Bun is part of the original toolchain: the source imports `bun:bundle`, uses Bun runtime APIs, and the package ships with `bun.lock`.
- The distributed CLI itself targets Node 18+ at runtime, but build-time dead-code elimination depends on Bun feature flags.
- The source expects build-time macros such as `MACRO.VERSION`, `MACRO.PACKAGE_URL`, and `MACRO.NATIVE_PACKAGE_URL`.

## Known Missing Pieces

- Exact dependency versions for most runtime packages.
- Original build scripts and Bun compile/bundle commands.
- Original linting, formatting, and test configuration.
- Original CI, release, and packaging automation.
- Original sources for native `.node` addons; only wrappers and packaged binaries are available here.

## Dependency Recovery Status

- Bundled runtime dependencies observed from imports: 90
- Runtime dependencies referenced but not embedded in restored node_modules: 0 unresolved (`cacache` is now covered by a local compatibility shim)
- Type-only dependencies referenced but not embedded: 4 (covered locally by ambient stubs)
- Native/platform-specific dependencies referenced: 6 (five now resolve to recovered local source wrappers or ports; original binary payloads remain partial)
- Suspicious or unconfirmed import-like strings filtered out: 21

## Recovered Build Macros

- VERSION: 2.1.88
- PACKAGE_URL: @anthropic-ai/claude-code
- README_URL: https://code.claude.com/docs/en/overview
- FEEDBACK_CHANNEL: https://github.com/anthropics/claude-code/issues
- BUILD_TIME: 2026-03-30T21:59:52Z
- VERSION_CHANGELOG: not recoverable from this public build
- NATIVE_PACKAGE_URL: referenced by source but not authoritatively embedded

## Practical Next Steps

- Pin exact package versions by comparing this tree against the corresponding upstream repository or historical lockfiles if obtained separately.
- Reconstruct Bun build macros and feature flag defaults from runtime behavior and bundled output.
- Replace the local `cacache` compatibility shim and the `color-diff-napi` TypeScript port with original upstream package contents if strict package fidelity matters more than source-level buildability.
- Recover the actual native payloads for vendor-backed wrappers where only the TypeScript source shim was preserved (`image-processor-napi`, `modifiers-napi`, `url-handler-napi`; `audio-capture-napi` is the only one with recovered platform binaries in `vendor/`).
- Replace the minimal local third-party type stubs with the original published packages if exact SDK/LSP typings matter.
- Decide whether the goal is readability/auditability or a fully runnable developer checkout; the latter still requires manual dependency and build recovery.
- Use `_recovery/repair-node-modules-resolution.mjs` to rebuild conservative package entry shims and refresh the type-stub-aware audit after changing the recovered tree.
- Review `_recovery/node-modules-specifier-audit.json` to distinguish source-level resolution wins from the remaining runtime-fidelity gaps before attempting a real Bun build.

## Generated Files

- `package.recovered.json`: minimal recovered manifest skeleton.
- `_recovery/inferred-dependencies.json`: machine-readable dependency inventory.
- `_recovery/recovered-macros.json`: recovered build-time macro defaults and confidence.
- `_recovery/PROJECT_GUIDE.md`: source layout and entrypoint guide.
- `_recovery/project-metadata.json`: raw extracted project metadata.

## Validation Notes

- This workspace currently does not have `tsc` installed, so no full typecheck was executed.
- This workspace currently does not have Bun installed, so no recovered Bun build was executed.
- A local specifier-resolution audit over actual bare-specifier matches in `src/` improved from `78/167` resolvable matches in the original recovery, to `136/167` after the first repair phase, to `154/167` after reconnecting additional ESM and internal-source package entries, to `166/172` after adding local ambient stubs for the remaining type-only imports and tightening the scanner to ignore comment/example artifacts while picking up additional real telemetry/AWS imports, to `170/172` after wiring vendor-backed native wrapper packages back into `node_modules/`, and now to `172/172` after wiring `color-diff-napi` to the recovered TypeScript port and adding a local `cacache` compatibility shim.
- The bare-specifier audit is now import-complete, but some recovered packages still resolve to local compatibility layers or wrapper source rather than the original published package payloads.
- The recovery artifacts are designed to support reading, indexing, and manual reconstruction first; they are not presented as an authoritative rebuild.
