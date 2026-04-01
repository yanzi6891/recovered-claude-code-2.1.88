// Minimal ambient stubs for third-party type-only imports that were not
// preserved in the recovered public bundle.

declare module '@anthropic-ai/claude-agent-sdk' {
  export type PermissionMode =
    | 'default'
    | 'acceptEdits'
    | 'bypassPermissions'
    | 'plan'
    | 'auto'
    | 'dontAsk'
}

declare module 'cacache' {
  export interface Entry {
    key: string
    integrity?: string
    metadata?: unknown
    size?: number
    time: number
  }

  export interface RmOptions {
    removeFully?: boolean
    time?: number
  }

  export interface LsFunction {
    (cachePath: string): Promise<Record<string, Entry>>
    stream(cachePath: string): AsyncIterable<Entry>
  }

  export interface RmFunction {
    (cachePath: string, key: string, options?: RmOptions): Promise<void>
    entry(cachePath: string, key: string, options?: RmOptions): Promise<void>
  }

  export const ls: LsFunction
  export const rm: RmFunction

  const _default: {
    ls: LsFunction
    rm: RmFunction
  }

  export default _default
}

declare module 'color-diff-napi' {
  export * from '../src/native-ts/color-diff/index.js'
}

declare module 'type-fest' {
  export type Except<T, Keys extends keyof any> = Pick<T, Exclude<keyof T, Keys>>

  export type IsEqual<A, B> = (<T>() => T extends A ? 1 : 2) extends <
    T,
  >() => T extends B ? 1 : 2
    ? (<T>() => T extends B ? 1 : 2) extends <T>() => T extends A ? 1 : 2
      ? true
      : false
    : false
}

declare module 'vscode-languageserver-types' {
  export interface Position {
    line: number
    character: number
  }

  export interface Range {
    start: Position
    end: Position
  }

  export interface Location {
    uri: string
    range: Range
  }

  export interface LocationLink {
    targetUri: string
    targetRange: Range
    targetSelectionRange?: Range
  }

  export type MarkedString =
    | string
    | {
        language: string
        value: string
      }

  export interface MarkupContent {
    kind: string
    value: string
  }

  export interface Hover {
    contents: MarkupContent | MarkedString | MarkedString[]
    range?: Range
  }

  export type SymbolKind = number

  export interface DocumentSymbol {
    name: string
    kind: SymbolKind
    range: Range
    selectionRange?: Range
    detail?: string
    children?: DocumentSymbol[]
  }

  export interface SymbolInformation {
    name: string
    kind: SymbolKind
    location: Location
    containerName?: string
  }

  export interface CallHierarchyItem {
    name: string
    kind: SymbolKind
    uri: string
    range: Range
    selectionRange?: Range
    detail?: string
  }

  export interface CallHierarchyIncomingCall {
    from: CallHierarchyItem
    fromRanges: Range[]
  }

  export interface CallHierarchyOutgoingCall {
    to: CallHierarchyItem
    fromRanges: Range[]
  }
}

declare module 'vscode-languageserver-protocol' {
  import type { Range } from 'vscode-languageserver-types'

  export interface ServerCapabilities {
    [key: string]: unknown
  }

  export interface InitializeResult {
    capabilities: ServerCapabilities
  }

  export interface InitializeParams {
    processId: number | null
    initializationOptions?: unknown
    workspaceFolders?: Array<{
      uri: string
      name: string
    }> | null
    rootPath?: string | null
    rootUri?: string | null
    capabilities?: Record<string, unknown>
  }

  export interface Diagnostic {
    message: string
    severity?: number
    range: Range
    source?: string
    code?: string | number
  }

  export interface PublishDiagnosticsParams {
    uri: string
    diagnostics: Diagnostic[]
  }
}
