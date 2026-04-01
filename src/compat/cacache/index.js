import { createHash } from 'crypto'
import { appendFile, mkdir, readdir, readFile, rm as rmPath } from 'fs/promises'
import { dirname, join } from 'path'

const INDEX_VERSION = 5

function hash(input, algorithm) {
  return createHash(algorithm).update(input).digest('hex')
}

function hashEntry(serializedEntry) {
  return hash(serializedEntry, 'sha1')
}

function hashKey(key) {
  return hash(key, 'sha256')
}

function hashToSegments(hashedKey) {
  return [hashedKey.slice(0, 2), hashedKey.slice(2, 4), hashedKey.slice(4)]
}

function bucketDir(cachePath) {
  return join(cachePath, `index-v${INDEX_VERSION}`)
}

function bucketPath(cachePath, key) {
  return join(bucketDir(cachePath), ...hashToSegments(hashKey(key)))
}

async function readdirOrEmpty(pathname) {
  try {
    return await readdir(pathname, { withFileTypes: true })
  } catch (error) {
    if (
      error &&
      typeof error === 'object' &&
      'code' in error &&
      (error.code === 'ENOENT' || error.code === 'ENOTDIR')
    ) {
      return []
    }
    throw error
  }
}

function parseBucketEntries(contents) {
  const entries = []

  for (const line of contents.split('\n')) {
    if (!line) {
      continue
    }

    const separatorIndex = line.indexOf('\t')
    if (separatorIndex <= 0) {
      continue
    }

    const entryHash = line.slice(0, separatorIndex)
    const serializedEntry = line.slice(separatorIndex + 1)
    if (hashEntry(serializedEntry) !== entryHash) {
      continue
    }

    try {
      const entry = JSON.parse(serializedEntry)
      if (entry && typeof entry.key === 'string') {
        entries.push(entry)
      }
    } catch {}
  }

  return entries
}

function formatEntry(entry) {
  if (!entry.integrity) {
    return null
  }

  return {
    key: entry.key,
    integrity: entry.integrity,
    size: entry.size,
    time: typeof entry.time === 'number' ? entry.time : 0,
    metadata: entry.metadata,
  }
}

async function* lsStream(cachePath) {
  for (const bucket of await readdirOrEmpty(bucketDir(cachePath))) {
    if (!bucket.isDirectory()) {
      continue
    }

    const bucketPathname = join(bucketDir(cachePath), bucket.name)
    for (const subbucket of await readdirOrEmpty(bucketPathname)) {
      if (!subbucket.isDirectory()) {
        continue
      }

      const subbucketPathname = join(bucketPathname, subbucket.name)
      for (const entryFile of await readdirOrEmpty(subbucketPathname)) {
        if (!entryFile.isFile()) {
          continue
        }

        const entryPathname = join(subbucketPathname, entryFile.name)
        let contents
        try {
          contents = await readFile(entryPathname, 'utf8')
        } catch (error) {
          if (
            error &&
            typeof error === 'object' &&
            'code' in error &&
            error.code === 'ENOENT'
          ) {
            continue
          }
          throw error
        }

        const latestByKey = new Map()
        for (const entry of parseBucketEntries(contents)) {
          latestByKey.set(entry.key, entry)
        }

        for (const entry of latestByKey.values()) {
          const formattedEntry = formatEntry(entry)
          if (formattedEntry) {
            yield formattedEntry
          }
        }
      }
    }
  }
}

async function lsEntries(cachePath) {
  const entries = {}
  for await (const entry of lsStream(cachePath)) {
    entries[entry.key] = entry
  }
  return entries
}

async function rmEntry(cachePath, key, options = {}) {
  const entryPath = bucketPath(cachePath, key)

  if (options.removeFully) {
    await rmPath(entryPath, { recursive: true, force: true })
    return
  }

  const tombstone = JSON.stringify({
    key,
    integrity: null,
    time: options.time || Date.now(),
  })

  await mkdir(dirname(entryPath), { recursive: true })
  await appendFile(entryPath, `\n${hashEntry(tombstone)}\t${tombstone}`)
}

export const ls = Object.assign(lsEntries, {
  stream: lsStream,
})

export const rm = Object.assign(rmEntry, {
  entry: rmEntry,
})

export default {
  ls,
  rm,
}
