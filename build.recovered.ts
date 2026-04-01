#!/usr/bin/env bun

import { existsSync, mkdirSync, readFileSync, rmSync } from 'fs'
import { dirname, join, resolve } from 'path'
import process from 'process'
import { fileURLToPath } from 'url'

type TargetName = 'cli' | 'mcp'
type SourceMapMode = 'none' | 'inline' | 'external' | 'linked'

type RecoveredMacrosFile = {
  values: Record<string, string | null>
}

type FeaturePreset = {
  name?: string
  description?: string
  enabledFeatures?: string[]
  disabledFeaturesObserved?: string[]
  notes?: string[]
}

type BuildOptions = {
  clean: boolean
  features: string[]
  minify: boolean
  outdir: string
  presetPath: string | null
  sourcemap: SourceMapMode
  targets: TargetName[]
}

const projectRoot = dirname(fileURLToPath(import.meta.url))
const defaultPresetPath = join(
  projectRoot,
  '_recovery',
  'build-presets',
  'published-cli-fast-path.json',
)

const targets: Record<
  TargetName,
  {
    banner?: string
    entrypoint: string
    outputFile: string
  }
> = {
  cli: {
    banner: '#!/usr/bin/env node',
    entrypoint: join(projectRoot, 'src', 'entrypoints', 'cli.tsx'),
    outputFile: 'cli.js',
  },
  mcp: {
    entrypoint: join(projectRoot, 'src', 'entrypoints', 'mcp.ts'),
    outputFile: 'mcp.js',
  },
}

function printHelp(): void {
  console.log(`Usage:
  bun run build.recovered.ts --target cli
  bun run build.recovered.ts --all

Options:
  --target <cli|mcp>      Build a single recovered entrypoint
  --all                   Build all recovered entrypoints
  --outdir <dir>          Output directory (default: dist)
  --features A,B,C        Additional Bun feature flags to enable
  --sourcemap <mode>      none | inline | external | linked (default: external)
  --no-preset             Do not apply the inferred published fast-path preset
  --preset <path>         Override the default preset JSON
  --clean                 Remove the output directory before building
  --no-minify             Disable minification
  --help                  Show this help message

Environment:
  RECOVERED_FEATURES                 Extra comma-separated feature flags
  RECOVERED_MACRO_<NAME>=<value>     Override any recovered MACRO value
`)
}

function parseTargetName(value: string): TargetName {
  if (value === 'cli' || value === 'mcp') return value
  throw new Error(`Unknown target: ${value}`)
}

function parseCsv(value: string | undefined): string[] {
  if (!value) return []
  return value
    .split(',')
    .map(part => part.trim())
    .filter(Boolean)
}

function parseArgs(argv: string[]): BuildOptions {
  const options: BuildOptions = {
    clean: false,
    features: [],
    minify: true,
    outdir: join(projectRoot, 'dist'),
    presetPath: defaultPresetPath,
    sourcemap: 'external',
    targets: [],
  }

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i]

    if (arg === '--help' || arg === '-h') {
      printHelp()
      process.exit(0)
    }

    if (arg === '--all') {
      options.targets = ['cli', 'mcp']
      continue
    }

    if (arg === '--clean') {
      options.clean = true
      continue
    }

    if (arg === '--no-minify') {
      options.minify = false
      continue
    }

    if (arg === '--no-preset') {
      options.presetPath = null
      continue
    }

    if (arg.startsWith('--target=')) {
      options.targets.push(parseTargetName(arg.slice('--target='.length)))
      continue
    }

    if (arg === '--target') {
      i += 1
      options.targets.push(parseTargetName(argv[i] ?? ''))
      continue
    }

    if (arg.startsWith('--outdir=')) {
      options.outdir = resolve(projectRoot, arg.slice('--outdir='.length))
      continue
    }

    if (arg === '--outdir') {
      i += 1
      options.outdir = resolve(projectRoot, argv[i] ?? '')
      continue
    }

    if (arg.startsWith('--preset=')) {
      options.presetPath = resolve(projectRoot, arg.slice('--preset='.length))
      continue
    }

    if (arg === '--preset') {
      i += 1
      options.presetPath = resolve(projectRoot, argv[i] ?? '')
      continue
    }

    if (arg.startsWith('--features=')) {
      options.features.push(...parseCsv(arg.slice('--features='.length)))
      continue
    }

    if (arg === '--features') {
      i += 1
      options.features.push(...parseCsv(argv[i]))
      continue
    }

    if (arg.startsWith('--sourcemap=')) {
      options.sourcemap = arg.slice('--sourcemap='.length) as SourceMapMode
      continue
    }

    if (arg === '--sourcemap') {
      i += 1
      options.sourcemap = (argv[i] ?? 'external') as SourceMapMode
      continue
    }

    throw new Error(`Unknown argument: ${arg}`)
  }

  if (options.targets.length === 0) {
    options.targets.push('cli')
  }

  const envFeatures = parseCsv(process.env.RECOVERED_FEATURES)
  options.features = [...new Set([...options.features, ...envFeatures])]
  options.targets = [...new Set(options.targets)]

  return options
}

