#!/usr/bin/env node

import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.dirname(scriptDir);

const publishedPackageJsonPath = path.join(projectRoot, 'package.json');
const metadataPath = path.join(scriptDir, 'project-metadata.json');
const outputManifestPath = path.join(projectRoot, 'package.recovered.json');
const inferredDepsPath = path.join(scriptDir, 'inferred-dependencies.json');
const buildabilityPath = path.join(scriptDir, 'BUILDABILITY.md');
const recoveredMacrosPath = path.join(scriptDir, 'recovered-macros.json');

const typeOnlyUnbundled = [
  '@anthropic-ai/claude-agent-sdk',
  'type-fest',
  'vscode-languageserver-protocol',
  'vscode-languageserver-types',
];

const runtimeUnbundled = ['cacache'];

const nativeOptional = [
  'audio-capture-napi',
  'color-diff-napi',
  'image-processor-napi',
  'modifiers-napi',
  'sharp',
  'url-handler-napi',
];

function toSortedEntries(entries, compare) {
  return [...entries].sort(compare);
}

function makeDependencyRecord(name, importSites, bundledSourceFiles, notes = []) {
  return {
    name,
    importSites,
    bundledSourceFiles,
    notes,
  };
}

async function main() {
  const publishedPackage = JSON.parse(
    await readFile(publishedPackageJsonPath, 'utf8'),
  );
  const metadata = JSON.parse(await readFile(metadataPath, 'utf8'));

  const inferred = metadata.inferredBareImports ?? {};
  const bundled = metadata.bundledNodeModules ?? {};

  const typeOnly = toSortedEntries(
    typeOnlyUnbundled.map(name => [
      name,
      makeDependencyRecord(name, inferred[name] ?? 0, bundled[name] ?? 0, [
        'Observed only as type imports in recovered source.',
      ]),
    ]),
    (a, b) => a[0].localeCompare(b[0]),
  );

  const runtimeLazy = toSortedEntries(
    runtimeUnbundled.map(name => [
      name,
      makeDependencyRecord(name, inferred[name] ?? 0, bundled[name] ?? 0, [
        'Referenced by recovered source but not embedded in restored node_modules.',
      ]),
    ]),
    (a, b) => a[0].localeCompare(b[0]),
  );

  const native = toSortedEntries(
    nativeOptional.map(name => [
      name,
      makeDependencyRecord(name, inferred[name] ?? 0, bundled[name] ?? 0, [
        'Native or platform-specific runtime dependency.',
      ]),
    ]),
    (a, b) => a[0].localeCompare(b[0]),
  );

  const exclusions = new Set([
    ...typeOnlyUnbundled,
    ...runtimeUnbundled,
    ...nativeOptional,
  ]);

  const runtimeBundled = toSortedEntries(
    Object.entries(inferred)
      .filter(([name]) => bundled[name] && !exclusions.has(name))
      .map(([name, importSites]) => [
        name,
        makeDependencyRecord(name, importSites, bundled[name]),
      ]),
    (a, b) => {
      if (b[1].importSites !== a[1].importSites) {
        return b[1].importSites - a[1].importSites;
      }
      return a[0].localeCompare(b[0]);
    },
  );

  const unknowns = toSortedEntries(
    Object.entries(inferred)
      .filter(([name]) => !bundled[name] && !exclusions.has(name))
      .map(([name, importSites]) => [
        name,
        {
          name,
          importSites,
          reason:
            'Likely false positive from prompt/comment/example text, or a dependency not embedded in the bundle.',
        },
      ]),
    (a, b) => {
      if (b[1].importSites !== a[1].importSites) {
        return b[1].importSites - a[1].importSites;
      }
      return a[0].localeCompare(b[0]);
    },
  );

  const inventory = {
    generatedAt: new Date().toISOString(),
    source: {
      metadata: metadataPath,
      publishedPackage: publishedPackageJsonPath,
    },
    runtimeBundled: runtimeBundled.map(([, record]) => record),
    runtimeUnbundled: runtimeLazy.map(([, record]) => record),
    typeOnlyUnbundled: typeOnly.map(([, record]) => record),
    nativeOptional: native.map(([, record]) => record),
    suspiciousOrUnconfirmed: unknowns.map(([, record]) => record),
  };

  const recoveredMacros = {
    recoveredAt: new Date().toISOString(),
    source: 'Recovered from published package metadata and inlined values observed in _recovery/cli.js.',
    values: {
      VERSION: publishedPackage.version,
      PACKAGE_URL: publishedPackage.name,
      README_URL: 'https://code.claude.com/docs/en/overview',
      ISSUES_EXPLAINER:
        'report the issue at https://github.com/anthropics/claude-code/issues',
      FEEDBACK_CHANNEL: 'https://github.com/anthropics/claude-code/issues',
      BUILD_TIME: '2026-03-30T21:59:52Z',
      VERSION_CHANGELOG: null,
      NATIVE_PACKAGE_URL: null,
    },
    confidence: {
      VERSION: 'high',
      PACKAGE_URL: 'high',
      README_URL: 'high',
      ISSUES_EXPLAINER: 'high',
      FEEDBACK_CHANNEL: 'high',
      BUILD_TIME: 'high',
      VERSION_CHANGELOG: 'unknown',
      NATIVE_PACKAGE_URL: 'unknown',
    },
    notes: [
      'VERSION and PACKAGE_URL align with the published package metadata.',
      'README_URL, ISSUES_EXPLAINER, FEEDBACK_CHANNEL, and BUILD_TIME were observed as inlined values in the bundled cli.js.',
      'VERSION_CHANGELOG appears to be supplied only for certain builds (for example internal builds) and is not recoverable here.',
      'NATIVE_PACKAGE_URL is referenced by the source but no authoritative public value was embedded in the recovered bundle.',
    ],
  };

  const recoveredManifest = {
    name: publishedPackage.name,
    version: `${publishedPackage.version}-recovered`,
    private: true,
    type: publishedPackage.type ?? 'module',
    description: `${publishedPackage.description} [recovered project skeleton]`,
    author: publishedPackage.author,
    license: publishedPackage.license,
    homepage: publishedPackage.homepage,
    bugs: publishedPackage.bugs,
    engines: publishedPackage.engines,
    packageManager: 'bun',
    scripts: {
      'recovery:metadata': 'node _recovery/infer-project-metadata.mjs',
      'recovery:manifest': 'node _recovery/generate-recovered-manifest.mjs',
    },
    optionalDependencies: publishedPackage.optionalDependencies ?? {},
    'x-recovery': {
      sourceBundleVersion: publishedPackage.version,
      tsconfig: './tsconfig.json',
      projectGuide: './_recovery/PROJECT_GUIDE.md',
      buildabilityReport: './_recovery/BUILDABILITY.md',
      inferredDependencies: './_recovery/inferred-dependencies.json',
      recoveredMacros: './_recovery/recovered-macros.json',
      notes: [
        'This is not the original upstream package.json.',
        'Exact dependency versions outside published optionalDependencies could not be recovered from the sourcemap alone.',
        'Build-time macros (MACRO.*) and Bun feature flags are used throughout the source tree.',
      ],
      candidateEntrypoints: [
        'src/entrypoints/cli.tsx',
        'src/main.tsx',
        'src/entrypoints/init.ts',
        'src/entrypoints/mcp.ts',
      ],
    },
    'x-inferredDependenciesSummary': {
      runtimeBundledCount: inventory.runtimeBundled.length,
      runtimeUnbundledCount: inventory.runtimeUnbundled.length,
      typeOnlyUnbundledCount: inventory.typeOnlyUnbundled.length,
      nativeOptionalCount: inventory.nativeOptional.length,
      suspiciousCount: inventory.suspiciousOrUnconfirmed.length,
    },
  };

  const buildabilityLines = [
    '# Buildability Report',
    '',
    'This report describes what is currently recoverable into a source project and what still blocks a faithful rebuild.',
    '',
    '## What Exists',
    '',
    '- Full restored `src/` tree from `cli.js.map` with `sourcesContent`.',
    '- Restored bundled third-party source under `node_modules/` for packages preserved inside the bundle.',
    '- Restored TypeScript wrappers for packaged native modules under `vendor/*-src`.',
    '- Published package metadata (`package.json`, `bun.lock`, `README.md`, `LICENSE.md`, `sdk-tools.d.ts`).',
    '- Recovery-focused editor configuration (`tsconfig.json`) and ambient declarations under `types/`.',
    '',
    '## Likely Build Characteristics',
    '',
    '- Bun is part of the original toolchain: the source imports `bun:bundle`, uses Bun runtime APIs, and the package ships with `bun.lock`.',
    '- The distributed CLI itself targets Node 18+ at runtime, but build-time dead-code elimination depends on Bun feature flags.',
    '- The source expects build-time macros such as `MACRO.VERSION`, `MACRO.PACKAGE_URL`, and `MACRO.NATIVE_PACKAGE_URL`.',
    '',
    '## Known Missing Pieces',
    '',
    '- Exact dependency versions for most runtime packages.',
    '- Original build scripts and Bun compile/bundle commands.',
    '- Original linting, formatting, and test configuration.',
    '- Original CI, release, and packaging automation.',
    '- Original sources for native `.node` addons; only wrappers and packaged binaries are available here.',
    '',
    '## Dependency Recovery Status',
    '',
    `- Bundled runtime dependencies observed from imports: ${inventory.runtimeBundled.length}`,
    `- Runtime dependencies referenced but not embedded in restored node_modules: ${inventory.runtimeUnbundled.length}`,
    `- Type-only dependencies referenced but not embedded: ${inventory.typeOnlyUnbundled.length}`,
    `- Native/platform-specific dependencies referenced: ${inventory.nativeOptional.length}`,
    `- Suspicious or unconfirmed import-like strings filtered out: ${inventory.suspiciousOrUnconfirmed.length}`,
    '',
    '## Recovered Build Macros',
    '',
    `- VERSION: ${recoveredMacros.values.VERSION}`,
    `- PACKAGE_URL: ${recoveredMacros.values.PACKAGE_URL}`,
    `- README_URL: ${recoveredMacros.values.README_URL}`,
    `- FEEDBACK_CHANNEL: ${recoveredMacros.values.FEEDBACK_CHANNEL}`,
    `- BUILD_TIME: ${recoveredMacros.values.BUILD_TIME}`,
    '- VERSION_CHANGELOG: not recoverable from this public build',
    '- NATIVE_PACKAGE_URL: referenced by source but not authoritatively embedded',
    '',
    '## Practical Next Steps',
    '',
    '- Pin exact package versions by comparing this tree against the corresponding upstream repository or historical lockfiles if obtained separately.',
    '- Reconstruct Bun build macros and feature flag defaults from runtime behavior and bundled output.',
    '- Decide whether the goal is readability/auditability or a fully runnable developer checkout; the latter still requires manual dependency and build recovery.',
    '',
    '## Generated Files',
    '',
    '- `package.recovered.json`: minimal recovered manifest skeleton.',
    '- `_recovery/inferred-dependencies.json`: machine-readable dependency inventory.',
    '- `_recovery/recovered-macros.json`: recovered build-time macro defaults and confidence.',
    '- `_recovery/PROJECT_GUIDE.md`: source layout and entrypoint guide.',
    '- `_recovery/project-metadata.json`: raw extracted project metadata.',
    '',
    '## Validation Notes',
    '',
    '- This workspace currently does not have `tsc` installed, so no full typecheck was executed.',
    '- The recovery artifacts are designed to support reading, indexing, and manual reconstruction first; they are not presented as an authoritative rebuild.',
    '',
  ];

  await writeFile(inferredDepsPath, `${JSON.stringify(inventory, null, 2)}\n`, 'utf8');
  await writeFile(
    recoveredMacrosPath,
    `${JSON.stringify(recoveredMacros, null, 2)}\n`,
    'utf8',
  );
  await writeFile(outputManifestPath, `${JSON.stringify(recoveredManifest, null, 2)}\n`, 'utf8');
  await writeFile(buildabilityPath, `${buildabilityLines.join('\n')}\n`, 'utf8');

  console.log(
    JSON.stringify(
      {
        wrote: [
          outputManifestPath,
          inferredDepsPath,
          recoveredMacrosPath,
          buildabilityPath,
        ],
        runtimeBundled: inventory.runtimeBundled.length,
        runtimeUnbundled: inventory.runtimeUnbundled.length,
        typeOnlyUnbundled: inventory.typeOnlyUnbundled.length,
        nativeOptional: inventory.nativeOptional.length,
        suspicious: inventory.suspiciousOrUnconfirmed.length,
      },
      null,
      2,
    ),
  );
}

main().catch(error => {
  console.error(error instanceof Error ? error.stack ?? error.message : String(error));
  process.exitCode = 1;
});
