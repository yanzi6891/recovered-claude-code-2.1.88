# Build Reconstruction

This project now includes a Bun-oriented recovery build script:

- `build.recovered.ts`

What it does:

- Builds the recovered CLI entrypoints directly from `src/`.
- Loads build-time `MACRO.*` values from `_recovery/recovered-macros.json`.
- Applies an evidence-backed feature preset from
  `_recovery/build-presets/published-cli-fast-path.json`.

What it does not claim:

- It is not the original upstream build script.
- It does not recover exact dependency versions that were absent from the published bundle.
- It only enables feature flags that were actually observed in the published `cli.js`
  fast-path bundle unless you opt in to more with `--features`.

## Commands

Build the main CLI only:

```sh
bun run build.recovered.ts --target cli
```

Build both recovered entrypoints:

```sh
bun run build.recovered.ts --all
```

Clean `dist/` before rebuilding:

```sh
bun run build.recovered.ts --all --clean
```

Build without the inferred published preset:

```sh
bun run build.recovered.ts --all --no-preset
```

Enable additional feature flags manually:

```sh
bun run build.recovered.ts --target cli --features KAIROS,VOICE_MODE
```

## Macro Overrides

Macros are loaded from `_recovery/recovered-macros.json`.

You can override any recovered macro at build time with environment variables:

```sh
RECOVERED_MACRO_NATIVE_PACKAGE_URL=@anthropic-ai/claude-code-native bun run build.recovered.ts
```

Unknown macro values from the recovery process are emitted as `null` so the build does
not retain unresolved `MACRO.*` globals.

## Published Fast-Path Preset

The default preset reflects only what could be observed in the published `cli.js`
bootstrap bundle.

Observed enabled in the shipped CLI fast path:

- `BG_SESSIONS`
- `BRIDGE_MODE`
- `BYOC_ENVIRONMENT_RUNNER`
- `CHICAGO_MCP`

Observed absent from the shipped CLI fast path:

- `DAEMON`
- `DUMP_SYSTEM_PROMPT`
- `SELF_HOSTED_RUNNER`
- `TEMPLATES`

These observations are intentionally conservative. They do not prove the full runtime
defaults for every feature gate used deeper in the app.

## Environment Notes

- This workspace did not have Bun installed at reconstruction time, so the script was
  added but not executed here.
- The public `v2.1.88` repository tag supplies repo scaffolding, but not the recovered
  CLI `src/` tree; the source code in this directory still comes from the published
  sourcemap.
