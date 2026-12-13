interface FakeDir {
  files: Map<string, ArrayBuffer>
  /** `Date.now()` at the last `close()` of each file. */
  modified: Map<string, number>
  dirs: Map<string, FakeDir>
}

function createFakeDir(): FakeDir {
  return { files: new Map(), modified: new Map(), dirs: new Map() }
}

function toBytes(chunk: BufferSource): Uint8Array {
  return chunk instanceof ArrayBuffer
    ? new Uint8Array(chunk)
    : new Uint8Array(chunk.buffer, chunk.byteOffset, chunk.byteLength)
}

function fileHandle(node: FakeDir, child: string): FileSystemFileHandle {
  return {
    kind: 'file' as const,
    name: child,
    getFile() {
      const data = node.files.get(child) ?? new ArrayBuffer(0)
      return Promise.resolve(
        new File([data], child, {
          lastModified: node.modified.get(child) ?? 0,
        }),
      )
    },
    createWritable() {
      const chunks: Uint8Array[] = []
      return Promise.resolve({
        write(chunk: BufferSource | Blob | string) {
          if (typeof chunk === 'string') {
            chunks.push(new TextEncoder().encode(chunk))
            return Promise.resolve()
          }
          if (chunk instanceof Blob) {
            return chunk.arrayBuffer().then((buf) => {
              chunks.push(new Uint8Array(buf))
            })
          }
          chunks.push(toBytes(chunk))
          return Promise.resolve()
        },
        close() {
          let total = 0
          for (const part of chunks) {
            total += part.byteLength
          }
          const merged = new Uint8Array(total)
          let offset = 0
          for (const part of chunks) {
            merged.set(part, offset)
            offset += part.byteLength
          }
          node.files.set(child, merged.buffer)
          node.modified.set(child, Date.now())
          return Promise.resolve()
        },
      })
    },
  } as unknown as FileSystemFileHandle
}

function toHandle(node: FakeDir, name: string): FileSystemDirectoryHandle {
  const handle = {
    kind: 'directory' as const,
    name,
    getDirectoryHandle(
      child: string,
      options?: { create?: boolean },
    ): Promise<FileSystemDirectoryHandle> {
      const existing = node.dirs.get(child)
      if (existing) {
        return Promise.resolve(toHandle(existing, child))
      }
      if (options?.create !== true) {
        return Promise.reject(
          new DOMException(`"${child}" not found`, 'NotFoundError'),
        )
      }
      const created = createFakeDir()
      node.dirs.set(child, created)
      return Promise.resolve(toHandle(created, child))
    },
    getFileHandle(child: string, options?: { create?: boolean }) {
      if (!node.files.has(child) && options?.create !== true) {
        return Promise.reject(
          new DOMException(`"${child}" not found`, 'NotFoundError'),
        )
      }
      if (!node.files.has(child)) {
        node.files.set(child, new ArrayBuffer(0))
        node.modified.set(child, Date.now())
      }
      return Promise.resolve(fileHandle(node, child))
    },
    removeEntry(child: string) {
      node.files.delete(child)
      node.modified.delete(child)
      node.dirs.delete(child)
      return Promise.resolve()
    },
    async *values() {
      for (const fileName of [...node.files.keys()]) {
        yield await Promise.resolve(fileHandle(node, fileName))
      }
      for (const [dirName, dir] of [...node.dirs.entries()]) {
        yield await Promise.resolve(toHandle(dir, dirName))
      }
    },
  }
  return handle as unknown as FileSystemDirectoryHandle
}

/** In-memory browser-shaped directory handle with binary file bodies for OPFS tests. */
export function createFakeOpfsDirectory(): FileSystemDirectoryHandle {
  return toHandle(createFakeDir(), 'opfs-root')
}