function loadJsonFile<T>(path: string): T {
  return JSON.parse(readFileSync(path, 'utf8')) as T
}

function loadRecoveredMacros(): Record<string, string | null> {
  const recovered = loadJsonFile<RecoveredMacrosFile>(
    join(projectRoot, '_recovery', 'recovered-macros.json'),
  )
  return recovered.values
}

function loadPreset(path: string | null): FeaturePreset | null {
  if (!path) return null
  if (!existsSync(path)) {
    throw new Error(`Preset not found: ${path}`)
  }
  return loadJsonFile<FeaturePreset>(path)
}

function buildDefineMap(
  recoveredMacros: Record<string, string | null>,
): Record<string, string> {
  const define: Record<string, string> = {}

  for (const [name, recoveredValue] of Object.entries(recoveredMacros)) {
    const envOverride = process.env[`RECOVERED_MACRO_${name}`]
    const finalValue =
      envOverride !== undefined
        ? envOverride === 'null'
          ? null
          : envOverride
        : recoveredValue

    define[`MACRO.${name}`] =
      finalValue === null ? 'null' : JSON.stringify(finalValue)
  }

  return define
}

function describePreset(preset: FeaturePreset | null): string {
  if (!preset) return 'no preset'
  return preset.name ? `${preset.name}` : 'custom preset'
}

async function main(): Promise<void> {
  const options = parseArgs(process.argv.slice(2))
  const preset = loadPreset(options.presetPath)
  const recoveredMacros = loadRecoveredMacros()
  const enabledFeatures = [
    ...new Set([...(preset?.enabledFeatures ?? []), ...options.features]),
  ]
  const define = buildDefineMap(recoveredMacros)

  if (options.clean && existsSync(options.outdir)) {
    rmSync(options.outdir, { force: true, recursive: true })
  }

  mkdirSync(options.outdir, { recursive: true })

  console.log(
    `[build.recovered] targets=${options.targets.join(',')} outdir=${options.outdir}`,
  )
  console.log(
    `[build.recovered] preset=${describePreset(preset)} features=${enabledFeatures.length}`,
  )

  for (const targetName of options.targets) {
    const target = targets[targetName]
    const config: Record<string, unknown> = {
      define,
      entrypoints: [target.entrypoint],
      format: 'esm',
      minify: options.minify,
      naming: target.outputFile,
      outdir: options.outdir,
      packages: 'bundle',
      root: join(projectRoot, 'src', 'entrypoints'),
      sourcemap: options.sourcemap,
      splitting: false,
      target: 'node',
      tsconfig: join(projectRoot, 'tsconfig.json'),
    }

    if (enabledFeatures.length > 0) {
      config.features = enabledFeatures
    }

    if (target.banner) {
      config.banner = target.banner
    }

    const result = await (Bun as any).build(config)
    const logCount = Array.isArray(result?.logs) ? result.logs.length : 0

    console.log(
      `[build.recovered] built ${targetName} -> ${join(options.outdir, target.outputFile)} (${logCount} logs)`,
    )
  }

  if (preset?.disabledFeaturesObserved?.length) {
    console.log(
      `[build.recovered] observed absent in published CLI fast path: ${preset.disabledFeaturesObserved.join(', ')}`,
    )
  }
}

main().catch(error => {
  console.error('[build.recovered] failed')
  console.error(error)
  process.exit(1)
})
