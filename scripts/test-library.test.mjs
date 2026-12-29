import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import exifr from 'exifr'
import { fc, test as fcTest } from '@fast-check/vitest'
import jpeg from 'jpeg-js'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { parseBook } from '../src/core/parse.ts'
import { isImportablePhotoPath } from '../src/assets/importablePhoto.ts'
import {
  BANK_SIZE,
  BIG_FOLDER,
  bigFolderDirs,
  bigFolderEntries,
  buildBigFolder,
  buildLibrary,
  heicStub,
  exifDate,
  GENERATOR_VERSION,
  heicOf,
  LIBRARY_NAMES,
  libraryFiles,
  libraryPlan,
  PHOTO_MTIME_MS,
  pictureBank,
  pngOf,
  random,
  seedOf,
  sha256,
  titles,
} from './test-library.mjs'

const hashes = ({ files }) => files.map((f) => [f.path, sha256(f.bytes)])

/** Each library's files, made once for the suite (read-only). */
const made = Object.fromEntries(
  LIBRARY_NAMES.filter((n) => n !== 'folder').map((n) => [n, libraryFiles(n)]),
)

let cache

beforeEach(() => {
  cache = fs.mkdtempSync(path.join(os.tmpdir(), 'test-library-'))
})

afterEach(() => {
  fs.rmSync(cache, { recursive: true, force: true })
})

describe('libraryPlan', () => {
  it.each([
    ['one', 1, 24],
    ['shelf', 100, 400],
    ['folder', 1, 5000],
    ['portraits', 1, 60],
    ['mixed', 1, 7],
  ])('plans %s with %i books and %i photos', (name, books, photos) => {
    const plan = libraryPlan(name)

    expect(plan.books).toHaveLength(books)
    expect(plan.books.reduce((n, b) => n + b.photos.length, 0)).toBe(photos)
  })

  it('plans the mixed book with every kind of file, two without a date beside the odd ones', () => {
    const [book] = libraryPlan('mixed').books

    expect(book.photos.map((p) => p.kind).sort()).toEqual([
      'broken',
      'heic',
      'landscape',
      'landscape',
      'png',
      'portrait',
      'square',
    ])
    expect(book.photos.find((p) => p.file === 'no-date.jpg')?.date).toBeNull()
  })

  it('throws on an unknown name, naming the known ones', () => {
    expect(() => libraryPlan('huge')).toThrow(
      /unknown library "huge".*one, shelf/,
    )
  })
})

describe('seeds', () => {
  fcTest.prop([fc.integer({ min: 0, max: 2 ** 32 - 1 })])(
    'random gives the same numbers in [0, 1) for the same seed',
    (seed) => {
      const [a, b] = [random(seed), random(seed)]
      const run = Array.from({ length: 8 }, () => a())

      expect(Array.from({ length: 8 }, () => b())).toEqual(run)
      expect(run.every((x) => x >= 0 && x < 1)).toBe(true)
    },
  )

  it('seedOf differs between library names', () => {
    expect(new Set(LIBRARY_NAMES.map(seedOf)).size).toBe(LIBRARY_NAMES.length)
  })

  it('exifDate counts hours from 1 May 2024 08:00 in EXIF form', () => {
    expect(exifDate(0)).toBe('2024:05:01 08:00:00')
    expect(exifDate(25)).toBe('2024:05:02 09:00:00')
  })

  it('titles gives 100 distinct titles, a number after the hundredth', () => {
    const list = titles(101, random(1))

    expect(new Set(list.slice(0, 100)).size).toBe(100)
    expect(list[100]).toMatch(/ 2$/)
  })
})

describe('pictures', () => {
  it('pictureBank draws the same JPEG for a kind and index in any order, of the kind size', () => {
    const [a, b] = [pictureBank(7), pictureBank(7)]
    b('square', 3)

    const picture = a('portrait', 5)

    expect(b('portrait', 5).equals(picture)).toBe(true)
    expect(jpeg.decode(picture)).toMatchObject({ width: 64, height: 96 })
    expect(a('portrait', 6).equals(picture)).toBe(false)
  })

  it('pngOf writes a PNG of the given size', () => {
    const png = pngOf(80, 60, random(3))

    expect(png.subarray(1, 4).toString('ascii')).toBe('PNG')
    expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([80, 60])
  })

  it('heicOf writes a file branded HEIC', () => {
    expect(heicOf(random(3)).subarray(4, 12).toString('ascii')).toBe('ftypheic')
  })

  it('a JPEG photo carries its date as EXIF DateTimeOriginal', async () => {
    const file = made.one.files.find((f) => f.path.endsWith('photo-0002.jpg'))

    const exif = await exifr.parse(file.bytes, { pick: ['DateTimeOriginal'] })

    expect(exif.DateTimeOriginal).toBeInstanceOf(Date)
  })
})

