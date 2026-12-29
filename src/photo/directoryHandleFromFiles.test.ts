import { describe, expect, it } from 'vitest'
import { directoryHandleFromFiles } from './directoryHandleFromFiles'

describe('directoryHandleFromFiles', () => {
  it('exposes files by basename for getFileHandle and entries', async () => {
    const nested = new File([new Uint8Array([1])], 'shot.jpg', {
      type: 'image/jpeg',
    })
    Object.defineProperty(nested, 'webkitRelativePath', {
      value: 'album/shot.jpg',
    })
    const flat = new File([new Uint8Array([2])], 'cover.png', {
      type: 'image/png',
    })
    const directory = directoryHandleFromFiles([nested, flat], 'Trip')
    expect(directory.name).toBe('Trip')
    expect(directory.kind).toBe('directory')

    const shot = await directory.getFileHandle('shot.jpg')
    await expect(shot.getFile()).resolves.toBe(nested)

    const cover = await directory.getFileHandle('cover.png')
    await expect(cover.getFile()).resolves.toBe(flat)

    await expect(directory.getFileHandle('missing.jpg')).rejects.toMatchObject({
      name: 'NotFoundError',
    })

    const names: string[] = []
    for await (const [name, entry] of directory.entries()) {
      names.push(name)
      expect(entry.kind).toBe('file')
    }
    expect(names.sort()).toEqual(['cover.png', 'shot.jpg'])
  })

  it('reports granted read permission', async () => {
    const directory = directoryHandleFromFiles(
      [],
    ) as FileSystemDirectoryHandle & {
      queryPermission: (options?: {
        mode?: 'read' | 'readwrite'
      }) => Promise<PermissionState>
      requestPermission: (options?: {
        mode?: 'read' | 'readwrite'
      }) => Promise<PermissionState>
    }
    await expect(directory.queryPermission({ mode: 'read' })).resolves.toBe(
      'granted',
    )
    await expect(directory.requestPermission({ mode: 'read' })).resolves.toBe(
      'granted',
    )
  })

  it('names the folder Photos by default', () => {
    expect(directoryHandleFromFiles([]).name).toBe('Photos')
  })

  function withRelativePath(file: File, relative: string): File {
    Object.defineProperty(file, 'webkitRelativePath', { value: relative })
    return file
  }

  it('keys a file by the part after the last slash of its relative path', async () => {
    const deep = withRelativePath(new File(['d'], 'deep.jpg'), 'a/b/c.jpg')
    const rooted = withRelativePath(new File(['r'], 'rooted.jpg'), '/top.jpg')
    const directory = directoryHandleFromFiles([deep, rooted])
    const names: string[] = []
    for await (const [name] of directory.entries()) names.push(name)
    expect(names).toEqual(['c.jpg', 'top.jpg'])
    await expect(
      (await directory.getFileHandle('c.jpg')).getFile(),
    ).resolves.toBe(deep)
    await expect(
      (await directory.getFileHandle('top.jpg')).getFile(),
    ).resolves.toBe(rooted)
  })

  it('falls back to the file name for an empty relative path or basename', async () => {
    const empty = withRelativePath(new File(['e'], 'empty.jpg'), '')
    const trailing = withRelativePath(new File(['t'], 'trail.jpg'), 'album/')
    const directory = directoryHandleFromFiles([empty, trailing])
    const values: { kind: string; name: string }[] = []
    for await (const value of directory.values()) {
      values.push({ kind: value.kind, name: value.name })
    }
    expect(values).toEqual([
      { kind: 'file', name: 'empty.jpg' },
      { kind: 'file', name: 'trail.jpg' },
    ])
  })

  it('returns a named file handle and its file through entries', async () => {
    const file = new File(['x'], 'one.jpg')
    const directory = directoryHandleFromFiles([file])
    const handle = await directory.getFileHandle('one.jpg')
    expect(handle.kind).toBe('file')
    expect(handle.name).toBe('one.jpg')
    for await (const [, entry] of directory.entries()) {
      await expect((entry as FileSystemFileHandle).getFile()).resolves.toBe(
        file,
      )
    }
  })

  it('names the missing file and has no subfolders', async () => {
    const directory = directoryHandleFromFiles([])
    await expect(directory.getFileHandle('gone.jpg')).rejects.toMatchObject({
      name: 'NotFoundError',
      message: '"gone.jpg" not found',
    })
    await expect(directory.getDirectoryHandle('sub')).rejects.toMatchObject({
      name: 'NotFoundError',
    })
  })
})
