import { describe, expect, it } from 'vitest'
import {
  createMemorySiteDirectory,
  snapshotSiteDirectory,
} from '../../site/export/memorySiteDirectory.test-helpers'
import {
  type ExportDirectoryHandle,
  exportErrorCode,
  openExport,
} from './writeExport'

const bytes = (text: string) => new TextEncoder().encode(text)
const PDF = bytes('%PDF-1.7 first')
const PDF_2 = bytes('%PDF-1.7 second, longer')

/** Streams `chunks` to `exports/<name>` and closes. */
async function write(
  root: Awaited<Parameters<typeof openExport>[0]>,
  name: string,
  chunks: Uint8Array[],
) {
  const stream = openExport(Promise.resolve(root), name)
  for (const chunk of chunks) stream.write(chunk)
  return stream.close()
}

/** `dir` whose file writes fail as a full disk does. */
function fullDisk(dir: ExportDirectoryHandle): ExportDirectoryHandle {
  return {
    getDirectoryHandle: async (name, options) =>
      fullDisk(await dir.getDirectoryHandle(name, options)),
    getFileHandle: async (name, options) => {
      const file = await dir.getFileHandle(name, options)
      return {
        kind: 'file',
        name: file.name,
        getFile: () => file.getFile(),
        createWritable: async () => {
          const writable = await file.createWritable()
          return {
            write: () =>
              Promise.reject(new DOMException('', 'QuotaExceededError')),
            close: () => writable.close(),
            abort: () => writable.abort(),
          }
        },
      }
    },
    removeEntry: (name) => dir.removeEntry(name),
  }
}

