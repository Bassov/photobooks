import fs from 'node:fs/promises'
import path from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { folioText } from '../src/core/pageNumbers'
import { pagesOf } from '../src/core/pages'
import { getSpreadPageCount } from '../src/core/geometry/spreadSize'
import {
  cachedPhotos,
  cliOptions,
  COVER_FILE,
  loadSample,
  makeSampleBookPdf,
  PDF_FILE,
  PHOTO_WIDTH,
  placedPhotoIds,
  PREVIEW,
  PRINT,
  runCli,
  sampleCoreBook,
  VIEW,
} from './sample-book-pdf.mjs'

const root = path.resolve(import.meta.dirname, '..')
const importFile = (file) => import(path.join(root, file))
const readFont = async (file) =>
  new Uint8Array(await fs.readFile(path.join(root, 'public/fonts', file)))

/** A JPEG header only (SOI, SOF0, EOI): enough for the painter to embed. */
function fakeJpeg(width, height) {
  return new Uint8Array([
    0xff,
    0xd8,
    0xff,
    0xc0,
    0,
    17,
    8,
    height >> 8,
    height & 0xff,
    width >> 8,
    width & 0xff,
    3,
    1,
    0x22,
    0,
    2,
    0x11,
    1,
    3,
    0x11,
    1,
    0xff,
    0xd9,
  ])
}

async function builtBook() {
  const { kit, data, core } = await loadSample(importFile)
  const parsed = core.parseBook(sampleCoreBook(kit, data, core))
  expect(parsed.ok).toBe(true)
  return { kit, data, book: parsed.book }
}

/** `makeSampleBookPdf` deps writing into a map, photos as fake JPEGs of their real size. */
async function runDeps(overrides = {}) {
  const { data } = await loadSample(importFile)
  const sizes = new Map(data.PHOTOS.map((photo) => [photo.id, photo]))
  const written = new Map()
  const asked = []
  return {
    written,
    asked,
    deps: {
      outDir: 'out',
      importFile,
      photos: async (id) => {
        asked.push(id)
        const { w, h } = sizes.get(id)
        return fakeJpeg(w, h)
      },
      readFont,
      writeFile: async (file, bytes) => void written.set(file, bytes),
      ...overrides,
    },
  }
}

