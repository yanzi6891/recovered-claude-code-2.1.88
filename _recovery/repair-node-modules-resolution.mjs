import { createRequire } from 'module'
import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  statSync,
  writeFileSync,
} from 'fs'
import { dirname, join, relative, resolve } from 'path'
import { fileURLToPath } from 'url'

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const nodeModulesRoot = join(projectRoot, 'node_modules')
const srcRoot = join(projectRoot, 'src')
const typesRoot = join(projectRoot, 'types')
const outputManifestPath = join(
  projectRoot,
  '_recovery',
  'node-modules-resolution-repair.json',
)
const outputAuditPath = join(
  projectRoot,
  '_recovery',
  'node-modules-specifier-audit.json',
)

const requireFromProject = createRequire(join(projectRoot, 'package.json'))

const packageLikeSpecifierRe =
  /^(@[a-z0-9_.-]+\/[a-z0-9_.-]+(?:\/[A-Za-z0-9._/-]+)?|[A-Za-z0-9_.-]+(?:\/[A-Za-z0-9._/-]+)?)$/
const sourceFileRe = /\.(?:ts|tsx|js|mjs|cjs)$/
const declarationFileRe = /\.d\.ts$/
const explicitCandidateOverrides = {
  '@ant/claude-for-chrome-mcp::': ['src/index.ts'],
  '@ant/computer-use-input::': ['js/index.js'],
  '@ant/computer-use-mcp::': ['src/index.ts'],
  '@ant/computer-use-swift::': ['js/index.js'],
  'audio-capture-napi::': ['$project/vendor/audio-capture-src/index.ts'],
  '@growthbook/growthbook::': ['dist/esm/index.mjs'],
  'bidi-js::': ['dist/bidi.js'],
  'cacache::': ['$project/src/compat/cacache/index.js'],
  'chokidar::': ['esm/index.js'],
  'color-diff-napi::': ['$project/src/native-ts/color-diff/index.ts'],
  'fflate::': ['esm/index.mjs'],
  'fuse.js::': ['dist/fuse.mjs'],
  'image-processor-napi::': ['$project/vendor/image-processor-src/index.ts'],
  'lodash-es::': ['lodash.js'],
  'modifiers-napi::': ['$project/vendor/modifiers-napi-src/index.ts'],
  'qrcode::': ['lib/server.js'],
  'sharp::': ['lib/index.js'],
  'signal-exit::': ['dist/mjs/index.js'],
  'turndown::': ['lib/turndown.cjs.js'],
  'url-handler-napi::': ['$project/vendor/url-handler-src/index.ts'],
  'vscode-jsonrpc::node.js': ['lib/node/main.js'],
  'xss::': ['lib/index.js'],
}

function isCommentOnlyMatch(text, index) {
  const lineStart = text.lastIndexOf('\n', index - 1) + 1
  const prefix = text.slice(lineStart, index)
  const trimmedPrefix = prefix.trimStart()
  return (
    trimmedPrefix.startsWith('//') ||
    trimmedPrefix.startsWith('*') ||
    trimmedPrefix.startsWith('/*')
  )
}

function collectAmbientModuleDeclarations(dir, sink) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const fullPath = join(dir, entry.name)
    if (entry.isDirectory()) {
      collectAmbientModuleDeclarations(fullPath, sink)
      continue
    }

    if (!entry.isFile() || !declarationFileRe.test(entry.name)) {
      continue
    }

    const text = readFileSync(fullPath, 'utf8')
    const moduleRe = /declare\s+module\s+['"]([^'"]+)['"]/g
    let match
    while ((match = moduleRe.exec(text))) {
      const specifier = match[1]
      if (!specifier || !packageLikeSpecifierRe.test(specifier)) {
        continue
      }
      sink.set(specifier, fullPath)
    }
  }
}

