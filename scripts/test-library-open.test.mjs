import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  DEFAULT_URL,
  ensureServer,
  libraryHash,
  openTestLibrary,
  parseArgs,
  PHOTO_CHUNK,
  runCli,
  withPageMtimes,
} from './test-library-open.mjs'
import {
  BOOK_PHOTO_ROOTS_STORE,
  SOURCE_ROOT_HANDLES_STORE,
} from '../src/project/session/idb.ts'
import { buildLibrary, libraryPlan } from './test-library.mjs'

let cache

beforeEach(() => {
  cache = fs.mkdtempSync(path.join(os.tmpdir(), 'test-library-open-'))
})

afterEach(() => {
  fs.rmSync(cache, { recursive: true, force: true })
})

/** A Playwright page double: `evaluate` runs nothing and answers each OPFS photo write with `mtimeMs` 7. */
function fakePage() {
  const calls = []
  const locator = {
    waitFor: vi.fn(async () => {}),
    click: vi.fn(async () => {}),
  }
  const page = {
    calls,
    goto: vi.fn(async () => {}),
    getByRole: vi.fn(() => locator),
    waitForFunction: vi.fn(async () => {}),
    waitForEvent: vi.fn(async () => {}),
    evaluate: vi.fn(async (fn, arg) => {
      calls.push({ name: fn.name, arg })
      return fn.name === 'writePhotos'
        ? arg.entries.map((e) => ({ key: `${e.dir}/${e.file}`, mtimeMs: 7 }))
        : undefined
    }),
  }
  return page
}

describe('withPageMtimes', () => {
  it('sets the mtime the page wrote on each asset of a known folder, the rest as they were', () => {
    const text = JSON.stringify({
      assets: {
        a: { sourceRootId: 'r1', relativePath: 'x.jpg', mtimeMs: 1 },
        b: { sourceRootId: 'r2', relativePath: 'x.jpg', mtimeMs: 1 },
      },
    })

    const doc = JSON.parse(
      withPageMtimes(text, { r1: 'book' }, { 'book/x.jpg': 99 }),
    )

    expect([doc.assets.a.mtimeMs, doc.assets.b.mtimeMs]).toEqual([99, 1])
  })
})

describe('parseArgs', () => {
  it('reads a name and the flags', () => {
    expect(
      parseArgs(['shelf', '--no-open', '--headless', '--url', 'http://x:1']),
    ).toEqual({
      name: 'shelf',
      open: false,
      headless: true,
      url: 'http://x:1',
    })
  })

  it('opens a headed browser on the default dev server by default', () => {
    expect(parseArgs(['one'])).toEqual({
      name: 'one',
      open: true,
      headless: false,
      url: DEFAULT_URL,
    })
  })

  it.each([
    [[], /usage: pnpm agent library <one\|shelf/],
    [['huge'], /usage/],
    [['one', '--fast'], /unknown option --fast/],
    [['one', 'two'], /unexpected argument two/],
    [['one', '--url'], /--url: expected a URL/],
  ])('refuses %j', (args, message) => {
    expect(() => parseArgs(args)).toThrow(message)
  })
})

describe('libraryHash', () => {
  it('changes with any file hash and stays for the same files', () => {
    const files = { 'a.jpg': '01', 'b.jpg': '02' }

    const hash = libraryHash({ files })

    expect(libraryHash({ files: { ...files } })).toBe(hash)
    expect(libraryHash({ files: { ...files, 'b.jpg': '03' } })).not.toBe(hash)
  })
})

describe('ensureServer', () => {
  it('starts nothing when the URL answers', async () => {
    const spawnImpl = vi.fn()

    const server = await ensureServer('http://127.0.0.1:5999', {
      fetchImpl: async () => ({ ok: true }),
      spawnImpl,
    })

    expect(server.started).toBe(false)
    expect(spawnImpl).not.toHaveBeenCalled()
  })

  it('starts Vite on the URL host and port and waits until it answers', async () => {
    const child = { kill: vi.fn() }
    const spawnImpl = vi.fn(() => child)
    let answers = 0
    const fetchImpl = async () => {
      answers += 1
      if (answers < 3) throw new Error('refused')
      return { ok: true }
    }

    const server = await ensureServer('http://127.0.0.1:5999', {
      fetchImpl,
      spawnImpl,
    })
    server.stop()

    expect(server.started).toBe(true)
    expect(spawnImpl.mock.calls[0]?.[1]).toEqual([
      'exec',
      'vite',
      '--host',
      '127.0.0.1',
      '--port',
      '5999',
      '--strictPort',
    ])
    expect(child.kill).toHaveBeenCalled()
  })

  it('gives up and stops Vite when nothing answers in time', async () => {
    const child = { kill: vi.fn() }

    await expect(
      ensureServer('http://127.0.0.1:5999', {
        fetchImpl: async () => ({ ok: false }),
        spawnImpl: () => child,
        waitMs: 0,
      }),
    ).rejects.toThrow(/no dev server at http:\/\/127.0.0.1:5999/)
    expect(child.kill).toHaveBeenCalled()
  })
})

