// Recovery-time global runtime declarations used to keep tsc productive on the
// reconstructed tree without requiring the full original type dependency set.

interface Disposable {
  [Symbol.dispose](): void
}

interface AsyncDisposable {
  [Symbol.asyncDispose](): PromiseLike<void>
}

interface PromiseWithResolvers<T> {
  promise: Promise<T>
  resolve: (value: T | PromiseLike<T>) => void
  reject: (reason?: unknown) => void
}

interface PromiseConstructor {
  withResolvers<T>(): PromiseWithResolvers<T>
}

type Buffer = any

interface BufferConstructor {
  from: (...args: any[]) => Buffer
  alloc: (...args: any[]) => Buffer
  allocUnsafe: (...args: any[]) => Buffer
  concat: (...args: any[]) => Buffer
  byteLength: (...args: any[]) => number
  isBuffer: (value: unknown) => boolean
}

declare const Buffer: BufferConstructor

declare const process: NodeJS.Process

declare function setTimeout(
  handler: (...args: any[]) => void,
  timeout?: number,
  ...args: any[]
): NodeJS.Timeout

declare function clearTimeout(
  timeoutId: NodeJS.Timeout | number | undefined,
): void

declare function setInterval(
  handler: (...args: any[]) => void,
  timeout?: number,
  ...args: any[]
): NodeJS.Timeout

declare function clearInterval(
  timeoutId: NodeJS.Timeout | number | undefined,
): void

declare function setImmediate(
  handler: (...args: any[]) => void,
  ...args: any[]
): NodeJS.Immediate

declare function clearImmediate(
  immediateId: NodeJS.Immediate | undefined,
): void

declare namespace NodeJS {
  interface ProcessEnv {
    [key: string]: string | undefined
  }

  interface ErrnoException extends Error {
    code?: string
    errno?: number
    path?: string
    syscall?: string
    [key: string]: any
  }

  interface ReadStream {
    isTTY?: boolean
    on: (...args: any[]) => any
    off: (...args: any[]) => any
    pause: () => void
    resume: () => void
    setRawMode?: (mode: boolean) => void
    [key: string]: any
  }

  interface WriteStream {
    columns?: number
    isTTY?: boolean
    on: (...args: any[]) => any
    off: (...args: any[]) => any
    write: (...args: any[]) => any
    [key: string]: any
  }

  interface Process {
    argv: string[]
    cwd: () => string
    env: ProcessEnv
    exit: (code?: number) => never
    platform: string
    stderr: WriteStream
    stdin: ReadStream
    stdout: WriteStream
    versions?: Record<string, string>
    [key: string]: any
  }

  interface Timeout {
    hasRef?: () => boolean
    ref: () => Timeout
    refresh?: () => Timeout
    unref: () => Timeout
    [key: string]: any
  }

  interface Immediate {
    hasRef?: () => boolean
    ref: () => Immediate
    unref: () => Immediate
    [key: string]: any
  }
}

declare module 'node:async_hooks' {
  export * from 'async_hooks'
}

declare module 'node:buffer' {
  export * from 'buffer'
}

declare module 'node:child_process' {
  export * from 'child_process'
}

declare module 'node:crypto' {
  export * from 'crypto'
  export { default } from 'crypto'
}

declare module 'node:dns' {
  export * from 'dns'
}

declare module 'node:events' {
  export * from 'events'
}

declare module 'node:fs' {
  export * from 'fs'
}

declare module 'node:fs/promises' {
  export * from 'fs/promises'
}

declare module 'node:http' {
  export * from 'http'
}

declare module 'node:https' {
  export * from 'https'
}

declare module 'node:module' {
  export * from 'module'
}

declare module 'node:path/posix' {
  export * from 'path/posix'
}

declare module 'node:path/win32' {
  export * from 'path/win32'
}

declare module 'node:perf_hooks' {
  export * from 'perf_hooks'
}

declare module 'node:process' {
  const processModule: NodeJS.Process
  export default processModule
}

declare module 'node:readline' {
  export * from 'readline'
}

declare module 'node:stream' {
  export * from 'stream'
}

declare module 'node:tls' {
  export * from 'tls'
}

declare module 'node:tty' {
  export * from 'tty'
}

declare module 'node:url' {
  export * from 'url'
}

declare module 'node:util' {
  export * from 'util'
}

declare module 'node:v8' {
  export * from 'v8'
}

declare module 'node:zlib' {
  export * from 'zlib'
}