function collectSpecifiers(dir, sink) {
  const importRe =
    /import\s+(?:type\s+)?(?:[^'"`]*?\sfrom\s*)?['"]([^'"`]+)['"]|export\s+(?:type\s+)?[^'"`]*?\sfrom\s*['"]([^'"`]+)['"]|import\s*\(\s*['"]([^'"`]+)['"]\s*\)|require\s*\(\s*['"]([^'"`]+)['"]\s*\)/g

  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const fullPath = join(dir, entry.name)
    if (entry.isDirectory()) {
      collectSpecifiers(fullPath, sink)
      continue
    }

    if (!entry.isFile() || !sourceFileRe.test(entry.name)) {
      continue
    }

    const text = readFileSync(fullPath, 'utf8')
    let match
    while ((match = importRe.exec(text))) {
      if (isCommentOnlyMatch(text, match.index)) {
        continue
      }

      const specifier = match[1] || match[2] || match[3] || match[4]
      if (!specifier) continue
      if (
        specifier.startsWith('.') ||
        specifier.startsWith('/') ||
        specifier.startsWith('node:') ||
        specifier.startsWith('bun:') ||
        specifier.startsWith('src/') ||
        specifier.startsWith('vendor/')
      ) {
        continue
      }
      if (!packageLikeSpecifierRe.test(specifier)) {
        continue
      }
      sink.add(specifier)
    }
  }
}

function splitSpecifier(specifier) {
  if (specifier.startsWith('@')) {
    const parts = specifier.split('/')
    return {
      packageName: parts.slice(0, 2).join('/'),
      subpath: parts.slice(2).join('/'),
    }
  }

  const parts = specifier.split('/')
  return {
    packageName: parts[0],
    subpath: parts.slice(1).join('/'),
  }
}

function packageRootDir(packageName) {
  return join(nodeModulesRoot, ...packageName.split('/'))
}

function explicitOverrideKey(packageName, subpath) {
  return `${packageName}::${subpath || ''}`
}

function resolveDirectoryEntry(pathname) {
  if (!existsSync(pathname)) return null
  if (!statSync(pathname).isDirectory()) return pathname

  for (const candidate of ['index.mjs', 'index.js', 'index.cjs']) {
    const fullPath = join(pathname, candidate)
    if (existsSync(fullPath)) return fullPath
  }

  return null
}