describe('openTestLibrary', () => {
  it('writes the photos in chunks, then the library with the page mtimes and each book photo folder', async () => {
    const page = fakePage()

    const opened = await openTestLibrary(page, 'shelf', { cacheDir: cache })

    const names = page.calls.map((c) => c.name)
    const photoCalls = page.calls.filter((c) => c.name === 'writePhotos')
    const library = page.calls.find((c) => c.name === 'writeLibrary').arg
    const book = JSON.parse(
      library.files.find((f) => f.path === 'books/shelf-001/book.json').text,
    )
    expect(names[0]).toBe('clearFolders')
    expect(names.at(-1)).toBe('writeLibrary')
    expect(photoCalls.map((c) => c.arg.entries.length)).toEqual([
      PHOTO_CHUNK,
      400 - PHOTO_CHUNK,
    ])
    expect(library).toMatchObject({
      folder: 'Test library shelf',
      photos: 'Test library shelf photos',
      db: 'photobooks-session',
      // the app's own store names: a rename in idb.ts fails here first
      stores: [SOURCE_ROOT_HANDLES_STORE, BOOK_PHOTO_ROOTS_STORE],
    })
    expect(library.roots).toHaveLength(100)
    expect(library.roots[0]).toEqual({
      bookId: 'shelf-001',
      dir: 'shelf-001',
      rootId: 'test-root-shelf-001',
    })
    expect(Object.values(book.assets).map((a) => a.mtimeMs)).toEqual([
      7, 7, 7, 7,
    ])
    expect(page.waitForFunction.mock.calls[0]?.[1]).toBe(100)
    expect(opened.manifest.books).toHaveLength(100)
  }, 30_000)

  it('writes the old books as they are on disk, with no photo folder', async () => {
    const page = fakePage()

    const opened = await openTestLibrary(page, 'old', { cacheDir: cache })

    const library = page.calls.find((c) => c.name === 'writeLibrary').arg
    const file = library.files.find(
      (f) => f.path === 'books/old-v1-book/book.json',
    )
    expect(library.roots).toEqual([])
    expect(file.text).toBe(
      fs.readFileSync(
        path.join(opened.dir, 'library/books/old-v1-book/book.json'),
        'utf8',
      ),
    )
  })
})

/** OPFS double: directories of files kept in memory; a file's `lastModified` is the write's number. */
class MemoryDir {
  constructor(name) {
    this.kind = 'directory'
    this.name = name
    this.dirs = new Map()
    this.files = new Map()
  }

  async getDirectoryHandle(name, { create = false } = {}) {
    if (!this.dirs.has(name)) {
      if (!create) throw new DOMException(name, 'NotFoundError')
      this.dirs.set(name, new MemoryDir(name))
    }
    return this.dirs.get(name)
  }

  async getFileHandle(name, { create = false } = {}) {
    if (!this.files.has(name) && !create)
      throw new DOMException(name, 'NotFoundError')
    const files = this.files
    return {
      createWritable: async () => ({
        write: async (data) => {
          files.set(name, { data, lastModified: files.size + 1000 })
        },
        close: async () => {},
      }),
      getFile: async () => files.get(name),
    }
  }

  async removeEntry(name) {
    if (!this.dirs.delete(name) && !this.files.delete(name)) {
      throw new DOMException(name, 'NotFoundError')
    }
  }
}