describe('sampleCoreBook', () => {
  it('keeps the kit spreads in pairs between a blank first and last page', async () => {
    const { kit, book } = await builtBook()

    expect(book.spreads).toHaveLength(kit.SPREAD_COUNT + 2)
    expect(pagesOf(book.spreads.length)).toBe(kit.PAGES + 2)
    expect(getSpreadPageCount(1, book.spreads.length)).toBe(2)
    expect(getSpreadPageCount(kit.SPREAD_COUNT, book.spreads.length)).toBe(2)
    for (const blank of [book.spreads[0], book.spreads.at(-1)]) {
      expect(blank.frames).toEqual([])
      expect(blank.parentId).toBeNull()
    }
  })

  it('places each kit frame in spread mm, filling it from the centre, with its caption', async () => {
    const { kit, book } = await builtBook()
    const kitSpread = kit.SPREADS[1]
    const [first] = book.spreads[2].frames
    const [x, y, w, h] = kitSpread.frames[0].box

    expect(first).toMatchObject({
      assetId: kitSpread.frames[0].photo,
      rect: { x: x * 560, y: y * 210, width: w * 560, height: h * 210 },
      crop: { zoom: 1, center: { x: 0.5, y: 0.5 } },
      fit: 'fill',
      caption: kit.CAPTIONS[kitSpread.frames[0].photo],
    })
    expect(book.spreads[2].backgroundColor).toBe(kitSpread.ground)
  })

  it('sets the title and colophon as text frames in their kit styles', async () => {
    const { kit, book } = await builtBook()

    expect(book.spreads[1].frames).toEqual([
      expect.objectContaining({
        kind: 'text',
        styleId: 'title',
        rect: { x: 301, y: 75.6, width: 159, height: 33.5 },
        content: { type: 'static', text: 'Thailand,\nsummer 2026' },
      }),
    ])
    const colophon = book.spreads.at(-2).frames.at(-1)
    expect(colophon).toMatchObject({
      styleId: 'body',
      content: { text: kit.COLOPHON.join('\n') },
    })
  })

  it('prints each kit page its own number, none on master B, the hidden ones or the last spread', async () => {
    const { book } = await builtBook()
    // Core page n holds kit page n − 1.
    const folioOfKitPage = (page) => folioText(book, page + 1)

    expect(folioOfKitPage(3)).toBe('3')
    expect(folioOfKitPage(4)).toBe('4')
    expect(folioOfKitPage(49)).toBe('49')
    expect(folioOfKitPage(50)).toBeUndefined()
    expect(folioOfKitPage(63)).toBeUndefined()
    expect(folioOfKitPage(64)).toBe('64')
    expect(folioOfKitPage(2)).toBeUndefined()
    expect(folioOfKitPage(110)).toBeUndefined()
  })

  it('puts photo 91 on the front, the back text and the cover colour on the back', async () => {
    const { kit, book } = await builtBook()

    expect(book.cover.front).toMatchObject({ assetId: '91', text: kit.TITLE })
    expect(book.cover.back.text).toBe(kit.COVER_DESIGN.back)
    expect(book.cover.style.backFill).toBe(kit.COVER_DESIGN.coverColor)
  })

  it('prints every placed photo once: the 87 on pages and the cover', async () => {
    const { kit, book } = await builtBook()
    const ids = placedPhotoIds(book)

    expect(ids).toHaveLength(kit.FACTS.placed)
    expect(ids.at(-1)).toBe('91')
    expect(ids).not.toContain('88')
  })
})

describe('makeSampleBookPdf', () => {
  it('paints the pages and the cover with the product painter and writes both files', async () => {
    const { deps, written, asked } = await runDeps()

    const made = await makeSampleBookPdf(deps)

    expect(made).toMatchObject({ sheets: 112, photos: 88 })
    expect([...written.keys()]).toEqual([
      path.join('out', PDF_FILE),
      path.join('out', COVER_FILE),
    ])
    const pdf = written.get(made.pdf)
    expect(made.bytes).toBe(pdf.length)
    expect(new TextDecoder().decode(pdf.subarray(0, 5))).toBe('%PDF-')
    expect(new Set(asked)).toEqual(
      new Set(placedPhotoIds((await builtBook()).book)),
    )
  }, 60_000)

  it('makes the view: the front cover alone, then the 55 kit spreads side by side at trim size', async () => {
    const { deps, written } = await runDeps({ output: VIEW })
    const { PDFDocument } = await import('@cantoo/pdf-lib')
    const mm = (pt) => Math.round((pt * 25.4) / 72)

    const made = await makeSampleBookPdf(deps)

    expect([...written.keys()]).toEqual([
      path.join('out', 'demo-book-thailand-view.pdf'),
    ])
    const doc = await PDFDocument.load(written.get(made.pdf))
    const pages = doc.getPages()
    expect(made).toMatchObject({ sheets: 56, photos: 88 })
    expect(pages).toHaveLength(56)
    const [cover, ...spreads] = pages.map((page) => {
      const { width, height } = page.getSize()
      const trim = page.getTrimBox()
      return [mm(width), mm(height), mm(trim.width), mm(trim.height)]
    })
    expect(cover).toEqual([280, 210, 280, 210])
    expect(new Set(spreads.map(String))).toEqual(
      new Set([String([560, 210, 560, 210])]),
    )
  }, 60_000)

  it('fails when a photo would print as paper', async () => {
    const { deps, written } = await runDeps({ photos: async () => undefined })

    await expect(makeSampleBookPdf(deps)).rejects.toThrow(
      /photos left as paper/,
    )
    expect(written.size).toBe(0)
  }, 60_000)

  it('fails when the book does not parse', async () => {
    const broken = async (file) => {
      const module = await importFile(file)
      return file.endsWith('book.ts')
        ? {
            ...module,
            COVER_DESIGN: { ...module.COVER_DESIGN, coverColor: 'red' },
          }
        : module
    }
    const { deps } = await runDeps({ importFile: broken })

    await expect(makeSampleBookPdf(deps)).rejects.toThrow(/does not parse/)
  })
})