function getCandidatePaths(packageName, subpath) {
  const packageDir = packageRootDir(packageName)
  const overrideCandidates =
    explicitCandidateOverrides[explicitOverrideKey(packageName, subpath)] ?? null

  if (overrideCandidates) {
    return overrideCandidates
      .map(relativePath =>
        relativePath.startsWith('$project/')
          ? join(projectRoot, relativePath.slice('$project/'.length))
          : join(packageDir, relativePath),
      )
      .map(resolveDirectoryEntry)
      .filter(pathname => pathname && existsSync(pathname))
  }

  const candidates = []
  const push = relativePath => candidates.push(join(packageDir, relativePath))
  const packageBasename = packageName.split('/').pop()

  if (!subpath) {
    push('index.js')
    push('index.mjs')
    push('index.cjs')
    push('wrapper.mjs')
    push('build/index.js')
    push('lib/index.js')
    push('lib/index.mjs')
    push('libesm/index.js')
    push('source/index.js')
    push('src/index.ts')
    push('src/index.tsx')
    push('src/index.js')
    push('src/index.mjs')
    push('js/index.js')
    push('js/index.mjs')
    push('esm/index.js')
    push('esm/index.mjs')
    push('dist/index.mjs')
    push('dist/esm/index.mjs')
    push('dist/mjs/index.js')
    push('build/src/index.js')
    push('dist/esm/index.js')
    push('dist/index.js')
    push('dist-cjs/index.js')
    if (packageBasename) {
      push(`${packageBasename}.js`)
      push(`${packageBasename}.mjs`)
      push(join('dist', `${packageBasename}.js`))
      push(join('dist', `${packageBasename}.mjs`))
      push(join('lib', `${packageBasename}.js`))
      push(join('lib', `${packageBasename}.esm.js`))
    }
    if (packageName === 'react') push('cjs/react.production.js')
    if (packageName === 'react-reconciler') {
      push('cjs/react-reconciler.production.js')
    }
  } else {
    push(subpath)
    push(`${subpath}.js`)
    push(`${subpath}.mjs`)
    push(join('lib', subpath))
    push(join('lib', `${subpath}.js`))
    push(join('lib', `${subpath}.mjs`))
    push(join('dist', subpath))
    push(join('dist', `${subpath}.js`))
    push(join('dist', `${subpath}.mjs`))
    push(join('dist-cjs', subpath))
    push(join('dist-cjs', `${subpath}.js`))
    push(join('dist-cjs', `${subpath}.mjs`))
    push(join('libesm', subpath))
    push(join('libesm', `${subpath}.js`))
    push(join('libesm', `${subpath}.mjs`))
    push(join('dist/esm', subpath))
    push(join('dist/esm', `${subpath}.js`))
    push(join('dist/esm', `${subpath}.mjs`))
    push(join('build/src', subpath))
    push(join('build/src', `${subpath}.js`))
    push(join('build/src', `${subpath}.mjs`))
    push(join('source', subpath))
    push(join('source', `${subpath}.js`))
    push(join('source', `${subpath}.mjs`))
    push(join('src', subpath))
    push(join('src', `${subpath}.ts`))
    push(join('src', `${subpath}.tsx`))
    push(join('src', `${subpath}.js`))
    push(join('src', `${subpath}.mjs`))
    push(join('src', subpath, 'index.ts'))
    push(join('src', subpath, 'index.tsx'))
    push(join('src', subpath, 'index.js'))
    push(join('src', subpath, 'index.mjs'))
    push(join('js', subpath))
    push(join('js', `${subpath}.js`))
    push(join('js', `${subpath}.mjs`))
    push(join('esm', subpath))
    push(join('esm', `${subpath}.js`))
    push(join('esm', `${subpath}.mjs`))

    const ext = subpath.match(/\.[^.]+$/)?.[0]
    if (ext) {
      const withoutExt = subpath.slice(0, -ext.length)
      const basename = withoutExt.split('/').pop()
      if (basename) {
        push(join(withoutExt, `${basename}${ext}`))
        const swappedExt = ext === '.js' ? '.mjs' : ext === '.mjs' ? '.js' : null
        if (swappedExt) {
          push(join(withoutExt, `${basename}${swappedExt}`))
        }
        push(join('lib', withoutExt, `${basename}${ext}`))
        push(join('dist', withoutExt, `${basename}${ext}`))
        push(join('dist-cjs', withoutExt, `${basename}${ext}`))
        push(join('dist/esm', withoutExt, `${basename}${ext}`))
        push(join('build/src', withoutExt, `${basename}${ext}`))
        push(join('source', withoutExt, `${basename}${ext}`))
        push(join('src', withoutExt, `${basename}.ts`))
        push(join('src', withoutExt, `${basename}.tsx`))
        push(join('js', withoutExt, `${basename}${ext}`))
        push(join('esm', withoutExt, `${basename}${ext}`))
        if (swappedExt) {
          push(join('lib', withoutExt, `${basename}${swappedExt}`))
          push(join('dist', withoutExt, `${basename}${swappedExt}`))
          push(join('dist-cjs', withoutExt, `${basename}${swappedExt}`))
          push(join('dist/esm', withoutExt, `${basename}${swappedExt}`))
          push(join('build/src', withoutExt, `${basename}${swappedExt}`))
          push(join('source', withoutExt, `${basename}${swappedExt}`))
        }
      }
    }

    if (packageName === 'react' && subpath === 'compiler-runtime') {
      push('cjs/react-compiler-runtime.production.js')
    }
    if (
      packageName === 'react-reconciler' &&
      subpath === 'constants.js'
    ) {
      push('cjs/react-reconciler-constants.production.js')
    }
  }

  return candidates
    .map(resolveDirectoryEntry)
    .filter(pathname => pathname && existsSync(pathname))
}

