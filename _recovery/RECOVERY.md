# Recovery Notes

This directory was reconstructed from `D:\cc\package\cli.js.map`.

What was restored:
- Every file embedded in `cli.js.map` via `sourcesContent`.
- The published package metadata files: `package.json`, `README.md`, `LICENSE.md`, `bun.lock`, `sdk-tools.d.ts`.
- The packaged `vendor/` binaries, copied alongside the restored `vendor/*-src` TypeScript sources.

What is not guaranteed to be original:
- The root `package.json` is the published package manifest, not necessarily the original development manifest.
- Build scripts, tests, lint rules, CI config, and Git history are only recoverable if they were bundled into the sourcemap.
- Some bare package imports may still be incomplete because bundling does not preserve every npm package metadata file.

Practical use:
- This tree is suitable for source reading, navigation, auditing, and targeted manual restoration.
- If you want a fully buildable repository, the next step is to infer or recreate the missing dev tooling files.