describe('openTestLibrary in a page', () => {
  let opfs
  let idb

  /** A page whose `evaluate` runs the function here, on the OPFS double and a fake IndexedDB. */
  function runningPage() {
    const page = fakePage()
    page.evaluate = vi.fn(async (fn, arg) => fn(arg))
    return page
  }

  const openDb = (stores) =>
    new Promise((done) => {
      const open = idb.open('photobooks-session', 5)
      open.onupgradeneeded = () => {
        for (const s of stores) open.result.createObjectStore(s)
      }
      open.onsuccess = () => done(open.result)
    })

  const read = (db, store, key) =>
    new Promise((done) => {
      const get = db.transaction(store).objectStore(store).get(key)
      get.onsuccess = () => done(get.result)
    })

  beforeEach(async () => {
    const { IDBFactory } = await import('fake-indexeddb')
    idb = new IDBFactory()
    opfs = new MemoryDir('')
    vi.stubGlobal('indexedDB', idb)
    vi.stubGlobal('navigator', { storage: { getDirectory: async () => opfs } })
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('writes the library and photo folders, remembers each book folder and answers the picker with the library', async () => {
    const db = await openDb(['source-root-handles', 'book-photo-roots'])
    db.close()

    await openTestLibrary(runningPage(), 'mixed', { cacheDir: cache })

    const lib = opfs.dirs.get('Test library mixed')
    const photos = opfs.dirs.get('Test library mixed photos').dirs.get('mixed')
    const book = JSON.parse(
      lib.dirs.get('books').dirs.get('mixed').files.get('book.json').data,
    )
    const again = await openDb([])
    expect([...photos.files.keys()].sort()).toHaveLength(7)
    expect(book.assets['asset-square.jpg'].mtimeMs).toBe(
      photos.files.get('square.jpg').lastModified,
    )
    expect(await read(again, 'book-photo-roots', 'mixed')).toEqual({
      sourceRootId: 'test-root-mixed',
      label: 'mixed',
    })
    expect(
      (await read(again, 'source-root-handles', 'test-root-mixed')).name,
    ).toBe('mixed')
    expect(await window.showDirectoryPicker()).toBe(lib)
    again.close()
  })

  it('clears what an earlier run left in the folders', async () => {
    ;(await openDb(['source-root-handles', 'book-photo-roots'])).close()
    const stale = await opfs.getDirectoryHandle('Test library mixed', {
      create: true,
    })
    await (
      await stale.getFileHandle('stale.txt', { create: true })
    ).createWritable()

    await openTestLibrary(runningPage(), 'mixed', { cacheDir: cache })

    expect(opfs.dirs.get('Test library mixed')).not.toBe(stale)
  })

  it('fails naming the IndexedDB stores the app no longer has', async () => {
    ;(await openDb(['library-handles'])).close()

    await expect(
      openTestLibrary(runningPage(), 'mixed', { cacheDir: cache }),
    ).rejects.toThrow(
      'test library: no IndexedDB store source-root-handles, book-photo-roots in photobooks-session',
    )
  })
})

describe('runCli', () => {
  const chromiumWith = (page) => {
    const browser = {
      newContext: async () => ({ newPage: async () => page }),
      close: vi.fn(async () => {}),
    }
    return { browser, chromium: { launch: vi.fn(async () => browser) } }
  }

  it('makes the library and prints its counts and hash without a browser on --no-open', async () => {
    const lines = []
    const chromium = { launch: vi.fn() }
    vi.spyOn(process, 'cwd').mockReturnValue(cache)
    fs.mkdirSync(path.join(cache, 'e2e/fixtures'), { recursive: true })

    const code = await runCli({
      args: ['mixed', '--no-open'],
      chromium,
      log: (l) => lines.push(l),
    })

    expect(code).toBe(0)
    expect(lines[0]).toMatch(/^mixed: 1 books, 7 photos, 9 files; made in /)
    expect(lines[2]).toMatch(/^hash: [0-9a-f]{64}$/)
    expect(chromium.launch).not.toHaveBeenCalled()
    vi.restoreAllMocks()
  })

  it('opens Polka headless on the library, then closes the browser and the server it started', async () => {
    const page = fakePage()
    const { browser, chromium } = chromiumWith(page)
    const stop = vi.fn()
    const lines = []
    vi.spyOn(process, 'cwd').mockReturnValue(cache)

    await runCli({
      args: ['portraits', '--headless'],
      chromium,
      log: (l) => lines.push(l),
      serve: async () => ({ started: true, stop }),
    })

    expect(chromium.launch).toHaveBeenCalledWith({ headless: true })
    expect(page.goto).toHaveBeenCalledWith(DEFAULT_URL)
    expect(lines.at(-1)).toMatch(
      /^opened Polka on portraits in .* \(http:\/\/127.0.0.1:5173\)$/,
    )
    expect(page.waitForEvent).not.toHaveBeenCalled()
    expect(browser.close).toHaveBeenCalled()
    expect(stop).toHaveBeenCalled()
    expect(libraryPlan('portraits').books).toHaveLength(1)
    vi.restoreAllMocks()
  })

  it('waits for the window to close when headed', async () => {
    const page = fakePage()
    const { chromium } = chromiumWith(page)
    vi.spyOn(process, 'cwd').mockReturnValue(cache)

    await runCli({
      args: ['one'],
      chromium,
      log: () => {},
      serve: async () => ({ stop: () => {} }),
    })

    expect(page.waitForEvent).toHaveBeenCalledWith('close', { timeout: 0 })
    expect(buildLibrary('one', { root: cache }).fresh).toBe(false)
    vi.restoreAllMocks()
  })
})