describe('runCli', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  /** Chromium stand-in: the page runs the decoder here, on stubbed fetch / bitmap / canvas globals. */
  function fakeBrowser(response) {
    const urls = []
    vi.stubGlobal('fetch', async (url) => {
      urls.push(url)
      return { ...response, blob: async () => new Blob([]) }
    })
    vi.stubGlobal('createImageBitmap', async () => ({ width: 4, height: 3 }))
    vi.stubGlobal(
      'OffscreenCanvas',
      class {
        constructor(width, height) {
          this.size = [width, height]
        }
        getContext() {
          return { drawImage: () => undefined }
        }
        async convertToBlob() {
          return new Blob([fakeJpeg(...this.size)])
        }
      },
    )
    const closed = []
    const chromium = {
      launch: async () => ({
        newPage: async () => ({ evaluate: (fn, arg) => fn(arg) }),
        close: async () => void closed.push('browser'),
      }),
    }
    const createServer = async () => ({
      ssrLoadModule: (file) => import(file),
      close: async () => void closed.push('server'),
    })
    return { urls, closed, chromium, createServer }
  }

  function fakeFs() {
    const written = new Map()
    return {
      written,
      fs: {
        mkdir: async () => undefined,
        readFile: async (file) =>
          file.includes(`${path.sep}fonts${path.sep}`)
            ? fs.readFile(file)
            : Promise.reject(new Error('ENOENT')),
        writeFile: async (file, bytes) => void written.set(file, bytes),
      },
    }
  }

  it('fetches each photo at full width, keeps it as JPEG and writes both PDFs', async () => {
    const { urls, closed, chromium, createServer } = fakeBrowser({ ok: true })
    const { fs: files, written } = fakeFs()
    const log = vi.fn()

    const made = await runCli({
      outDir: 'out',
      root,
      createServer,
      chromium,
      fs: files,
      log,
    })

    expect(made.sheets).toBe(112)
    expect(urls).toHaveLength(88)
    expect(urls[0].endsWith(`/01-${String(PHOTO_WIDTH)}.webp`)).toBe(true)
    expect(written.get(path.join('out', 'photos', '01.jpg'))).toEqual(
      fakeJpeg(4, 3),
    )
    expect(written.has(path.join('out', PDF_FILE))).toBe(true)
    expect(log).toHaveBeenCalledWith(expect.stringMatching(/^photo 01: 0 KB$/))
    expect(closed).toEqual(['browser', 'server'])
  }, 60_000)

  it('makes the preview from the 1600 px files at a lower quality, kept apart, under its own names', async () => {
    const { urls, chromium, createServer } = fakeBrowser({ ok: true })
    const qualities = []
    const { fs: files, written } = fakeFs()
    const evaluating = chromium.launch
    chromium.launch = async () => {
      const browser = await evaluating()
      const page = await browser.newPage()
      return {
        ...browser,
        newPage: async () => ({
          evaluate: (fn, arg) => {
            qualities.push(arg.quality)
            return page.evaluate(fn, arg)
          },
        }),
      }
    }

    const made = await runCli({
      outDir: 'out',
      root,
      createServer,
      chromium,
      fs: files,
      log: vi.fn(),
      output: PREVIEW,
    })

    expect(made.sheets).toBe(112)
    expect(urls[0].endsWith('/01-1600.webp')).toBe(true)
    expect(new Set(qualities)).toEqual(new Set([0.75]))
    expect(written.has(path.join('out', 'photos-1600', '01.jpg'))).toBe(true)
    expect(written.has(path.join('out', 'photos', '01.jpg'))).toBe(false)
    expect(made.pdf).toBe(path.join('out', 'demo-book-thailand-preview.pdf'))
    expect(made.coverPdf).toBe(
      path.join('out', 'demo-book-thailand-preview-cover.pdf'),
    )
    expect(written.has(path.join('out', PDF_FILE))).toBe(false)
  }, 60_000)

  it('stops on a photo the host does not serve, closing the browser and the server', async () => {
    const { closed, chromium, createServer } = fakeBrowser({
      ok: false,
      status: 404,
    })
    const { fs: files } = fakeFs()

    await expect(
      runCli({
        outDir: 'out',
        root,
        createServer,
        chromium,
        fs: files,
        log: vi.fn(),
      }),
    ).rejects.toThrow(/01-3840\.webp: HTTP 404/)
    expect(closed).toEqual(['browser', 'server'])
  }, 60_000)
})