function detectModuleKind(pathname) {
  const normalizedPath = pathname.replace(/\\/g, '/')
  if (pathname.endsWith('.mjs')) return 'esm'
  if (pathname.endsWith('.esm.js')) return 'esm'
  const text = readFileSync(pathname, 'utf8').slice(0, 4096)

  if (
    normalizedPath.includes('/libesm/') ||
    /\bmodule\.exports\b/.test(text) ||
    /\bexports\./.test(text) ||
    /Object\.defineProperty\(exports,/.test(text) ||
    /\brequire\(/.test(text)
  ) {
    if (
      normalizedPath.includes('/libesm/') ||
      /^\s*import\s/m.test(text) ||
      /^\s*export\s/m.test(text)
    ) {
      return 'esm'
    }
    return 'cjs'
  }

  if (
    /^\s*import\s/m.test(text) ||
    /^\s*export\s/m.test(text) ||
    normalizedPath.includes('/dist/esm/') ||
    normalizedPath.includes('/dist/mjs/') ||
    normalizedPath.includes('/esm/') ||
    normalizedPath.includes('/source/') ||
    normalizedPath.includes('/src/')
  ) {
    return 'esm'
  }

  return 'cjs'
}

function toPosixRelative(fromFile, targetFile) {
  let value = relative(dirname(fromFile), targetFile).replace(/\\/g, '/')
  if (!value.startsWith('.')) value = `./${value}`
  return value
}

function writeIfChanged(pathname, contents) {
  if (existsSync(pathname)) {
    const current = readFileSync(pathname, 'utf8')
    if (current === contents) return false
  }

  mkdirSync(dirname(pathname), { recursive: true })
  writeFileSync(pathname, contents, 'utf8')
  return true
}

function ensurePackageJson(packageDir, manifestPatch) {
  const packageJsonPath = join(packageDir, 'package.json')
  let manifest = {}

  if (existsSync(packageJsonPath)) {
    manifest = JSON.parse(readFileSync(packageJsonPath, 'utf8'))
  }

  const next = {
    ...manifest,
    ...manifestPatch,
  }

  if (manifestPatch.imports) {
    next.imports = {
      ...(manifest.imports || {}),
      ...manifestPatch.imports,
    }
  }

  const serialized = `${JSON.stringify(next, null, 2)}\n`
  return {
    changed: writeIfChanged(packageJsonPath, serialized),
    path: packageJsonPath,
  }
}

function wrapperDestination(packageDir, subpath) {
  if (!subpath) return null
  if (subpath.endsWith('.js') || subpath.endsWith('.mjs') || subpath.endsWith('.cjs')) {
    return join(packageDir, subpath)
  }
  return join(packageDir, subpath, 'index.js')
}

function isWithinPackageDir(packageDir, targetPath) {
  const relTarget = relative(packageDir, targetPath)
  return relTarget !== '' && !relTarget.startsWith('..') && !relTarget.includes(':')
}

function buildWrapperContents(kind, wrapperPath, targetPath) {
  const relTarget = toPosixRelative(wrapperPath, targetPath)
  if (kind === 'cjs') {
    return `module.exports = require(${JSON.stringify(relTarget)});\n`
  }
  return `export * from ${JSON.stringify(relTarget)};\n`
}

function packageManifestPatch(packageName, targetRelPath, kind) {
  const patch = { name: packageName }

  if (kind === 'esm') {
    patch.type = 'module'
  }

  if (targetRelPath) {
    patch.main = targetRelPath.startsWith('.') ? targetRelPath : `./${targetRelPath}`
  }

  if (packageName === 'chalk') {
    patch.type = 'module'
    patch.imports = {
      '#ansi-styles': './source/vendor/ansi-styles/index.js',
      '#supports-color': './source/vendor/supports-color/index.js',
    }
  }

  return patch
}

function resolveSpecifier(specifier, { allowAmbientDeclarations, ambientDeclarations }) {
  try {
    return {
      resolved: requireFromProject.resolve(specifier).replace(/\\/g, '/'),
      via: 'node_modules',
    }
  } catch (error) {
    if (allowAmbientDeclarations && ambientDeclarations.has(specifier)) {
      return {
        resolved: ambientDeclarations.get(specifier).replace(/\\/g, '/'),
        via: 'ambient-module',
      }
    }
    throw error
  }
}

function resolutionAudit(specifiers, options) {
  const resolved = []
  const unresolved = []

  for (const specifier of specifiers) {
    try {
      const result = resolveSpecifier(specifier, options)
      resolved.push({ specifier, ...result })
    } catch (error) {
      unresolved.push({
        specifier,
        error: error && typeof error === 'object' && 'code' in error ? error.code : String(error),
      })
    }
  }

  return {
    totalSpecifiers: specifiers.length,
    resolvedCount: resolved.length,
    unresolvedCount: unresolved.length,
    resolvedViaAmbientModules: resolved.filter(
      entry => entry.via === 'ambient-module',
    ).length,
    resolved,
    unresolved,
  }
}

const collected = new Set()
const ambientDeclarations = new Map()
collectAmbientModuleDeclarations(typesRoot, ambientDeclarations)
collectSpecifiers(srcRoot, collected)
const orderedSpecifiers = [...collected].sort()
const before = resolutionAudit(orderedSpecifiers, {
  allowAmbientDeclarations: false,
  ambientDeclarations,
})

const generated = []

for (const specifier of orderedSpecifiers) {
  try {
    requireFromProject.resolve(specifier)
    continue
  } catch {}

  const { packageName, subpath } = splitSpecifier(specifier)
  const packageDir = packageRootDir(packageName)

  const matches = getCandidatePaths(packageName, subpath)
  if (matches.length !== 1) continue

  const targetPath = matches[0]
  const targetRel = relative(packageDir, targetPath).replace(/\\/g, '/')
  const targetKind = detectModuleKind(targetPath)

  let packageJsonResult = null

  if (!subpath) {
    const targetInsidePackage = isWithinPackageDir(packageDir, targetPath)
    if (!targetInsidePackage) {
      const wrapperPath = join(packageDir, 'index.js')
      const wrapperContents = buildWrapperContents(targetKind, wrapperPath, targetPath)
      const wrapperChanged = writeIfChanged(wrapperPath, wrapperContents)
      packageJsonResult = ensurePackageJson(
        packageDir,
        packageManifestPatch(packageName, './index.js', targetKind),
      )
      generated.push({
        specifier,
        kind: 'package-root-wrapper',
        packageName,
        packageJson: packageJsonResult.path.replace(/\\/g, '/'),
        packageJsonChanged: packageJsonResult.changed,
        wrapper: wrapperPath.replace(/\\/g, '/'),
        wrapperChanged,
        target: targetPath.replace(/\\/g, '/'),
        targetKind,
      })
      continue
    }

    packageJsonResult = ensurePackageJson(
      packageDir,
      packageManifestPatch(packageName, `./${targetRel}`, targetKind),
    )
    generated.push({
      specifier,
      kind: 'package-root',
      packageName,
      packageJson: packageJsonResult.path.replace(/\\/g, '/'),
      packageJsonChanged: packageJsonResult.changed,
      target: targetPath.replace(/\\/g, '/'),
      targetKind,
    })
    continue
  }

  const needsEsmPackageBoundary = targetKind === 'esm'
  if (needsEsmPackageBoundary || packageName === 'chalk') {
    packageJsonResult = ensurePackageJson(
      packageDir,
      packageManifestPatch(packageName, null, 'esm'),
    )
  } else if (!existsSync(join(packageDir, 'package.json'))) {
    packageJsonResult = ensurePackageJson(
      packageDir,
      packageManifestPatch(packageName, null, 'cjs'),
    )
  }

  const wrapperPath = wrapperDestination(packageDir, subpath)
  const wrapperContents = buildWrapperContents(targetKind, wrapperPath, targetPath)
  const wrapperChanged = writeIfChanged(wrapperPath, wrapperContents)

  generated.push({
    specifier,
    kind: 'subpath-wrapper',
    packageName,
    packageJson: packageJsonResult?.path?.replace(/\\/g, '/') ?? null,
    packageJsonChanged: packageJsonResult?.changed ?? false,
    wrapper: wrapperPath.replace(/\\/g, '/'),
    wrapperChanged,
    target: targetPath.replace(/\\/g, '/'),
    targetKind,
  })
}

const after = resolutionAudit(orderedSpecifiers, {
  allowAmbientDeclarations: true,
  ambientDeclarations,
})

const manifest = {
  generatedAt: new Date().toISOString(),
  before: {
    totalSpecifiers: before.totalSpecifiers,
    resolvedCount: before.resolvedCount,
    unresolvedCount: before.unresolvedCount,
  },
  after: {
    totalSpecifiers: after.totalSpecifiers,
    resolvedCount: after.resolvedCount,
    unresolvedCount: after.unresolvedCount,
    resolvedViaAmbientModules: after.resolvedViaAmbientModules,
  },
  ambientTypeStubs: [...ambientDeclarations.entries()].map(([specifier, pathname]) => ({
    specifier,
    resolved: pathname.replace(/\\/g, '/'),
  })),
  generated,
}

writeFileSync(outputManifestPath, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8')
writeFileSync(
  outputAuditPath,
  `${JSON.stringify({ before, after }, null, 2)}\n`,
  'utf8',
)

console.log(
  JSON.stringify(
    {
      generatedEntries: generated.length,
      before: manifest.before,
      after: manifest.after,
      outputManifestPath,
      outputAuditPath,
    },
    null,
    2,
  ),
)
