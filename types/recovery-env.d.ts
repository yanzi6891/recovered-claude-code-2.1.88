declare function require(id: string): any

declare const MACRO: {
  VERSION: string
  BUILD_TIME?: string
  FEEDBACK_CHANNEL?: string
  ISSUES_EXPLAINER?: string
  PACKAGE_URL?: string
  NATIVE_PACKAGE_URL?: string
  VERSION_CHANGELOG?: string
  [key: string]: string | undefined
}

declare const Bun: {
  build?: (options: any) => Promise<any>
  embeddedFiles?: unknown[]
  WebView?: unknown
  gc?: (force?: boolean) => void
  hash: (input: unknown, seed?: unknown) => number | bigint
  listen?: <T = unknown>(options: any) => { port: number; stop: (force?: boolean) => void }
  spawn?: (...args: any[]) => any
  stringWidth?: (input: string) => number
  which?: (input: string, options?: any) => string | null
  wrapAnsi?: (input: string, columns: number, options?: any) => string
  generateHeapSnapshot?: (...args: any[]) => ArrayBuffer | Uint8Array | Buffer
  JSONL?: {
    parseChunk?: (...args: any[]) => any
  }
  YAML?: {
    parse: (input: string) => unknown
  }
  semver?: {
    order: (a: string, b: string) => number
    satisfies: (version: string, range: string) => boolean
  }
  [key: string]: any
}

declare module 'bun:bundle' {
  interface Registry {}
  type KnownFeatureName = Registry extends { features: infer Features }
    ? Features extends string
      ? Features
      : string
    : string

  export function feature(name: KnownFeatureName): boolean
}

declare module 'bun:ffi' {
  const ffi: any
  export = ffi
}

declare module '*.node' {
  const nativeModule: any
  export = nativeModule
}

declare namespace React {
  type ReactNode = any
  type ReactElement = any
  type FC<P = any> = any
  type ComponentType<P = any> = any
  type Dispatch<A = any> = any
  type SetStateAction<S> = any
  type MutableRefObject<T = any> = any
  type RefObject<T = any> = any
  type CSSProperties = Record<string, any>
  type KeyboardEvent<T = any> = any
  type MouseEvent<T = any> = any
  type ChangeEvent<T = any> = any
  type FormEvent<T = any> = any
}

declare namespace JSX {
  interface Element {}
  interface ElementClass {}
  interface IntrinsicElements {
    [elemName: string]: any
  }
}

declare module 'react/jsx-runtime' {
  export const Fragment: any
  export function jsx(type: any, props: any, key?: any): any
  export function jsxs(type: any, props: any, key?: any): any
}

declare module 'react/jsx-dev-runtime' {
  export const Fragment: any
  export function jsxDEV(
    type: any,
    props: any,
    key: any,
    isStaticChildren: boolean,
    source: any,
    self: any,
  ): any
}
