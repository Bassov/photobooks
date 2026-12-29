/* Test libraries made from a seed: `pnpm agent library <name>` (see `test-library-open.mjs`) writes one into
   `.cache/test-library/<name>/` and opens Polka on it; an e2e spec gets the same library from `openTestLibrary`.
   A library is `library/` (the folder Polka keeps books in: `library.json`, `books/<id>/book.json`) and
   `photos/<book>/` (each book's photo folder). Every picture is drawn here from the library's seed (gradients and
   shapes, no photo of anyone), so nothing large is in git and two runs write the same bytes; photo files get one
   fixed mtime so the books' `mtimeMs` match them. A made library is kept: the next call reads `manifest.json`. */
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { deflateSync } from 'node:zlib'

import jpeg from 'jpeg-js'

/** Bump when the files of any library change: a cached library of another version is made again. */
export const GENERATOR_VERSION = 1
export const DEFAULT_CACHE_DIR = '.cache/test-library'
/** The mtime of every photo file on disk (1 Jan 2026 UTC). */
export const PHOTO_MTIME_MS = Date.UTC(2026, 0, 1)
export const OLD_LIBRARIES_DIR = 'e2e/fixtures/old-libraries'

/** @typedef {'landscape' | 'portrait' | 'square' | 'png' | 'heic' | 'broken'} PhotoKind */
/** @typedef {{ file: string, kind: PhotoKind, date: string | null }} PhotoPlan */
/** @typedef {{ id: string, dir: string, title: string, photos: PhotoPlan[], placed: number, cover: boolean }} BookPlan */
/** @typedef {{ name: string, folder: string, books: BookPlan[] }} LibraryPlan */
/** @typedef {{ path: string, bytes: Buffer }} LibraryFile */
/** @typedef {{ version: number, name: string, folder: string, books: { id: string, title: string, photos: number }[], files: Record<string, string> }} Manifest */

const SIZES = { landscape: [96, 64], portrait: [64, 96], square: [80, 80] }
const MIME = {
  landscape: 'image/jpeg',
  portrait: 'image/jpeg',
  square: 'image/jpeg',
  png: 'image/png',
  heic: 'image/heic',
  broken: 'image/jpeg',
}
const EXT = {
  landscape: 'jpg',
  portrait: 'jpg',
  square: 'jpg',
  png: 'png',
  heic: 'heic',
  broken: 'jpg',
}

/** A 32-bit PRNG (mulberry32): the same seed gives the same numbers in [0, 1). */
export function random(seed) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** The seed of a library: the first 4 bytes of the SHA-256 of its name. */
export const seedOf = (name) =>
  createHash('sha256').update(name).digest().readUInt32LE(0)

const pad = (n, width) => String(n).padStart(width, '0')

/** A capture date `i` hours after 1 May 2024 08:00 UTC, as EXIF writes it (`YYYY:MM:DD HH:MM:SS`). */
export function exifDate(i) {
  const d = new Date(Date.UTC(2024, 4, 1, 8) + i * 3_600_000)
  const iso = d.toISOString()
  return `${iso.slice(0, 10).replaceAll('-', ':')} ${iso.slice(11, 19)}`
}

/** `YYYY:MM:DD HH:MM:SS` → ISO (UTC). */
const isoOf = (date) =>
  `${date.slice(0, 10).replaceAll(':', '-')}T${date.slice(11)}.000Z`

function photos(count, kindAt, prefix = 'photo') {
  return Array.from({ length: count }, (_, i) => {
    const kind = kindAt(i)
    return {
      file: `${prefix}-${pad(i + 1, 4)}.${EXT[kind]}`,
      kind,
      date: exifDate(i),
    }
  })
}

const ADJECTIVES = [
  'Quiet',
  'Long',
  'Green',
  'Windy',
  'Early',
  'Late',
  'Blue',
  'Small',
  'Bright',
  'Slow',
]
const PLACES = [
  'harbour',
  'hills',
  'garden',
  'lake',
  'market',
  'island',
  'valley',
  'coast',
  'forest',
  'city',
]

