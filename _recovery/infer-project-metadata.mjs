#!/usr/bin/env node

import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.dirname(scriptDir);
const sourceRoots = [path.join(projectRoot, 'src'), path.join(projectRoot, 'vendor')];
const recoveryDir = path.join(projectRoot, '_recovery');
const typesDir = path.join(projectRoot, 'types');

const builtinBases = new Set([
  'assert',
  'async_hooks',
  'buffer',
  'child_process',
  'crypto',
  'dns',
  'events',
  'fs',
  'fs/promises',
  'http',
  'https',
  'inspector',
  'module',
  'net',
  'os',
  'path',
  'path/posix',
  'path/win32',
  'perf_hooks',
  'process',
  'readline',
  'readline/promises',
  'stream',
  'stream/web',
  'tls',
  'tty',
  'url',
  'util',
  'v8',
  'vm',
  'zlib',
]);

function normalizeSlash(filePath) {
  return filePath.split(path.sep).join('/');
}

function isPlausiblePackageSpecifier(specifier) {
  return /^[@A-Za-z0-9][@A-Za-z0-9._/-]*$/.test(specifier);
}

function isBuiltinSpecifier(specifier) {
  if (builtinBases.has(specifier)) {
    return true;
  }
  if (specifier.startsWith('node:')) {
    return builtinBases.has(specifier.slice('node:'.length));
  }
  return false;
}

async function walk(dir) {
  const entries = await readdir(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await walk(fullPath)));
      continue;
    }
    if (/\.(?:ts|tsx|js|jsx|mjs|cjs)$/.test(entry.name)) {
      files.push(fullPath);
    }
  }
  return files;
}

function sortObjectByNumericValueDescending(input) {
  return Object.fromEntries(
    [...Object.entries(input)].sort((a, b) => {
      if (b[1] !== a[1]) {
        return b[1] - a[1];
      }
      return a[0].localeCompare(b[0]);
    }),
  );
}

function stripTypePrefix(token) {
  return token.replace(/^type\s+/, '').trim();
}

function parseNamedImports(clause) {
  const braceMatch = clause.match(/\{([\s\S]*?)\}/);
  if (!braceMatch) {
    return [];
  }
  return braceMatch[1]
    .split(',')
    .map(part => stripTypePrefix(part.trim()))
    .map(part => part.split(/\s+as\s+/i)[0]?.trim() ?? '')
    .filter(Boolean)
    .filter(name => /^[$A-Z_a-z][$\w]*$/.test(name));
}

function registerBuiltinClause(moduleMap, specifier, clause) {
  const info =
    moduleMap.get(specifier) ??
    { names: new Set(), hasDefaultLikeImport: false };

  for (const name of parseNamedImports(clause)) {
    info.names.add(name);
  }

  const clauseWithoutNamed = clause.replace(/\{[\s\S]*?\}/, '').replace(/,\s*$/, '').trim();
  if (clauseWithoutNamed) {
    info.hasDefaultLikeImport = true;
  }

  moduleMap.set(specifier, info);
}

function addCount(map, key) {
  map.set(key, (map.get(key) ?? 0) + 1);
}

function hardcodedEntrypoints() {
  return [
    {
      path: 'src/entrypoints/cli.tsx',
      role: 'Bootstrap CLI entrypoint that handles fast paths before loading the full app.',
    },
    {
      path: 'src/main.tsx',
      role: 'Primary CLI runtime: command parsing, REPL, startup orchestration, and UI launch.',
    },
    {
      path: 'src/entrypoints/init.ts',
      role: 'Shared startup initialization: config loading, telemetry bootstrap, cleanup, and environment setup.',
    },
    {
      path: 'src/entrypoints/mcp.ts',
      role: 'MCP server entrypoint exposing Claude Code tools over stdio.',
    },
    {
      path: 'src/commands.ts',
      role: 'Central command registry for slash commands and CLI subcommands.',
    },
    {
      path: 'src/tools.ts',
      role: 'Central tool registry and feature-gated tool loading.',
    },
    {
      path: 'src/skills/bundled/index.ts',
      role: 'Registration point for bundled built-in skills.',
    },
    {
      path: 'src/query.ts',
      role: 'Main query/runtime loop used by the assistant conversation flow.',
    },
    {
      path: 'src/tasks.ts',
      role: 'Task mode entrypoint and task-oriented execution plumbing.',
    },
  ];
}

