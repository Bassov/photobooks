/** Exports go into `<library folder>/exports/` (Designer Spec pdf-export D8). */
export const EXPORTS_DIR = 'exports'

export type ExportWriteErrorCode = 'access' | 'full' | 'other'

export interface ExportWritable {
  write: (data: Uint8Array) => Promise<void>
  close: () => Promise<void>
  /** Drops what was written; a same-name file stays as it was. */
  abort: () => Promise<void>
}

export interface ExportFileHandle {
  readonly kind: 'file'
  readonly name: string
  getFile: () => Promise<Blob>
  createWritable: () => Promise<ExportWritable>
}

/** The File System Access subset the writer needs; a Chromium `FileSystemDirectoryHandle` fits it. */
export interface ExportDirectoryHandle {
  getDirectoryHandle: (
    name: string,
    options?: { create?: boolean },
  ) => Promise<ExportDirectoryHandle>
  getFileHandle: (
    name: string,
    options?: { create?: boolean },
  ) => Promise<ExportFileHandle>
  removeEntry: (name: string) => Promise<void>
}

export type ExportWriteResult =
  | { ok: true; file: ExportFileHandle }
  | { ok: false; code: ExportWriteErrorCode }

/** An export file written chunk by chunk, in order. */
export interface ExportStream {
  /** Queues the next chunk; writes run one at a time, none after a failure. */
  write: (chunk: Uint8Array) => void
  /**
   * After the queued writes: replaces a same-name file with the written one,
   * or gives the first failure's code (opening included) and leaves it;
   * a file this export created is removed.
   */
  close: () => Promise<ExportWriteResult>
  /** After the queued writes: drops them; a same-name file stays, a new one goes. */
  abort: () => Promise<void>
}

/**
 * Streams `<library>/exports/<name>`, creating `exports/`. The file opens
 * with the first queued step, so a refused or missing (`null`) folder shows
 * on `close`. The platform rejects names with a path separator, `.` or `..`.
 */
export function openExport(
  library: Promise<ExportDirectoryHandle | null>,
  name: string,
): ExportStream {
  let failure: { error: unknown } | undefined
  const fail = (error: unknown) => {
    failure ??= { error }
  }
  // `exports/` once this export made the file there.
  let created: ExportDirectoryHandle | undefined
  const target = (async () => {
    const root = await library
    if (root === null) {
      throw new DOMException('No library folder', 'NotAllowedError')
    }
    const exports = await root.getDirectoryHandle(EXPORTS_DIR, {
      create: true,
    })
    const existed = await exports.getFileHandle(name).then(
      () => true,
      (error: unknown) => {
        if (error instanceof Error && error.name === 'NotFoundError') {
          return false
        }
        throw error
      },
    )
    // Chromium makes an empty file here at once; a failed first export removes it.
    const file = await exports.getFileHandle(name, { create: true })
    if (!existed) created = exports
    return { file, writable: await file.createWritable() }
  })()
  let queue = target.then(() => undefined, fail)
  const drop = async () => {
    await target.then(({ writable }) => writable.abort()).catch(() => undefined)
    await created?.removeEntry(name).catch(() => undefined)
  }

  return {
    write: (chunk) => {
      queue = queue
        .then(async () => {
          if (failure === undefined) await (await target).writable.write(chunk)
        })
        .catch(fail)
    },
    close: async () => {
      await queue
      try {
        if (failure !== undefined) throw failure.error
        const { file, writable } = await target
        await writable.close()
        // A finished file stays, an abort after it included.
        created = undefined
        return { ok: true, file }
      } catch (error) {
        await drop()
        return { ok: false, code: exportErrorCode(error) }
      }
    },
    abort: async () => {
      await queue
      await drop()
    },
  }
}

/** Failure code for an error thrown while writing an export. */
export function exportErrorCode(error: unknown): ExportWriteErrorCode {
  const name = error instanceof Error ? error.name : ''
  if (name === 'NotAllowedError' || name === 'SecurityError') return 'access'
  if (name === 'QuotaExceededError') return 'full'
  return 'other'
}
