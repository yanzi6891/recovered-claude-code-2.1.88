#!/usr/bin/env node

import { copyFile, mkdir, readdir, readFile, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';

const workspaceRoot = process.cwd();
const packageDir = path.join(workspaceRoot, 'package');
const sourceMapPath = path.join(packageDir, 'cli.js.map');
const publishedPackageJsonPath = path.join(packageDir, 'package.json');

function normalizeSourcePath(sourcePath) {
  const trimmed = sourcePath.replace(/^\.\.[\\/]/, '').replace(/^[/\\]+/, '');
  const normalized = path.normalize(trimmed);
  if (!normalized || normalized === '.' || normalized.startsWith('..') || path.isAbsolute(normalized)) {
    throw new Error(`Unsafe source path: ${sourcePath}`);
  }
  return normalized;
}

async function ensureDirForFile(filePath) {
  await mkdir(path.dirname(filePath), { recursive: true });
}

async function copyTree(sourceDir, targetDir) {
  await mkdir(targetDir, { recursive: true });
  const entries = await readdir(sourceDir, { withFileTypes: true });
  for (const entry of entries) {
    const from = path.join(sourceDir, entry.name);
    const to = path.join(targetDir, entry.name);
    if (entry.isDirectory()) {
      await copyTree(from, to);
      continue;
    }
    await ensureDirForFile(to);
    await copyFile(from, to);
  }
}

function incrementBucket(buckets, name) {
  buckets[name] = (buckets[name] ?? 0) + 1;
}

async function main() {
  const publishedPackage = JSON.parse(await readFile(publishedPackageJsonPath, 'utf8'));
  const outputRoot = path.join(workspaceRoot, `recovered-claude-code-${publishedPackage.version}`);

  const sourceMap = JSON.parse(await readFile(sourceMapPath, 'utf8'));
  if (!Array.isArray(sourceMap.sources) || !Array.isArray(sourceMap.sourcesContent)) {
    throw new Error('Invalid sourcemap: missing sources or sourcesContent');
  }
  if (sourceMap.sources.length !== sourceMap.sourcesContent.length) {
    throw new Error('Invalid sourcemap: sources and sourcesContent length mismatch');
  }

  const statsSummary = {
    recoveredAt: new Date().toISOString(),
    outputRoot,
    bundleSourceMap: sourceMapPath,
    totalSourcesInMap: sourceMap.sources.length,
    totalFilesWritten: 0,
    missingSourceContentEntries: 0,
    topLevelCounts: {},
    topLevelBytes: {},
  };

  await mkdir(outputRoot, { recursive: true });

  for (let index = 0; index < sourceMap.sources.length; index += 1) {
    const source = sourceMap.sources[index];
    const content = sourceMap.sourcesContent[index];

    if (typeof content !== 'string') {
      statsSummary.missingSourceContentEntries += 1;
      continue;
    }

    const relativePath = normalizeSourcePath(source);
    const destinationPath = path.join(outputRoot, relativePath);

    await ensureDirForFile(destinationPath);
    await writeFile(destinationPath, content, 'utf8');

    const topLevelDir = relativePath.split(path.sep)[0];
    incrementBucket(statsSummary.topLevelCounts, topLevelDir);
    statsSummary.topLevelBytes[topLevelDir] = (statsSummary.topLevelBytes[topLevelDir] ?? 0) + Buffer.byteLength(content, 'utf8');
    statsSummary.totalFilesWritten += 1;
  }

  const rootMetadataFiles = ['package.json', 'README.md', 'LICENSE.md', 'bun.lock', 'sdk-tools.d.ts'];
  for (const fileName of rootMetadataFiles) {
    const sourceFile = path.join(packageDir, fileName);
    try {
      await stat(sourceFile);
      await copyFile(sourceFile, path.join(outputRoot, fileName));
    } catch {
      // Skip metadata files that are not present in the published package.
    }
  }

  try {
    await copyTree(path.join(packageDir, 'vendor'), path.join(outputRoot, 'vendor'));
  } catch {
    // Vendor binaries are helpful but not required for source reconstruction.
  }

  const recoveryDir = path.join(outputRoot, '_recovery');
  await mkdir(recoveryDir, { recursive: true });
  await copyFile(sourceMapPath, path.join(recoveryDir, 'cli.js.map'));
  await copyFile(path.join(packageDir, 'cli.js'), path.join(recoveryDir, 'cli.js'));

  const recoveryReadme = [
    '# Recovery Notes',
    '',
    `This directory was reconstructed from \`${sourceMapPath}\`.`,
    '',
    'What was restored:',
    '- Every file embedded in `cli.js.map` via `sourcesContent`.',
    '- The published package metadata files: `package.json`, `README.md`, `LICENSE.md`, `bun.lock`, `sdk-tools.d.ts`.',
    '- The packaged `vendor/` binaries, copied alongside the restored `vendor/*-src` TypeScript sources.',
    '',
    'What is not guaranteed to be original:',
    '- The root `package.json` is the published package manifest, not necessarily the original development manifest.',
    '- Build scripts, tests, lint rules, CI config, and Git history are only recoverable if they were bundled into the sourcemap.',
    '- Some bare package imports may still be incomplete because bundling does not preserve every npm package metadata file.',
    '',
    'Practical use:',
    '- This tree is suitable for source reading, navigation, auditing, and targeted manual restoration.',
    '- If you want a fully buildable repository, the next step is to infer or recreate the missing dev tooling files.',
    '',
  ].join('\n');

  await writeFile(path.join(recoveryDir, 'RECOVERY.md'), recoveryReadme, 'utf8');
  await writeFile(path.join(recoveryDir, 'recovery-manifest.json'), `${JSON.stringify(statsSummary, null, 2)}\n`, 'utf8');

  console.log(JSON.stringify(statsSummary, null, 2));
}

main().catch(error => {
  console.error(error instanceof Error ? error.stack ?? error.message : String(error));
  process.exitCode = 1;
});
