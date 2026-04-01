# Project Guide

This file is generated from the recovered source tree and describes the project as restored from the published sourcemap.

## Key Facts

- Source files scanned: 1906
- Internal `src/*` alias import count: 1086
- `bun:bundle` import count: 196
- Root `package.json` is the published package manifest, not the original development manifest.

## Likely Entrypoints

- `src/entrypoints/cli.tsx`: Bootstrap CLI entrypoint that handles fast paths before loading the full app.
- `src/main.tsx`: Primary CLI runtime: command parsing, REPL, startup orchestration, and UI launch.
- `src/entrypoints/init.ts`: Shared startup initialization: config loading, telemetry bootstrap, cleanup, and environment setup.
- `src/entrypoints/mcp.ts`: MCP server entrypoint exposing Claude Code tools over stdio.
- `src/commands.ts`: Central command registry for slash commands and CLI subcommands.
- `src/tools.ts`: Central tool registry and feature-gated tool loading.
- `src/skills/bundled/index.ts`: Registration point for bundled built-in skills.
- `src/query.ts`: Main query/runtime loop used by the assistant conversation flow.
- `src/tasks.ts`: Task mode entrypoint and task-oriented execution plumbing.

## Largest Source Areas

- `utils`: 564 files
- `components`: 389 files
- `commands`: 207 files
- `tools`: 184 files
- `services`: 130 files
- `hooks`: 104 files
- `ink`: 96 files
- `bridge`: 31 files
- `constants`: 21 files
- `skills`: 20 files
- `cli`: 19 files
- `[src-root]`: 18 files

## Most Referenced External Packages

- `react`: 1151 import sites
- `@anthropic-ai/sdk`: 135 import sites
- `zod`: 128 import sites
- `lodash-es`: 124 import sites
- `figures`: 89 import sites
- `axios`: 62 import sites
- `chalk`: 47 import sites
- `@modelcontextprotocol/sdk`: 44 import sites
- `diff`: 19 import sites
- `execa`: 16 import sites
- `usehooks-ts`: 14 import sites
- `strip-ansi`: 12 import sites
- `@ant/computer-use-mcp`: 10 import sites
- `@opentelemetry/api`: 10 import sites
- `semver`: 8 import sites
- `ws`: 8 import sites
- `chokidar`: 6 import sites
- `undici`: 6 import sites
- `@alcalzone/ansi-tokenize`: 5 import sites
- `highlight.js`: 5 import sites

## Feature Flags Seen In Source

- `KAIROS`: 156 references
- `TRANSCRIPT_CLASSIFIER`: 110 references
- `TEAMMEM`: 53 references
- `BASH_CLASSIFIER`: 49 references
- `VOICE_MODE`: 49 references
- `KAIROS_BRIEF`: 39 references
- `PROACTIVE`: 37 references
- `COORDINATOR_MODE`: 32 references
- `BRIDGE_MODE`: 29 references
- `CONTEXT_COLLAPSE`: 23 references
- `EXPERIMENTAL_SKILL_SEARCH`: 21 references
- `KAIROS_CHANNELS`: 21 references
- `BUDDY`: 18 references
- `UDS_INBOX`: 18 references
- `CHICAGO_MCP`: 16 references
- `HISTORY_SNIP`: 16 references
- `MONITOR_TOOL`: 13 references
- `CACHED_MICROCOMPACT`: 12 references
- `COMMIT_ATTRIBUTION`: 12 references
- `AGENT_TRIGGERS`: 11 references

## Build Macros Seen In Source

- `VERSION`: 97 references
- `PACKAGE_URL`: 25 references
- `FEEDBACK_CHANNEL`: 8 references
- `NATIVE_PACKAGE_URL`: 8 references
- `BUILD_TIME`: 5 references
- `VERSION_CHANGELOG`: 3 references
- `ISSUES_EXPLAINER`: 2 references

## Recovery Notes

- `tsconfig.json` in the project root is a recovery-oriented editor config, inferred from import patterns.
- `types/recovery-env.d.ts` and `types/recovery-node-builtins.d.ts` are compatibility shims for recovered analysis, not authoritative upstream type definitions.
- Dependency versions are still not recoverable from the sourcemap alone because bundled package `package.json` files were not embedded.