describe('cliOptions', () => {
  it('prints at full quality into the default folder when given nothing', () => {
    expect(cliOptions([])).toEqual({ outDir: undefined, output: PRINT })
  })

  it('takes the folder and --preview in either order', () => {
    expect(cliOptions(['shared/out', '--preview'])).toEqual({
      outDir: 'shared/out',
      output: PREVIEW,
    })
    expect(cliOptions(['--preview', 'shared/out'])).toEqual({
      outDir: 'shared/out',
      output: PREVIEW,
    })
  })

  it('makes the view for --view, alone or with --preview', () => {
    expect(cliOptions(['--view']).output).toBe(VIEW)
    expect(cliOptions(['--preview', '--view', 'out'])).toEqual({
      outDir: 'out',
      output: VIEW,
    })
  })

  it('reads the view from the preview photos under its own name', () => {
    expect(VIEW).toMatchObject({
      photoWidth: PREVIEW.photoWidth,
      jpegQuality: PREVIEW.jpegQuality,
      photosDir: PREVIEW.photosDir,
      view: true,
    })
    expect([PRINT.pdf, PREVIEW.pdf]).not.toContain(VIEW.pdf)
  })

  it('refuses an option it does not know', () => {
    expect(() => cliOptions(['--draft'])).toThrow(/unknown option --draft/)
  })

  it('keeps the preview smaller than print and its files apart', () => {
    expect(PREVIEW.photoWidth).toBeLessThan(PRINT.photoWidth)
    expect(PREVIEW.jpegQuality).toBeLessThan(PRINT.jpegQuality)
    expect(
      new Set([PREVIEW.pdf, PREVIEW.cover, PRINT.pdf, PRINT.cover]).size,
    ).toBe(4)
    expect(PREVIEW.photosDir).not.toBe(PRINT.photosDir)
  })
})

describe('cachedPhotos', () => {
  it('reads a kept photo back without fetching it', async () => {
    const fetched = []
    const photos = cachedPhotos({
      dir: 'photos',
      readFile: async (file) => Buffer.from(file),
      writeFile: async () => {
        throw new Error('no write')
      },
      fetchJpeg: async (id) => void fetched.push(id),
    })

    expect(new TextDecoder().decode(await photos('07'))).toBe(
      path.join('photos', '07.jpg'),
    )
    expect(fetched).toEqual([])
  })

  it('fetches a photo not kept yet and keeps it', async () => {
    const kept = new Map()
    const photos = cachedPhotos({
      dir: 'photos',
      readFile: async () => {
        throw new Error('ENOENT')
      },
      writeFile: async (file, bytes) => void kept.set(file, bytes),
      fetchJpeg: async () => fakeJpeg(4, 3),
    })

    const bytes = await photos('07')

    expect(bytes).toEqual(fakeJpeg(4, 3))
    expect(kept.get(path.join('photos', '07.jpg'))).toBe(bytes)
  })
})