describe('openExport', () => {
  it('creates exports/ and writes the chunks there, in order', async () => {
    const library = createMemorySiteDirectory({ 'library.json': '{}' })

    const result = await write(library.root, 'lake-trip-A5.pdf', [
      bytes('%PDF-1.7 '),
      bytes('first'),
    ])

    expect(await snapshotSiteDirectory(library.root)).toEqual([
      ['exports', 'dir'],
      ['exports/lake-trip-A5.pdf', PDF],
      ['library.json', bytes('{}')],
    ])
    expect(result.ok && result.file.name).toBe('lake-trip-A5.pdf')
    const written = result.ok ? await result.file.getFile() : undefined
    expect(await written?.text()).toBe('%PDF-1.7 first')
  })

  it('replaces a same-name file and keeps the others', async () => {
    const library = createMemorySiteDirectory({
      'exports/lake-trip-A5.pdf': PDF_2,
      'exports/other.pdf': 'x',
    })

    await write(library.root, 'lake-trip-A5.pdf', [PDF])

    expect(await snapshotSiteDirectory(library.root)).toEqual([
      ['exports', 'dir'],
      ['exports/lake-trip-A5.pdf', PDF],
      ['exports/other.pdf', bytes('x')],
    ])
  })

  it('aborts: the same-name file stays as it was', async () => {
    const library = createMemorySiteDirectory({
      'exports/lake-trip-A5.pdf': PDF_2,
    })

    const stream = openExport(Promise.resolve(library.root), 'lake-trip-A5.pdf')
    stream.write(PDF)
    await stream.abort()

    expect(await snapshotSiteDirectory(library.root)).toEqual([
      ['exports', 'dir'],
      ['exports/lake-trip-A5.pdf', PDF_2],
    ])
    expect(library.ops).toEqual(['abort exports/lake-trip-A5.pdf'])
  })

  it('aborts a first export: no file is left in exports/', async () => {
    const library = createMemorySiteDirectory()

    const stream = openExport(Promise.resolve(library.root), 'a.pdf')
    stream.write(PDF)
    await stream.abort()

    expect(await snapshotSiteDirectory(library.root)).toEqual([
      ['exports', 'dir'],
    ])
    expect(library.ops).toEqual([
      'mkdir exports',
      'abort exports/a.pdf',
      'remove exports/a.pdf',
    ])
  })

  it('keeps a written first export when aborted after its close', async () => {
    const library = createMemorySiteDirectory()

    const stream = openExport(Promise.resolve(library.root), 'a.pdf')
    stream.write(PDF)
    expect((await stream.close()).ok).toBe(true)
    await stream.abort()

    expect(await snapshotSiteDirectory(library.root)).toEqual([
      ['exports', 'dir'],
      ['exports/a.pdf', PDF],
    ])
  })

  it('a failed write of a first export leaves no file in exports/', async () => {
    const library = createMemorySiteDirectory()

    const result = await write(fullDisk(library.root), 'a.pdf', [PDF])

    expect(result).toEqual({ ok: false, code: 'full' })
    expect(await snapshotSiteDirectory(library.root)).toEqual([
      ['exports', 'dir'],
    ])
  })

  it('a failed write over a same-name file keeps it as it was', async () => {
    const library = createMemorySiteDirectory({
      'exports/lake-trip-A5.pdf': PDF_2,
    })

    const result = await write(fullDisk(library.root), 'lake-trip-A5.pdf', [
      PDF,
    ])

    expect(result).toEqual({ ok: false, code: 'full' })
    expect(await snapshotSiteDirectory(library.root)).toEqual([
      ['exports', 'dir'],
      ['exports/lake-trip-A5.pdf', PDF_2],
    ])
    expect(library.ops).not.toContain('remove exports/lake-trip-A5.pdf')
  })

  it('a refused open of a first export leaves no file in exports/', async () => {
    const library = createMemorySiteDirectory()
    library.failNextWrite(new DOMException('', 'NotAllowedError'))

    expect(await write(library.root, 'a.pdf', [PDF])).toEqual({
      ok: false,
      code: 'access',
    })
    expect(await snapshotSiteDirectory(library.root)).toEqual([
      ['exports', 'dir'],
    ])
  })

  it('fails with other and keeps a same-name folder', async () => {
    const library = createMemorySiteDirectory({ 'exports/a.pdf/': '' })

    expect(await write(library.root, 'a.pdf', [PDF])).toEqual({
      ok: false,
      code: 'other',
    })
    expect(await snapshotSiteDirectory(library.root)).toEqual([
      ['exports', 'dir'],
      ['exports/a.pdf', 'dir'],
    ])
  })

  it('fails with the code of a refused look-up and writes nothing', async () => {
    const library = createMemorySiteDirectory()
    const exports = await library.root.getDirectoryHandle('exports', {
      create: true,
    })
    const root: ExportDirectoryHandle = {
      ...library.root,
      getDirectoryHandle: () =>
        Promise.resolve({
          ...exports,
          getFileHandle: (name, options) =>
            options?.create === true
              ? exports.getFileHandle(name, options)
              : Promise.reject(new DOMException('', 'NotAllowedError')),
        }),
    }

    expect(await write(root, 'a.pdf', [PDF])).toEqual({
      ok: false,
      code: 'access',
    })
    expect(await snapshotSiteDirectory(library.root)).toEqual([
      ['exports', 'dir'],
    ])
  })

  it('gives the write code when the new file cannot be removed', async () => {
    const library = createMemorySiteDirectory()
    const disk = fullDisk(library.root)
    const root: ExportDirectoryHandle = {
      ...disk,
      getDirectoryHandle: async (name, options) => ({
        ...(await disk.getDirectoryHandle(name, options)),
        removeEntry: () =>
          Promise.reject(new DOMException('', 'NotAllowedError')),
      }),
    }

    expect(await write(root, 'a.pdf', [PDF])).toEqual({
      ok: false,
      code: 'full',
    })
  })

  it.each([
    ['NotAllowedError', 'access'],
    ['SecurityError', 'access'],
    ['QuotaExceededError', 'full'],
    ['InvalidStateError', 'other'],
  ] as const)('maps a refused %s open to %s on close', async (name, code) => {
    const library = createMemorySiteDirectory()
    library.failNextWrite(new DOMException(name, name))

    expect(await write(library.root, 'a.pdf', [PDF])).toEqual({
      ok: false,
      code,
    })
  })

  it('stops at the first failed write, drops the file and gives its code', async () => {
    const written: string[] = []
    let aborted = 0
    const file = {
      kind: 'file' as const,
      name: 'a.pdf',
      getFile: () => Promise.resolve(new Blob()),
      createWritable: () =>
        Promise.resolve({
          write: (data: Uint8Array) => {
            const text = new TextDecoder().decode(data)
            if (text === 'full') {
              return Promise.reject(new DOMException('', 'QuotaExceededError'))
            }
            written.push(text)
            return Promise.resolve()
          },
          close: () => Promise.reject(new Error('closed after a failure')),
          abort: () => {
            aborted += 1
            return Promise.resolve()
          },
        }),
    }
    const library = {
      getDirectoryHandle: () => Promise.resolve(library),
      getFileHandle: () => Promise.resolve(file),
      removeEntry: () => Promise.reject(new Error('the file was there')),
    }

    const result = await write(library, 'a.pdf', [
      bytes('one'),
      bytes('full'),
      bytes('two'),
    ])

    expect(result).toEqual({ ok: false, code: 'full' })
    expect(written).toEqual(['one'])
    expect(aborted).toBe(1)
  })

  it('gives the code of a refused close and drops the file', async () => {
    const ops: string[] = []
    const file = {
      kind: 'file' as const,
      name: 'a.pdf',
      getFile: () => Promise.resolve(new Blob()),
      createWritable: () =>
        Promise.resolve({
          write: () => Promise.resolve(),
          close: () => {
            ops.push('close')
            return Promise.reject(new DOMException('', 'QuotaExceededError'))
          },
          abort: () => {
            ops.push('abort')
            return Promise.resolve()
          },
        }),
    }
    const library = {
      getDirectoryHandle: () => Promise.resolve(library),
      getFileHandle: () => Promise.resolve(file),
      removeEntry: () => Promise.reject(new Error('the file was there')),
    }

    const result = await write(library, 'a.pdf', [PDF])

    expect(result).toEqual({ ok: false, code: 'full' })
    expect(ops).toEqual(['close', 'abort'])
  })

  it('fails with access without a library folder, an abort included', async () => {
    const stream = openExport(Promise.resolve(null), 'a.pdf')
    stream.write(PDF)
    await stream.abort()

    expect(await stream.close()).toEqual({ ok: false, code: 'access' })
  })

  it('fails with other when the library folder cannot be read', async () => {
    expect(
      await openExport(Promise.reject(new Error('gone')), 'a.pdf').close(),
    ).toEqual({ ok: false, code: 'other' })
  })

  it('fails with other when exports is a file', async () => {
    const library = createMemorySiteDirectory({ exports: 'not a folder' })

    expect(await write(library.root, 'a.pdf', [PDF])).toEqual({
      ok: false,
      code: 'other',
    })
  })
})

describe('exportErrorCode', () => {
  it('maps a thrown non-error to other', () => {
    expect(exportErrorCode('NotAllowedError')).toBe('other')
  })
})
