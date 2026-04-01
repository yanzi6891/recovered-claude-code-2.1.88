# Node Modules Resolution Repair

The recovered `node_modules/` tree contains bundled source files, but many original
package manifests and export maps were not preserved in the public sourcemap.

That causes a second class of build failures beyond version recovery:

- package root imports like `react` or `@opentelemetry/api` may have source files
  present on disk but no resolvable root entry
- package subpath imports like `@modelcontextprotocol/sdk/server/index.js` may have
  source files under `dist/esm/` but not at the original import path

To improve local buildability, the recovery now includes:

- `_recovery/repair-node-modules-resolution.mjs`

This script:

- scans actual bare specifiers imported from `src/`, while skipping obvious comment/example matches
- checks what already resolves locally
- finds unresolved imports that have exactly one strong on-disk target candidate
- creates conservative package manifests and wrapper files only for those cases
- treats local ambient module declarations under `types/` as valid type-only resolutions in the final audit
- writes machine-readable results to:
  - `_recovery/node-modules-resolution-repair.json`
  - `_recovery/node-modules-specifier-audit.json`

## Current Result

After the latest conservative repair pass in this workspace:

- actual bare specifiers scanned from `src/`: `172`
- resolvable from the original recovered tree: `78`
- resolvable after the first repair phase: `136`
- resolvable after the package-wiring repair phase: `154`
- resolvable after the type-stub/comment-filter phase: `166`
- resolvable after wiring vendor-backed native wrapper packages: `170`
- resolvable after wiring the remaining local source-backed shims: `172`
- still unresolved in the current audit: `0`

This phase specifically reconnected package roots and subpaths that were present on
disk but missing package wiring, and closed the remaining type-only gaps, including:

- internal source packages under `@ant/*`
- ESM roots preserved under `esm/`, `dist/esm/`, or `dist/mjs/`
- package roots whose actual entry is not named `index.js`
- subpath shims such as `vscode-jsonrpc/node.js`
- additional real roots surfaced by the tighter scan, such as `@aws-sdk/client-sts`
  and the `@opentelemetry/exporter-*` packages
- local ambient stubs for `@anthropic-ai/claude-agent-sdk`, `type-fest`,
  `vscode-languageserver-protocol`, and `vscode-languageserver-types`
- synthetic package-root wrappers that point back into recovered `vendor/*-src`
  native shims
- a local `cacache` compatibility package that covers the `ls.stream()` and
  `rm.entry()` subset used by `src/utils/cleanup.ts`
- the recovered `src/native-ts/color-diff/index.ts` port behind the
  `color-diff-napi` package root

Examples repaired by the current pass:

- `@ant/computer-use-mcp` -> `src/index.ts`
- `@ant/computer-use-mcp/types` -> wrapper for `src/types.ts`
- `@ant/claude-for-chrome-mcp` -> `src/index.ts`
- `@aws-sdk/client-sts` -> `dist-cjs/index.js`
- `@opentelemetry/exporter-trace-otlp-grpc` -> `build/src/index.js`
- `audio-capture-napi` -> wrapper for `vendor/audio-capture-src/index.ts`
- `cacache` -> wrapper for `src/compat/cacache/index.js`
- `color-diff-napi` -> wrapper for `src/native-ts/color-diff/index.ts`
- `image-processor-napi` -> wrapper for `vendor/image-processor-src/index.ts`
- `modifiers-napi` -> wrapper for `vendor/modifiers-napi-src/index.ts`
- `url-handler-napi` -> wrapper for `vendor/url-handler-src/index.ts`
- `lodash-es` -> `lodash.js`
- `qrcode` -> `lib/server.js`
- `sharp` -> `lib/index.js`
- `signal-exit` -> `dist/mjs/index.js`
- `vscode-jsonrpc/node.js` -> wrapper for `lib/node/main.js`
- `@anthropic-ai/claude-agent-sdk` -> `types/recovery-third-party.d.ts`

Native caveat:

- `audio-capture-napi`, `image-processor-napi`, `modifiers-napi`, and
  `url-handler-napi` now resolve for source-level indexing/buildability, but they
  point at recovered wrapper source under `vendor/*-src`; only `audio-capture-napi`
  also has platform `.node` binaries preserved in this tree.
- `color-diff-napi` now resolves through a recovered TypeScript port rather than the
  original native addon package contents.
- `cacache` now resolves through a local compatibility implementation derived from
  the npm cache index layout, not the original published package.

## Scope

This repair is intentionally conservative.

It does not try to guess package versions.
It does not invent wrapper targets when there is no unique local candidate.
It does not claim to reconstruct original upstream package metadata.

## Current Strategy

Examples of repairs the script can make:

- `react` -> `cjs/react.production.js`
- `react/compiler-runtime` -> `cjs/react-compiler-runtime.production.js`
- `chalk` -> `source/index.js` plus `imports` for `#ansi-styles` and
  `#supports-color`
- `@modelcontextprotocol/sdk/server/index.js` -> `dist/esm/server/index.js`
- `@opentelemetry/api` -> `build/src/index.js`
- `@ant/computer-use-input` -> `js/index.js`
- `@growthbook/growthbook` -> `dist/esm/index.mjs`
- `fflate` -> `esm/index.mjs`

## Residual Caveats

The current bare-specifier audit is fully resolved, but that does not mean every
package is present in its original upstream form. Remaining caveats include:

- locally reconstructed compatibility packages such as `cacache`
- package roots that now point at recovered TypeScript source or wrapper code rather
  than the original published JS/native payload
- unresolved version fidelity for most third-party dependencies because the original
  lockfile metadata is still incomplete

The current audit also differs from the earlier `167`-specifier report: it now filters
the comment/example false positives (`X`, `ink`, `audio-capture.node`) and catches
additional real imports in the telemetry and AWS codepaths.

Those caveats should still be treated as real provenance/build-fidelity gaps, even
though the current source-level import graph now resolves end-to-end.