function shuffled(list, rand) {
  const out = [...list]
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

/** `count` distinct titles (`Quiet harbour`), the order drawn from `rand`. */
export function titles(count, rand) {
  const adjectives = shuffled(ADJECTIVES, rand)
  const places = shuffled(PLACES, rand)
  return Array.from({ length: count }, (_, i) => {
    const title = `${adjectives[i % 10]} ${places[Math.floor(i / 10) % 10]}`
    return i < 100 ? title : `${title} ${String(Math.floor(i / 100) + 1)}`
  })
}

const book = (id, title, list, placed, cover = false) => ({
  id,
  dir: id,
  title,
  photos: list,
  placed,
  cover,
})

const MIXED = [
  { file: 'landscape.jpg', kind: 'landscape', date: exifDate(0) },
  { file: 'portrait.jpg', kind: 'portrait', date: exifDate(1) },
  { file: 'square.jpg', kind: 'square', date: exifDate(2) },
  { file: 'phone.heic', kind: 'heic', date: null },
  { file: 'screenshot.png', kind: 'png', date: null },
  { file: 'broken.jpg', kind: 'broken', date: null },
  { file: 'no-date.jpg', kind: 'landscape', date: null },
]

/** What a library holds. `old` is planned from the fixtures on disk (`OLD_LIBRARIES_DIR`). */
export function libraryPlan(name) {
  const rand = random(seedOf(name))
  const turns = ['landscape', 'portrait', 'square']
  switch (name) {
    case 'one':
      return {
        name,
        folder: 'Test library one',
        books: [
          book(
            'finished-book',
            'Summer by the harbour',
            photos(24, (i) => turns[i % 3]),
            24,
            true,
          ),
        ],
      }
    case 'shelf':
      return {
        name,
        folder: 'Test library shelf',
        books: titles(100, rand).map((title, i) =>
          book(
            `shelf-${pad(i + 1, 3)}`,
            title,
            photos(4, (j) => turns[(i + j) % 3]),
            4,
            true,
          ),
        ),
      }
    case 'folder':
      return {
        name,
        folder: 'Test library folder',
        books: [
          book(
            'big-folder',
            'Five thousand photos',
            photos(5000, (i) => turns[i % 3]),
            2,
          ),
        ],
      }
    case 'portraits':
      return {
        name,
        folder: 'Test library portraits',
        books: [
          book(
            'portraits',
            'Portraits',
            photos(60, () => 'portrait'),
            8,
          ),
        ],
      }
    case 'mixed':
      return {
        name,
        folder: 'Test library mixed',
        books: [book('mixed', 'Mixed photos', MIXED, 2)],
      }
    case 'old':
      return { name, folder: 'Old library', books: [] }
    default:
      throw new Error(
        `unknown library "${String(name)}"; one of: ${LIBRARY_NAMES.join(', ')}`,
      )
  }
}

export const LIBRARY_NAMES = [
  'one',
  'shelf',
  'folder',
  'portraits',
  'mixed',
  'old',
]

/** RGBA pixels: a two-colour gradient with a few discs and bars, all from `rand`. */
export function picture(width, height, rand) {
  const colour = () => [0, 1, 2].map(() => Math.floor(40 + rand() * 200))
  const [from, to] = [colour(), colour()]
  const shapes = Array.from({ length: 3 }, () => ({
    disc: rand() < 0.5,
    x: rand() * width,
    y: rand() * height,
    r: (0.1 + rand() * 0.25) * Math.min(width, height),
    rgb: colour(),
  }))
  const data = Buffer.alloc(width * height * 4)
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const t = (x + y) / (width + height)
      let rgb = from.map((c, k) => Math.round(c + (to[k] - c) * t))
      for (const s of shapes) {
        const inside = s.disc
          ? (x - s.x) ** 2 + (y - s.y) ** 2 < s.r ** 2
          : Math.abs(y - s.y) < s.r / 4 && Math.abs(x - s.x) < s.r * 1.5
        if (inside) rgb = s.rgb
      }
      const at = (y * width + x) * 4
      data[at] = rgb[0]
      data[at + 1] = rgb[1]
      data[at + 2] = rgb[2]
      data[at + 3] = 255
    }
  }
  return data
}