describe('libraryFiles', () => {
  it.each(Object.keys(made))(
    'gives %s the same bytes on a second run',
    (name) => {
      expect(hashes(libraryFiles(name))).toEqual(hashes(made[name]))
    },
    30_000,
  )

  it.each(Object.keys(made).filter((n) => n !== 'old'))(
    'writes each %s book as a book the app parses, its tray the planned photos',
    (name) => {
      const { plan, files } = made[name]
      const books = files.filter((f) => f.path.endsWith('/book.json'))

      const parsed = books.map((f) =>
        parseBook(JSON.parse(f.bytes.toString('utf8'))),
      )

      expect(parsed.map((r) => r.ok)).toEqual(plan.books.map(() => true))
      expect(parsed.map((r) => r.book.gallery.length)).toEqual(
        plan.books.map((b) => b.photos.length),
      )
    },
  )

  it('gives every asset of a book the byte size of its photo file and the fixed mtime', () => {
    const { files } = made.portraits
    const bytes = Object.fromEntries(files.map((f) => [f.path, f.bytes]))
    const doc = JSON.parse(
      bytes['library/books/portraits/book.json'].toString('utf8'),
    )

    const sizes = Object.values(doc.assets).map((a) => [a.byteSize, a.mtimeMs])

    expect(sizes).toEqual(
      Object.values(doc.assets).map((a) => [
        bytes[`photos/portraits/${a.relativePath}`].length,
        PHOTO_MTIME_MS,
      ]),
    )
  })

  it('places every photo of the finished book and puts the first on its cover', () => {
    const doc = JSON.parse(
      made.one.files
        .find((f) => f.path.endsWith('/book.json'))
        .bytes.toString('utf8'),
    )

    const placed = doc.spreads.flatMap((s) => s.frames.map((f) => f.assetId))

    expect(placed).toEqual(doc.gallery)
    expect(doc.cover.front.assetId).toBe(doc.gallery[0])
  })

  it('makes old of the old-library fixtures: their book files as they are, the v1 library.json', () => {
    const { files, books } = made.old
    const at = (p) => files.find((f) => f.path === p)?.bytes.toString('utf8')

    expect(books).toHaveLength(4)
    expect(at('library/library.json')).toBe(
      fs.readFileSync('e2e/fixtures/old-libraries/v1/library.json', 'utf8'),
    )
    expect(at('library/books/old-dead-refs-book/book.json')).toBe(
      fs.readFileSync(
        'e2e/fixtures/old-libraries/v11-dead-refs/books/old-dead-refs-book/book.json',
        'utf8',
      ),
    )
  })
})

describe('buildLibrary', () => {
  it('writes the files with the manifest hashes, photos at the fixed mtime', () => {
    const { dir, manifest, fresh } = buildLibrary('mixed', { cacheDir: cache })

    expect(fresh).toBe(true)
    expect(manifest).toMatchObject({
      version: GENERATOR_VERSION,
      name: 'mixed',
    })
    expect(
      Object.keys(manifest.files).map((p) =>
        sha256(fs.readFileSync(path.join(dir, p))),
      ),
    ).toEqual(Object.values(manifest.files))
    expect(fs.statSync(path.join(dir, 'photos/mixed/square.jpg')).mtimeMs).toBe(
      PHOTO_MTIME_MS,
    )
  })

  it('reads a made library from the cache on the next call', () => {
    const first = buildLibrary('one', { cacheDir: cache })

    const second = buildLibrary('one', { cacheDir: cache })

    expect(second.fresh).toBe(false)
    expect(second.manifest).toEqual(first.manifest)
  })

  it.each([
    [
      'a file is gone',
      (dir) => fs.rmSync(path.join(dir, 'photos/mixed/phone.heic')),
    ],
    [
      'the manifest is of another version',
      (dir) => {
        const file = path.join(dir, 'manifest.json')
        const manifest = JSON.parse(fs.readFileSync(file, 'utf8'))
        fs.writeFileSync(file, JSON.stringify({ ...manifest, version: 0 }))
      },
    ],
    [
      'the manifest is unreadable',
      (dir) => fs.writeFileSync(path.join(dir, 'manifest.json'), '{'),
    ],
  ])('makes the library again when %s', (_, spoil) => {
    const { dir, manifest } = buildLibrary('mixed', { cacheDir: cache })
    spoil(dir)

    const again = buildLibrary('mixed', { cacheDir: cache })

    expect(again.fresh).toBe(true)
    expect(again.manifest).toEqual(manifest)
  })

  it.each(['shelf'])(
    'writes %s with equal hashes in two folders',
    (name) => {
      const other = path.join(cache, 'other')

      const [a, b] = [
        buildLibrary(name, { cacheDir: cache }),
        buildLibrary(name, { cacheDir: other }),
      ]

      expect(b.manifest.files).toEqual(a.manifest.files)
    },
    120_000,
  )

  it('makes the 5000 photos of folder from a smaller picture bank, yet no two files are equal', () => {
    const { manifest } = buildLibrary('folder', { cacheDir: cache })
    const again = buildLibrary('folder', { cacheDir: path.join(cache, 'b') })

    const photos = Object.entries(manifest.files).filter(([p]) =>
      p.startsWith('photos/'),
    )

    expect(photos).toHaveLength(5000)
    expect(new Set(photos.map(([, hash]) => hash)).size).toBe(5000)
    expect(BANK_SIZE).toBeLessThan(5000)
    expect(again.manifest.files).toEqual(manifest.files)
  }, 60_000)

  it('refuses an unknown name before it writes anything', () => {
    expect(() => buildLibrary('huge', { cacheDir: cache })).toThrow(
      /unknown library/,
    )
    expect(fs.readdirSync(cache)).toEqual([])
  })
})

