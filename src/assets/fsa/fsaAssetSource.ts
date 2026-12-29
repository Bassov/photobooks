import {
  type PortionHooks,
  scanDirectoryInPortions,
  scanDirectoryInWorker,
} from '../scanClient'
import { fileWithRelativePath } from '../resolveRelativeFile'
import type {
  AssetSource,
  AssetSourceFailure,
  AssetSourceFailureCode,
  AssetSourceResult,
  ScannedEntry,
} from '../types'
import type { AssetDirectoryHandle, AssetFileHandle } from './handles'
import {
  fromFileSystemDirectoryHandle,
  isBrowserDirectoryHandle,
} from './handles'

export type FsaAssetSource = AssetSource & {
  setPermissionRequired: (required: boolean) => void
  /**
   * `scanRoot` that hands the first importable photo (by name) and the walked
   * files in portions over as they come; the portions are the whole list.
   */
  scanRootInPortions: (
    id: string,
    hooks: PortionHooks,
  ) => Promise<AssetSourceResult<undefined>>
}

function failure(code: AssetSourceFailureCode): AssetSourceFailure {
  return { ok: false, code }
}

function success<T>(value: T): AssetSourceResult<T> {
  return { ok: true, value }
}

async function resolveAssetFile(
  root: AssetDirectoryHandle,
  relativePath: string,
): Promise<AssetFileHandle | undefined> {
  const parts = relativePath.split('/').filter((part) => part.length > 0)
  const fileName = parts.pop()
  if (!fileName) {
    return undefined
  }
  let dir = root
  for (const part of parts) {
    try {
      dir = await dir.getDirectory(part)
    } catch {
      return undefined
    }
  }
  try {
    return await dir.getFile(fileName)
  } catch {
    return undefined
  }
}

export function createFsaAssetSource(options: {
  rootId: string
  directory: AssetDirectoryHandle | FileSystemDirectoryHandle
}): FsaAssetSource {
  const { rootId } = options
  const rawDirectory = options.directory
  const directory: AssetDirectoryHandle = isBrowserDirectoryHandle(rawDirectory)
    ? fromFileSystemDirectoryHandle(rawDirectory)
    : rawDirectory
  /** Prefer posting the raw browser handle so the worker can walk via FSA. */
  const scanDirectory: AssetDirectoryHandle | FileSystemDirectoryHandle =
    isBrowserDirectoryHandle(rawDirectory) ? rawDirectory : directory
  let permissionRequired = false

  return {
    setPermissionRequired(required: boolean) {
      permissionRequired = required
    },
    async scanRoot(id) {
      if (permissionRequired) {
        return failure('permission-required')
      }
      if (id !== rootId) {
        return failure('not-found')
      }
      try {
        const entries = await scanDirectoryInWorker(scanDirectory)
        // Same File shape as resolveFile, so verify can retain it directly.
        for (const entry of entries) {
          entry.file = fileWithRelativePath(entry.file, entry.relativePath)
        }
        return success<ScannedEntry[]>(entries)
      } catch {
        return failure('corrupted')
      }
    },
    async scanRootInPortions(id, hooks) {
      if (permissionRequired) {
        return failure('permission-required')
      }
      if (id !== rootId) {
        return failure('not-found')
      }
      try {
        await scanDirectoryInPortions(scanDirectory, hooks)
        return success(undefined)
      } catch {
        return failure('corrupted')
      }
    },
    async resolveFile(id, relativePath) {
      if (permissionRequired) {
        return failure('permission-required')
      }
      if (id !== rootId) {
        return failure('not-found')
      }
      const handle = await resolveAssetFile(directory, relativePath)
      if (!handle) {
        return failure('not-found')
      }
      try {
        const file = await handle.getFile()
        return success(fileWithRelativePath(file, relativePath))
      } catch {
        return failure('corrupted')
      }
    },
    async readForHash(id, relativePath) {
      if (permissionRequired) {
        return failure('permission-required')
      }
      if (id !== rootId) {
        return failure('not-found')
      }
      const handle = await resolveAssetFile(directory, relativePath)
      if (!handle) {
        return failure('not-found')
      }
      try {
        const file = await handle.getFile()
        return success(await file.arrayBuffer())
      } catch {
        return failure('corrupted')
      }
    },
  }
}
