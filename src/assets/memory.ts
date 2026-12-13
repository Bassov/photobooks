import { scanMemoryFilesInWorker } from './scanClient'
import { fileWithRelativePath } from './resolveRelativeFile'
import type {
  AssetSource,
  AssetSourceFailure,
  AssetSourceFailureCode,
  AssetSourceResult,
  ScannedEntry,
} from './types'

/**
 * One seeded file. `body` is the picked `File` (or a Blob over seeded bytes):
 * size comes from `body.size`, bytes are read only by `readForHash`, so a
 * seed never pulls the whole photo into memory.
 */
interface MemoryFile {
  body: Blob
  mtimeMs: number
  corrupted?: boolean
}

export type MemoryAssetSource = AssetSource & {
  /**
   * Seed a file under `rootId`. Pass the picked `File` / `Blob` (kept as is,
   * no body read); an `ArrayBuffer` is copied into a Blob.
   */
  seedFile: (
    rootId: string,
    relativePath: string,
    body: Blob | ArrayBuffer,
    mtimeMs: number,
  ) => void
  seedCorrupted: (rootId: string, relativePath: string) => void
  setPermissionRequired: (required: boolean) => void
}

function failure(code: AssetSourceFailureCode): AssetSourceFailure {
  return { ok: false, code }
}

function success<T>(value: T): AssetSourceResult<T> {
  return { ok: true, value }
}

export function createMemoryAssetSource(): MemoryAssetSource {
  const roots = new Map<string, Map<string, MemoryFile>>()
  let permissionRequired = false

  const rootFor = (rootId: string): Map<string, MemoryFile> => {
    let root = roots.get(rootId)
    if (!root) {
      root = new Map()
      roots.set(rootId, root)
    }
    return root
  }

  const lookup = (
    rootId: string,
    relativePath: string,
  ): AssetSourceResult<MemoryFile> => {
    if (permissionRequired) {
      return failure('permission-required')
    }
    const file = roots.get(rootId)?.get(relativePath)
    if (!file) {
      return failure('not-found')
    }
    if (file.corrupted === true) {
      return failure('corrupted')
    }
    return success(file)
  }

  return {
    seedFile(rootId, relativePath, body, mtimeMs) {
      rootFor(rootId).set(relativePath, {
        // Blob parts are copied at construction, so a caller that later
        // mutates its ArrayBuffer cannot change the seeded file.
        body: body instanceof Blob ? body : new Blob([body]),
        mtimeMs,
      })
    },
    seedCorrupted(rootId, relativePath) {
      rootFor(rootId).set(relativePath, {
        body: new Blob([]),
        mtimeMs: 0,
        corrupted: true,
      })
    },
    setPermissionRequired(required: boolean) {
      permissionRequired = required
    },
    async scanRoot(rootId) {
      if (permissionRequired) {
        return failure('permission-required')
      }
      const root = roots.get(rootId)
      if (!root) {
        return failure('not-found')
      }
      const files = [...root.entries()]
        .filter(([, file]) => file.corrupted !== true)
        .map(([relativePath, file]) => ({
          relativePath,
          byteSize: file.body.size,
          mtimeMs: file.mtimeMs,
        }))
      try {
        const entries: ScannedEntry[] = await scanMemoryFilesInWorker(files)
        return success(entries)
      } catch {
        return failure('corrupted')
      }
    },
    resolveFile(rootId, relativePath) {
      const found = lookup(rootId, relativePath)
      if (!found.ok) {
        return Promise.resolve(found)
      }
      const slash = relativePath.lastIndexOf('/')
      const name = slash >= 0 ? relativePath.slice(slash + 1) : relativePath
      // A File over the stored Blob shares its data: no body read or copy.
      return Promise.resolve(
        success(
          fileWithRelativePath(
            new File([found.value.body], name, {
              lastModified: found.value.mtimeMs,
            }),
            relativePath,
          ),
        ),
      )
    },
    async readForHash(rootId, relativePath) {
      const found = lookup(rootId, relativePath)
      if (!found.ok) {
        return found
      }
      // The one place bytes are read; nothing here keeps them. A picked File
      // removed or changed on disk since the pick rejects (NotReadableError).
      try {
        return success(await found.value.body.arrayBuffer())
      } catch {
        return failure('not-found')
      }
    },
  }
}