/** EXIF APP1 with only DateTimeOriginal (IFD0 → Exif IFD → 0x9003). */
export function exifApp1(date) {
  const value = Buffer.from(`${date}\0`, 'ascii')
  // TIFF header (8) + IFD0 with one entry (2 + 12 + 4) + Exif IFD with one entry (2 + 12 + 4) + value
  const tiff = Buffer.alloc(8 + 18 + 18)
  tiff.write('II', 0)
  tiff.writeUInt16LE(42, 2)
  tiff.writeUInt32LE(8, 4)
  tiff.writeUInt16LE(1, 8)
  tiff.writeUInt16LE(0x8769, 10) // ExifIFDPointer, LONG
  tiff.writeUInt16LE(4, 12)
  tiff.writeUInt32LE(1, 14)
  tiff.writeUInt32LE(26, 18)
  tiff.writeUInt32LE(0, 22)
  tiff.writeUInt16LE(1, 26)
  tiff.writeUInt16LE(0x9003, 28) // DateTimeOriginal, ASCII
  tiff.writeUInt16LE(2, 30)
  tiff.writeUInt32LE(value.length, 32)
  tiff.writeUInt32LE(44, 36)
  tiff.writeUInt32LE(0, 40)
  const payload = Buffer.concat([Buffer.from('Exif\0\0', 'ascii'), tiff, value])
  const head = Buffer.from([0xff, 0xe1, 0, 0])
  head.writeUInt16BE(payload.length + 2, 2)
  return Buffer.concat([head, payload])
}

/** Distinct pictures per kind in a library: an encode costs ~10 ms (jpeg-js builds its tables per call), so a
 *  5000-photo folder repeats pictures; each file still differs by its EXIF date. */
export const BANK_SIZE = 48

/** A picture bank: the JPEG of picture `k` of a kind, drawn from the library seed and `k` (any order, same bytes). */
export function pictureBank(seed) {
  const pictures = new Map()
  return (kind, k) => {
    const key = `${kind}:${String(k)}`
    let plain = pictures.get(key)
    if (plain === undefined) {
      const [width, height] = SIZES[kind]
      const rand = random(
        seed ^ Math.imul(k + 1, 0x9e3779b1) ^ (kind.length << 24),
      )
      plain = Buffer.from(
        jpeg.encode({ data: picture(width, height, rand), width, height }, 80)
          .data,
      )
      pictures.set(key, plain)
    }
    return plain
  }
}

const withExif = (plain, date) =>
  date === null
    ? plain
    : Buffer.concat([plain.subarray(0, 2), exifApp1(date), plain.subarray(2)])

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n
  for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c >>> 0
})

function crc32(bytes) {
  let c = 0xffffffff
  for (const b of bytes) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

function chunk(type, body) {
  const head = Buffer.alloc(8)
  head.writeUInt32BE(body.length, 0)
  head.write(type, 4, 'ascii')
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(Buffer.concat([head.subarray(4), body])), 0)
  return Buffer.concat([head, body, crc])
}