async function main() {
  const files = [];
  for (const root of sourceRoots) {
    files.push(...(await walk(root)));
  }

  const topLevelCounts = new Map();
  const sourceAreaCounts = new Map();
  const bareImportUsage = new Map();
  const featureFlags = new Map();
  const macroKeys = new Map();
  const builtinModules = new Map();
  let aliasImportCount = 0;
  let bunImportCount = 0;

  const staticImportRe =
    /(?:^|\n)\s*(?:import|export)\s+([\s\S]*?)\s+from\s+['"]([^'"]+)['"]/g;
  const dynamicImportRe = /\bimport\(\s*['"]([^'"]+)['"]\s*\)/g;
  const requireRe = /\brequire\(\s*['"]([^'"]+)['"]\s*\)/g;
  const featureRe = /\bfeature\(\s*['"]([^'"]+)['"]\s*\)/g;
  const macroRe = /\bMACRO\.([A-Z0-9_]+)/g;

  for (const filePath of files) {
    const relativePath = normalizeSlash(path.relative(projectRoot, filePath));
    const topLevelDir = relativePath.split('/')[0];
    addCount(topLevelCounts, topLevelDir);
    if (relativePath.startsWith('src/')) {
      const srcRelative = relativePath.slice('src/'.length);
      const area = srcRelative.includes('/') ? srcRelative.split('/')[0] : '[src-root]';
      addCount(sourceAreaCounts, area);
    } else if (relativePath.startsWith('vendor/')) {
      const vendorRelative = relativePath.slice('vendor/'.length);
      const area = vendorRelative.includes('/') ? `vendor/${vendorRelative.split('/')[0]}` : '[vendor-root]';
      addCount(sourceAreaCounts, area);
    }

    const content = await readFile(filePath, 'utf8');

    for (const match of content.matchAll(featureRe)) {
      addCount(featureFlags, match[1]);
    }

    for (const match of content.matchAll(macroRe)) {
      addCount(macroKeys, match[1]);
    }

    for (const match of content.matchAll(staticImportRe)) {
      const clause = match[1]?.trim() ?? '';
      const specifier = match[2];

      if (specifier === 'bun:bundle') {
        bunImportCount += 1;
      }
      if (specifier.startsWith('src/')) {
        aliasImportCount += 1;
      }
      if (isBuiltinSpecifier(specifier)) {
        registerBuiltinClause(builtinModules, specifier, clause);
        continue;
      }
      if (
        specifier.startsWith('.') ||
        specifier.startsWith('src/') ||
        specifier.startsWith('bun:') ||
        specifier.startsWith('node:')
      ) {
        continue;
      }
      const packageName = specifier.startsWith('@')
        ? specifier.split('/').slice(0, 2).join('/')
        : specifier.split('/')[0];
      addCount(bareImportUsage, packageName);
    }

    for (const regex of [dynamicImportRe, requireRe]) {
      for (const match of content.matchAll(regex)) {
        const specifier = match[1];
        if (!specifier) {
          continue;
        }
        if (!isPlausiblePackageSpecifier(specifier)) {
          continue;
        }
        if (specifier === 'bun:bundle') {
          bunImportCount += 1;
        }
        if (specifier.startsWith('src/')) {
          aliasImportCount += 1;
        }
        if (isBuiltinSpecifier(specifier)) {
          continue;
        }
        if (
          specifier.startsWith('.') ||
          specifier.startsWith('src/') ||
          specifier.startsWith('node:') ||
          specifier.startsWith('bun:')
        ) {
          continue;
        }
        const packageName = specifier.startsWith('@')
          ? specifier.split('/').slice(0, 2).join('/')
          : specifier.split('/')[0];
        addCount(bareImportUsage, packageName);
      }
    }
  }

  const nodeModulePackages = new Map();
  const recoveredNodeModules = await walk(path.join(projectRoot, 'node_modules'));
  for (const filePath of recoveredNodeModules) {
    const relativePath = normalizeSlash(path.relative(path.join(projectRoot, 'node_modules'), filePath));
    const parts = relativePath.split('/');
    const packageName = relativePath.startsWith('@')
      ? parts.slice(0, 2).join('/')
      : parts[0];
    addCount(nodeModulePackages, packageName);
  }

  const metadata = {
    generatedAt: new Date().toISOString(),
    projectRoot,
    sourceFileCount: files.length,
    topLevelSourceGroups: sortObjectByNumericValueDescending(
      Object.fromEntries(topLevelCounts),
    ),
    sourceAreas: sortObjectByNumericValueDescending(
      Object.fromEntries(sourceAreaCounts),
    ),
    inferredBareImports: sortObjectByNumericValueDescending(
      Object.fromEntries(bareImportUsage),
    ),
    bundledNodeModules: sortObjectByNumericValueDescending(
      Object.fromEntries(nodeModulePackages),
    ),
    featureFlags: sortObjectByNumericValueDescending(
      Object.fromEntries(featureFlags),
    ),
    macroKeys: sortObjectByNumericValueDescending(
      Object.fromEntries(macroKeys),
    ),
    aliasImportCount,
    bunImportCount,
    candidateEntrypoints: hardcodedEntrypoints(),
  };

  const builtinDeclLines = [
    '// Generated by _recovery/infer-project-metadata.mjs',
    '// Minimal recovery declarations for Node built-in modules referenced by the recovered source tree.',
    '',
  ];

  for (const [specifier, info] of [...builtinModules.entries()].sort((a, b) =>
    a[0].localeCompare(b[0]),
  )) {
    builtinDeclLines.push(`declare module '${specifier}' {`);
    for (const name of [...info.names].sort((a, b) => a.localeCompare(b))) {
      builtinDeclLines.push(`  export const ${name}: any`);
      builtinDeclLines.push(`  export type ${name} = any`);
    }
    builtinDeclLines.push('  const defaultExport: any');
    builtinDeclLines.push('  export default defaultExport');
    builtinDeclLines.push('}');
    builtinDeclLines.push('');
  }

  const topGroups = Object.entries(metadata.sourceAreas)
    .slice(0, 12)
    .map(([name, count]) => `- \`${name}\`: ${count} files`)
    .join('\n');
  const topPackages = Object.entries(metadata.inferredBareImports)
    .slice(0, 20)
    .map(([name, count]) => `- \`${name}\`: ${count} import sites`)
    .join('\n');
  const topFeatures = Object.entries(metadata.featureFlags)
    .slice(0, 20)
    .map(([name, count]) => `- \`${name}\`: ${count} references`)
    .join('\n');
  const macroSummary = Object.entries(metadata.macroKeys)
    .slice(0, 12)
    .map(([name, count]) => `- \`${name}\`: ${count} references`)
    .join('\n');
  const entrypointSummary = metadata.candidateEntrypoints
    .map(
      item =>
        `- \`${item.path}\`: ${item.role}`,
    )
    .join('\n');

  const guide = [
    '# Project Guide',
    '',
    'This file is generated from the recovered source tree and describes the project as restored from the published sourcemap.',
    '',
    '## Key Facts',
    '',
    `- Source files scanned: ${metadata.sourceFileCount}`,
    `- Internal \`src/*\` alias import count: ${metadata.aliasImportCount}`,
    `- \`bun:bundle\` import count: ${metadata.bunImportCount}`,
    '- Root `package.json` is the published package manifest, not the original development manifest.',
    '',
    '## Likely Entrypoints',
    '',
    entrypointSummary,
    '',
    '## Largest Source Areas',
    '',
    topGroups || '- No source groups found',
    '',
    '## Most Referenced External Packages',
    '',
    topPackages || '- No external package imports found',
    '',
    '## Feature Flags Seen In Source',
    '',
    topFeatures || '- No Bun feature flags found',
    '',
    '## Build Macros Seen In Source',
    '',
    macroSummary || '- No build macros found',
    '',
    '## Recovery Notes',
    '',
    '- `tsconfig.json` in the project root is a recovery-oriented editor config, inferred from import patterns.',
    '- `types/recovery-env.d.ts` and `types/recovery-node-builtins.d.ts` are compatibility shims for recovered analysis, not authoritative upstream type definitions.',
    '- Dependency versions are still not recoverable from the sourcemap alone because bundled package `package.json` files were not embedded.',
    '',
  ].join('\n');

  await mkdir(typesDir, { recursive: true });
  await writeFile(
    path.join(typesDir, 'recovery-node-builtins.d.ts'),
    `${builtinDeclLines.join('\n')}\n`,
    'utf8',
  );
  await writeFile(
    path.join(recoveryDir, 'project-metadata.json'),
    `${JSON.stringify(metadata, null, 2)}\n`,
    'utf8',
  );
  await writeFile(path.join(recoveryDir, 'PROJECT_GUIDE.md'), `${guide}\n`, 'utf8');

  console.log(
    JSON.stringify(
      {
        wrote: [
          normalizeSlash(path.join(typesDir, 'recovery-node-builtins.d.ts')),
          normalizeSlash(path.join(recoveryDir, 'project-metadata.json')),
          normalizeSlash(path.join(recoveryDir, 'PROJECT_GUIDE.md')),
        ],
        sourceFileCount: metadata.sourceFileCount,
        aliasImportCount: metadata.aliasImportCount,
        bunImportCount: metadata.bunImportCount,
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