describe('the big folder', () => {
  // stand-in bodies of the kinds `buildBigFolder` makes (its 4000 × 3000 pictures cost seconds)
  const bodies = [
    ...Array.from({ length: BANK_SIZE }, () => ({ kind: 'small' })),
    { kind: 'large' },
    { kind: 'large' },
    { kind: 'heic' },
    { kind: 'raw' },
    { kind: 'xmp' },
    { kind: 'video' },
    { kind: 'system' },
    { kind: 'system' },
  ]
  const entries = bigFolderEntries(bodies)
  const kindOf = (e) => bodies[e.body].kind
  const count = (kind) => entries.filter((e) => kindOf(e) === kind).length

  it('holds 12,300 files in 30 nested folders, each path once', () => {
    expect(entries).toHaveLength(BIG_FOLDER.files)
    expect(new Set(entries.map((e) => e.path)).size).toBe(BIG_FOLDER.files)
    const dirs = new Set(entries.map((e) => path.posix.dirname(e.path)))
    expect([...dirs].sort()).toEqual([...bigFolderDirs()].sort())
    expect(dirs.size).toBe(BIG_FOLDER.folders)
    expect([...dirs].filter((d) => d.includes('/'))).toHaveLength(25)
  })

  it('reads as 8,333 photos (200 large in one folder), 20 HEIC and 3,947 files the app does not read', () => {
    expect(entries.filter((e) => isImportablePhotoPath(e.path))).toHaveLength(
      BIG_FOLDER.photos,
    )
    expect(count('large')).toBe(BIG_FOLDER.large)
    expect(
      new Set(
        entries
          .filter((e) => kindOf(e) === 'large')
          .map((e) => path.posix.dirname(e.path)),
      ).size,
    ).toBe(1)
    expect(count('heic')).toBe(BIG_FOLDER.heic)
    expect(
      entries
        .filter((e) => kindOf(e) === 'heic')
        .every((e) => e.path.endsWith('.HEIC')),
    ).toBe(true)
    expect(count('raw') + count('xmp') + count('video') + count('system')).toBe(
      3_947,
    )
  })

  it('is made once into the cache, its bodies on disk, and read back from there', () => {
    const made = buildBigFolder({ cacheDir: cache })
    const again = buildBigFolder({ cacheDir: cache })

    expect([made.fresh, again.fresh]).toEqual([true, false])
    expect(again.manifest).toEqual(made.manifest)
    expect(made.manifest.entries).toHaveLength(BIG_FOLDER.files)
    expect(
      made.manifest.bodies.map(
        (file) => fs.statSync(path.join(made.dir, file)).size,
      ),
    ).toEqual(made.manifest.sizes)
    const large = made.manifest.bodies.findIndex((f) => f.includes('large'))
    const { width, height } = jpeg.decode(
      fs.readFileSync(path.join(made.dir, made.manifest.bodies[large])),
      { maxMemoryUsageInMB: 1024 },
    )
    expect([width, height]).toEqual([4000, 3000])

    // a body gone from the cache: the folder is made again
    fs.rmSync(path.join(made.dir, made.manifest.bodies[0]))
    const remade = buildBigFolder({ cacheDir: cache })
    expect(remade.fresh).toBe(true)
    expect(remade.manifest).toEqual(made.manifest)
  }, 180_000)

  it('makes each HEIC a 32-byte ftyp heic box', () => {
    const stub = heicStub()

    expect(stub).toHaveLength(32)
    expect(stub.subarray(4, 12).toString('ascii')).toBe('ftypheic')
  })
})