/** An RGBA PNG of the picture (filter 0 on every row). */
export function pngOf(width, height, rand) {
  const pixels = picture(width, height, rand)
  const rows = Buffer.alloc((width * 4 + 1) * height)
  for (let y = 0; y < height; y += 1) {
    pixels.copy(
      rows,
      y * (width * 4 + 1) + 1,
      y * width * 4,
      (y + 1) * width * 4,
    )
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(width, 0)
  ihdr.writeUInt32BE(height, 4)
  ihdr[8] = 8
  ihdr[9] = 6
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(rows, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

/** A file that says HEIC (`ftyp heic`) and holds seeded bytes: Chromium cannot decode HEIC anyway. */
export function heicOf(rand) {
  const ftyp = Buffer.alloc(24)
  ftyp.writeUInt32BE(24, 0)
  ftyp.write('ftypheic', 4, 'ascii')
  ftyp.write('mif1heic', 16, 'ascii')
  const body = Buffer.from(
    Array.from({ length: 512 }, () => Math.floor(rand() * 256)),
  )
  const mdat = Buffer.alloc(8)
  mdat.writeUInt32BE(8 + body.length, 0)
  mdat.write('mdat', 4, 'ascii')
  return Buffer.concat([ftyp, mdat, body])
}

/** The bytes of one photo and its pixel size (none for files that do not decode). */
export function photoBytes(photo, rand, bank) {
  const pick = () => Math.floor(rand() * BANK_SIZE)
  switch (photo.kind) {
    case 'png':
      return { bytes: pngOf(80, 60, rand), size: [80, 60] }
    case 'heic':
      return { bytes: heicOf(rand), size: null }
    case 'broken':
      return { bytes: bank('landscape', pick()).subarray(0, 160), size: null }
    default:
      return {
        bytes: withExif(bank(photo.kind, pick()), photo.date),
        size: SIZES[photo.kind],
      }
  }
}

const rootIdOf = (bookPlan) => `test-root-${bookPlan.id}`

const assetIdOf = (photo) => `asset-${photo.file}`

const BOOK_DEFAULTS = {
  settings: {
    trim: { widthMm: 200, heightMm: 200 },
    bleedMm: 3,
    safeMarginMm: 5,
    endpapers: { enabled: false, same: true },
  },
  endpapers: { front: {}, back: {} },
  layoutGrid: {
    columns: 2,
    rows: 2,
    columnGutterMm: 5,
    rowGutterMm: 5,
    margins: { top: 15, bottom: 15, inside: 15, outside: 15 },
  },
  guides: [],
  frameStyles: {},
  parents: [{ id: 'parent-1', name: 'Master A', frames: [], guides: [] }],
  defaultParentId: 'parent-1',
  printProfile: { id: 'generic', overrides: {} },
}

/** `book.json` of a planned book; `sizes[file]` is each photo's byte size and pixel size. */
export function bookJson(bookPlan, sizes) {
  const rootId = rootIdOf(bookPlan)
  const assets = {}
  for (const photo of bookPlan.photos) {
    const { byteSize, size } = sizes[photo.file]
    assets[assetIdOf(photo)] = {
      sourceRootId: rootId,
      relativePath: photo.file,
      byteSize,
      mtimeMs: PHOTO_MTIME_MS,
      ...(size === null ? {} : { widthPx: size[0], heightPx: size[1] }),
      ...(photo.date === null ? {} : { capturedAt: isoOf(photo.date) }),
      mime: MIME[photo.kind],
    }
  }
  const ids = bookPlan.photos.map(assetIdOf)
  const placed = ids.slice(0, bookPlan.placed)
  const spreads = []
  for (let i = 0; i < placed.length; i += 2) {
    const n = spreads.length + 1
    const frame = (k, x) => ({
      id: `spread-${String(n)}-f${String(k)}`,
      rect: { x, y: 15, width: 170, height: 170 },
      z: k,
      assetId: placed[i + k],
      crop: { zoom: 1, center: { x: 0.5, y: 0.5 } },
    })
    spreads.push({
      id: `spread-${String(n)}`,
      templateId: 'one-per-page',
      frames:
        placed[i + 1] === undefined
          ? [frame(0, 15)]
          : [frame(0, 15), frame(1, 215)],
    })
  }
  const front = { text: bookPlan.title }
  if (bookPlan.cover && ids[0] !== undefined) front.assetId = ids[0]
  const doc = {
    schemaVersion: 11,
    id: bookPlan.id,
    title: bookPlan.title,
    ...BOOK_DEFAULTS,
    cover: {
      front,
      spine: { text: bookPlan.title },
      back: { text: '' },
      style: {
        titleFont: 'sans',
        spineWidthMm: 12,
        spineDirection: 'bottom-to-top',
        backFill: '#3e3c3b',
        material: 'printed',
        finish: 'gloss',
      },
      print: { spineWidthSource: 'profile' },
    },
    assets,
    gallery: ids,
    spreads,
  }
  return `${JSON.stringify(doc, null, 2)}\n`
}

const LIBRARY_JSON = `${JSON.stringify(
  {
    schemaVersion: 4,
    books: {},
    templates: [],
    printProfiles: [],
    defaultPrintProfileId: 'generic',
  },
  null,
  2,
)}\n`

/** The `old` library: every book of the old-library fixtures in one folder with the v1 `library.json`. */
function oldFiles(root) {
  const dir = path.join(root, OLD_LIBRARIES_DIR)
  const files = [
    {
      path: 'library/library.json',
      bytes: fs.readFileSync(path.join(dir, 'v1', 'library.json')),
    },
  ]
  const books = []
  for (const library of fs.readdirSync(dir).sort()) {
    for (const id of fs.readdirSync(path.join(dir, library, 'books')).sort()) {
      const bytes = fs.readFileSync(
        path.join(dir, library, 'books', id, 'book.json'),
      )
      const doc = JSON.parse(bytes.toString('utf8'))
      files.push({ path: `library/books/${id}/book.json`, bytes })
      books.push({ id, title: doc.title ?? '', photos: doc.gallery.length })
    }
  }
  return { files, books }
}

/** Every file of a library (paths relative to its folder) and its books, in a fixed order. */
export function libraryFiles(name, root = process.cwd()) {
  const plan = libraryPlan(name)
  if (name === 'old') return { plan, ...oldFiles(root) }
  const rand = random(seedOf(name))
  const bank = pictureBank(seedOf(name))
  /** @type {LibraryFile[]} */
  const files = [
    { path: 'library/library.json', bytes: Buffer.from(LIBRARY_JSON) },
  ]
  for (const bookPlan of plan.books) {
    const sizes = {}
    for (const photo of bookPlan.photos) {
      const { bytes, size } = photoBytes(photo, rand, bank)
      sizes[photo.file] = { byteSize: bytes.length, size }
      files.push({ path: `photos/${bookPlan.dir}/${photo.file}`, bytes })
    }
    files.push({
      path: `library/books/${bookPlan.dir}/book.json`,
      bytes: Buffer.from(bookJson(bookPlan, sizes)),
    })
  }
  const books = plan.books.map((b) => ({
    id: b.id,
    title: b.title,
    photos: b.photos.length,
  }))
  return { plan, files, books }
}

export const sha256 = (bytes) =>
  createHash('sha256').update(bytes).digest('hex')

/** Photo folders of a library on disk: `photos/<dir>` → the book id and the folder's root id. */
export function photoRoots(plan) {
  return plan.books.map((b) => ({
    bookId: b.id,
    dir: b.dir,
    rootId: rootIdOf(b),
  }))
}

function readManifest(dir) {
  try {
    return JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json'), 'utf8'))
  } catch {
    return null
  }
}

/** The manifest is of this generator and every file it names is there with its size. */
function cached(dir, manifest) {
  return (
    manifest !== null &&
    manifest.version === GENERATOR_VERSION &&
    Object.entries(manifest.sizes ?? {}).every(([file, size]) => {
      try {
        return fs.statSync(path.join(dir, file)).size === size
      } catch {
        return false
      }
    })
  )
}

/* The big folder (big-folder-gate): one photo folder, no library, as big as the one the Owner's editor slowed on:
   12,300 files in 30 nested folders, of them 8,333 JPEG (480 px, but one folder of 200 at 4000 × 3000), 20 HEIC
   stubs of 32 bytes (Chromium decodes no HEIC: each is "not added"), and 3,947 files the app does not read (RAW,
   xmp sidecars, video and system files). The identity of a photo is its path, size and mtime, so the files share a
   bank of bodies: a spec sends each body once and writes the folder in the page (`bigFolder` below). */

/** Bump when the files of the big folder change: a cached folder of another version is made again. */
export const FOLDER_VERSION = 1
export const BIG_FOLDER = {
  name: 'big-folder',
  files: 12_300,
  photos: 8_333,
  large: 200,
  heic: 20,
  raw: 3_000,
  xmp: 600,
  video: 300,
  folders: 30,
}
const SMALL = { landscape: [480, 320], portrait: [320, 480] }
const LARGE = { landscape: [4000, 3000], portrait: [3000, 4000] }

/** The 30 folders: five months, each with five days (`2024-01`, `2024-01/day-1`, …), in that order. */
export function bigFolderDirs() {
  const dirs = []
  for (let m = 1; m <= 5; m += 1) {
    const month = `2024-${pad(m, 2)}`
    dirs.push(month)
    for (let d = 1; d <= 5; d += 1) dirs.push(`${month}/day-${String(d)}`)
  }
  return dirs
}

/** A HEIC stub: the 32-byte `ftyp heic` box alone. */
export function heicStub() {
  const box = Buffer.alloc(32)
  box.writeUInt32BE(32, 0)
  box.write('ftypheic', 4, 'ascii')
  box.write('mif1heicmsf1hevc', 16, 'ascii')
  return box
}

const seeded = (head, size, rand) =>
  Buffer.concat([
    Buffer.from(head, 'latin1'),
    Buffer.from(Array.from({ length: size }, () => Math.floor(rand() * 256))),
  ])

/** The bodies of the big folder: `kind` names what each is, the files point at them by index. */
function bigFolderBodies(seed) {
  const rand = random(seed)
  const jpegOf = ([width, height], k) =>
    withExif(
      Buffer.from(
        jpeg.encode(
          {
            data: picture(
              width,
              height,
              random(seed ^ Math.imul(k + 1, 0x9e3779b1)),
            ),
            width,
            height,
          },
          80,
        ).data,
      ),
      exifDate(k),
    )
  const bodies = []
  for (let k = 0; k < BANK_SIZE; k += 1)
    bodies.push({
      kind: 'small',
      ext: 'jpg',
      bytes: jpegOf(k % 2 === 0 ? SMALL.landscape : SMALL.portrait, k),
    })
  bodies.push({
    kind: 'large',
    ext: 'jpg',
    bytes: jpegOf(LARGE.landscape, 100),
  })
  bodies.push({ kind: 'large', ext: 'jpg', bytes: jpegOf(LARGE.portrait, 101) })
  bodies.push({ kind: 'heic', ext: 'heic', bytes: heicStub() })
  bodies.push({ kind: 'raw', ext: 'cr2', bytes: seeded('II*\0', 4092, rand) })
  bodies.push({
    kind: 'xmp',
    ext: 'xmp',
    bytes: Buffer.from(
      '<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"/></x:xmpmeta>\n',
    ),
  })
  bodies.push({
    kind: 'video',
    ext: 'mov',
    bytes: seeded('\0\0\0\x14ftypqt  \0\0\0\0qt  ', 2028, rand),
  })
  bodies.push({
    kind: 'system',
    ext: 'bin',
    bytes: seeded('\0\0\0\x01Bud1', 1016, rand),
  })
  bodies.push({
    kind: 'system',
    ext: 'ini',
    bytes: Buffer.from(
      '[.ShellClassInfo]\r\nIconResource=C:\\Windows\\System32\\imageres.dll,-3\r\n',
    ),
  })
  return bodies
}

/** Every file of the big folder (path inside the folder, index of its body), folder by folder. */
export function bigFolderEntries(bodies) {
  const of = (kind) => bodies.flatMap((b, i) => (b.kind === kind ? [i] : []))
  const [small, large, [heic], [raw], [xmp], [video], [dsStore, ini]] = [
    of('small'),
    of('large'),
    of('heic'),
    of('raw'),
    of('xmp'),
    of('video'),
    of('system'),
  ]
  const dirs = bigFolderDirs()
  const bigDir = dirs[14] // `2024-03/day-2`: the walk meets it in the middle
  const others = dirs.filter((d) => d !== bigDir)
  const byDir = new Map(dirs.map((d) => [d, []]))
  const add = (dir, name, body) =>
    byDir.get(dir).push({ path: `${dir}/${name}`, body })
  const smallCount = BIG_FOLDER.photos - BIG_FOLDER.large
  for (let i = 0; i < smallCount; i += 1) {
    const dir = others[i % others.length]
    const name = `IMG_${pad(i + 1, 5)}`
    add(dir, `${name}.JPG`, small[i % small.length])
    if (i < BIG_FOLDER.raw) add(dir, `${name}.CR2`, raw)
    if (i < BIG_FOLDER.xmp) add(dir, `${name}.CR2.xmp`, xmp)
  }
  for (let i = 0; i < BIG_FOLDER.large; i += 1)
    add(bigDir, `DSC_${pad(i + 1, 4)}.jpg`, large[i % large.length])
  for (let i = 0; i < BIG_FOLDER.heic; i += 1)
    add(others[i], `IMG_${pad(90_001 + i, 5)}.HEIC`, heic)
  for (let i = 0; i < BIG_FOLDER.video; i += 1)
    add(others[i % others.length], `MVI_${pad(i + 1, 4)}.MOV`, video)
  // system files: `.DS_Store` in every folder, `Thumbs.db` in ten, `desktop.ini` in seven
  dirs.forEach((dir, i) => {
    add(dir, '.DS_Store', dsStore)
    if (i % 3 === 0) add(dir, 'Thumbs.db', dsStore)
    if (i % 4 === 1 && i < 28) add(dir, 'desktop.ini', ini)
  })
  return dirs.flatMap((d) => byDir.get(d))
}

/**
 * The big folder on disk at `<cacheDir>/big-folder` (made when missing or of another version): `bodies/<k>.<ext>`
 * and `manifest.json` (the bodies' files and every file of the folder). A spec writes it into the page itself.
 * @returns {{ dir: string, manifest: { version: number, name: string, bodies: string[], sizes: number[], entries: { path: string, body: number }[] }, fresh: boolean, ms: number }}
 */
export function buildBigFolder({
  cacheDir = DEFAULT_CACHE_DIR,
  root = process.cwd(),
} = {}) {
  const started = performance.now()
  const dir = path.resolve(root, cacheDir, BIG_FOLDER.name)
  const prior = readManifest(dir)
  const done = (manifest, fresh) => ({
    dir,
    manifest,
    fresh,
    ms: performance.now() - started,
  })
  if (
    prior !== null &&
    prior.version === FOLDER_VERSION &&
    prior.bodies.every((file, k) => {
      try {
        return fs.statSync(path.join(dir, file)).size === prior.sizes[k]
      } catch {
        return false
      }
    })
  )
    return done(prior, false)
  const bodies = bigFolderBodies(seedOf(BIG_FOLDER.name))
  fs.rmSync(dir, { recursive: true, force: true })
  fs.mkdirSync(path.join(dir, 'bodies'), { recursive: true })
  const files = bodies.map((b, k) => `bodies/${pad(k, 2)}-${b.kind}.${b.ext}`)
  bodies.forEach((b, k) => fs.writeFileSync(path.join(dir, files[k]), b.bytes))
  const manifest = {
    version: FOLDER_VERSION,
    name: BIG_FOLDER.name,
    bodies: files,
    sizes: bodies.map((b) => b.bytes.length),
    entries: bigFolderEntries(bodies),
  }
  fs.writeFileSync(
    path.join(dir, 'manifest.json'),
    `${JSON.stringify(manifest)}\n`,
  )
  return done(manifest, true)
}

/**
 * The library `name` on disk at `<cacheDir>/<name>` (made when missing or of another version). `fresh`: made now.
 * @returns {{ dir: string, manifest: Manifest, fresh: boolean, ms: number }}
 */
export function buildLibrary(
  name,
  { cacheDir = DEFAULT_CACHE_DIR, root = process.cwd() } = {},
) {
  const started = performance.now()
  libraryPlan(name)
  const dir = path.resolve(root, cacheDir, name)
  const prior = readManifest(dir)
  if (cached(dir, prior)) {
    return {
      dir,
      manifest: prior,
      fresh: false,
      ms: performance.now() - started,
    }
  }
  const { plan, files, books } = libraryFiles(name, root)
  fs.rmSync(dir, { recursive: true, force: true })
  const mtime = new Date(PHOTO_MTIME_MS)
  for (const file of files) {
    const at = path.join(dir, file.path)
    fs.mkdirSync(path.dirname(at), { recursive: true })
    fs.writeFileSync(at, file.bytes)
    if (file.path.startsWith('photos/')) fs.utimesSync(at, mtime, mtime)
  }
  const manifest = {
    version: GENERATOR_VERSION,
    name,
    folder: plan.folder,
    books,
    roots: photoRoots(plan),
    files: Object.fromEntries(files.map((f) => [f.path, sha256(f.bytes)])),
    sizes: Object.fromEntries(files.map((f) => [f.path, f.bytes.length])),
  }
  fs.writeFileSync(
    path.join(dir, 'manifest.json'),
    `${JSON.stringify(manifest, null, 2)}\n`,
  )
  return { dir, manifest, fresh: true, ms: performance.now() - started }
}
