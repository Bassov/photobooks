import path from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import {
  DEFAULT_OUT,
  DEFAULT_SCALE,
  cliOptions,
  pageRange,
  pdfjsDir,
  renderInPage,
  renderPdfPages,
  runCli,
  serveFile,
} from './pdf-pages.mjs'

const LIB = path.resolve('/lib/pdfjs-dist')
const PX_PER_MM = 72 / 25.4

/** A pdf.js stand-in: `count` pages of `widthPx` × `heightPx` at scale 1, each painting `paint(n, x, y)`'s RGB. */
function fakePdfjs({ count, widthPx, heightPx, paint }) {
  const calls = { getDocument: [], rendered: [], destroyed: 0, cleaned: 0 }
  const module = {
    GlobalWorkerOptions: {},
    getDocument: (options) => {
      calls.getDocument.push(options)
      return {
        promise: Promise.resolve({
          numPages: count,
          getPage: (n) =>
            Promise.resolve({
              getViewport: ({ scale }) => ({
                width: widthPx * scale,
                height: heightPx * scale,
              }),
              render: ({ canvas }) => {
                calls.rendered.push(n)
                canvas.page = n
                return { promise: Promise.resolve() }
              },
              cleanup: () => {
                calls.cleaned += 1
              },
            }),
        }),
        destroy: () => {
          calls.destroyed += 1
          return Promise.resolve()
        },
      }
    },
  }
  const canvas = () => {
    const self = {
      width: 0,
      height: 0,
      page: 0,
      getContext: () => ({
        getImageData: (x, y, w, h) => {
          const data = new Uint8ClampedArray(w * h * 4)
          for (let j = 0; j < h; j += 1)
            for (let i = 0; i < w; i += 1)
              data.set(paint(self.page, x + i, y + j), (j * w + i) * 4)
          return { data }
        },
      }),
      toDataURL: () => `data:image/png;base64,${btoa(`png${self.page}`)}`,
    }
    return self
  }
  return { module, canvas, calls }
}

describe('pageRange', () => {
  it('reads one page and a range', () => {
    expect(pageRange('3')).toEqual([3, 3])
    expect(pageRange('1-4')).toEqual([1, 4])
  })

  it('refuses text, page 0 and a backwards range', () => {
    expect(() => pageRange('a')).toThrow('expected N or N-M, got a')
    expect(() => pageRange('0')).toThrow('bad range 0')
    expect(() => pageRange('4-2')).toThrow('bad range 4-2')
  })
})

describe('cliOptions', () => {
  it('defaults to every page at scale 0.5 into the agent cache', () => {
    expect(cliOptions(['book.pdf'])).toEqual({
      file: 'book.pdf',
      range: undefined,
      out: DEFAULT_OUT,
      scale: DEFAULT_SCALE,
    })
    expect(DEFAULT_SCALE).toBe(0.5)
    expect(DEFAULT_OUT).toBe('.cache/agent/pdf-pages')
  })

  it('reads --pages, --out and --scale around the file', () => {
    expect(
      cliOptions(['--pages', '2-3', 'b.pdf', '--out', 'o', '--scale', '1']),
    ).toEqual({ file: 'b.pdf', range: [2, 3], out: 'o', scale: 1 })
  })

  it('refuses a missing file, a missing value, an unknown option and a bad scale', () => {
    expect(() => cliOptions([])).toThrow('usage: pdf:pages <file.pdf>')
    expect(() => cliOptions(['b.pdf', '--out'])).toThrow('--out needs a value')
    expect(() => cliOptions(['b.pdf', '--dpi', '9'])).toThrow(
      'unknown option --dpi',
    )
    expect(() => cliOptions(['b.pdf', '--scale', '0'])).toThrow(
      '--scale must be a positive number',
    )
    expect(() => cliOptions(['b.pdf', '--scale', 'x'])).toThrow(
      '--scale must be a positive number',
    )
  })
})

describe('serveFile', () => {
  const bytes = new Uint8Array([1, 2])
  const files = {
    [path.join(LIB, 'build/pdf.min.mjs')]: 'js',
    [path.join(LIB, 'wasm/a.wasm')]: 'w',
    [path.join(LIB, 'cmaps/x')]: 'c',
  }
  const readFile = (file) =>
    file in files
      ? Promise.resolve(files[file])
      : Promise.reject(new Error('ENOENT'))
  const serve = (pathname) =>
    serveFile(`http://pdf-pages.invalid${pathname}`, {
      bytes,
      libDir: LIB,
      readFile,
    })

  it('serves an empty document at the root and the PDF bytes', async () => {
    expect(await serve('/')).toEqual({
      status: 200,
      contentType: 'text/html',
      body: '<!doctype html>',
    })
    expect(await serve('/document.pdf')).toEqual({
      status: 200,
      contentType: 'application/pdf',
      body: bytes,
    })
  })

  it('serves package files with their type', async () => {
    expect(await serve('/build/pdf.min.mjs')).toEqual({
      status: 200,
      contentType: 'text/javascript',
      body: 'js',
    })
    expect(await serve('/wasm/a.wasm')).toEqual({
      status: 200,
      contentType: 'application/wasm',
      body: 'w',
    })
    expect(await serve('/cmaps/x')).toEqual({
      status: 200,
      contentType: 'application/octet-stream',
      body: 'c',
    })
  })

  it('answers 404 for a missing file and for a path outside the package', async () => {
    expect(await serve('/build/none.mjs')).toEqual({ status: 404, body: '' })
    expect(
      await serveFile('http://pdf-pages.invalid/x', {
        bytes,
        libDir: `${LIB}/build/pdf.min.mjs/..`,
        readFile,
      }),
    ).toEqual({ status: 404, body: '' })
  })
})

describe('renderInPage', () => {
  // Page n paints its left half (x < 50 px) black on white.
  const fake = () =>
    fakePdfjs({
      count: 3,
      widthPx: 100,
      heightPx: 40,
      paint: (_n, x) => (x < 50 ? [0, 0, 0] : [255, 255, 255]),
    })

  it('renders every page with pdf.js served from the page origin', async () => {
    const { module, canvas, calls } = fake()
    const load = vi.fn(() => Promise.resolve(module))

    const result = await renderInPage(
      { range: null, scale: 2, probes: {}, tolerance: 24 },
      { load, canvas },
    )

    expect(load).toHaveBeenCalledWith('/build/pdf.min.mjs')
    expect(module.GlobalWorkerOptions.workerSrc).toBe(
      '/build/pdf.worker.min.mjs',
    )
    expect(calls.getDocument).toEqual([
      {
        url: '/document.pdf',
        standardFontDataUrl: '/standard_fonts/',
        cMapUrl: '/cmaps/',
        wasmUrl: '/wasm/',
        isEvalSupported: false,
      },
    ])
    expect(result.count).toBe(3)
    expect(result.pages).toEqual(
      [1, 2, 3].map((n) => ({
        page: n,
        width: 200,
        height: 80,
        png: btoa(`png${String(n)}`),
        coverage: [],
      })),
    )
    expect(calls.cleaned).toBe(3)
    expect(calls.destroyed).toBe(1)
  })

  it('renders only the range, clipped to the page count', async () => {
    const { module, canvas, calls } = fake()

    const result = await renderInPage(
      { range: [2, 9], scale: 1, probes: {}, tolerance: 24 },
      { load: () => Promise.resolve(module), canvas },
    )

    expect(calls.rendered).toEqual([2, 3])
    expect(result.pages.map((one) => one.page)).toEqual([2, 3])
  })

  it('measures each probe rect as the share of pixels off the background', async () => {
    const { module, canvas } = fake()
    const mm = (px) => px / PX_PER_MM
    const probes = {
      1: {
        background: [255, 255, 255],
        rects: [
          { x: 0, y: 0, width: mm(100), height: mm(40) },
          { x: 0, y: 0, width: mm(40), height: mm(10) },
          { x: mm(60), y: 0, width: mm(20), height: mm(10) },
          { x: mm(10), y: 0, width: 0, height: 0 },
        ],
      },
    }

    const result = await renderInPage(
      { range: [1, 2], scale: 1, probes, tolerance: 24 },
      { load: () => Promise.resolve(module), canvas },
    )

    expect(result.pages[0].coverage).toEqual([0.5, 1, 0, 1])
    expect(result.pages[1].coverage).toEqual([])
  })

  it('counts a pixel within the tolerance of the background as background on every channel', async () => {
    const shades = [
      [20, 0, 0],
      [0, 20, 0],
      [0, 0, 20],
      [0, 0, 30],
    ]
    const { module, canvas } = fakePdfjs({
      count: 1,
      widthPx: 4,
      heightPx: 1,
      paint: (_n, x) => shades[x],
    })
    const rect = (x) => ({
      x: x / PX_PER_MM,
      y: 0,
      width: 1 / PX_PER_MM,
      height: 1 / PX_PER_MM,
    })

    const result = await renderInPage(
      {
        range: null,
        scale: 1,
        probes: { 1: { background: [0, 0, 0], rects: [0, 1, 2, 3].map(rect) } },
        tolerance: 24,
      },
      { load: () => Promise.resolve(module), canvas },
    )

    expect(result.pages[0].coverage).toEqual([0, 0, 0, 1])
  })

  it('flags red and green off the background as well as blue', async () => {
    const shades = [
      [30, 0, 0],
      [0, 30, 0],
    ]
    const { module, canvas } = fakePdfjs({
      count: 1,
      widthPx: 2,
      heightPx: 1,
      paint: (_n, x) => shades[x],
    })
    const rect = (x) => ({
      x: x / PX_PER_MM,
      y: 0,
      width: 1 / PX_PER_MM,
      height: 1 / PX_PER_MM,
    })

    const result = await renderInPage(
      {
        range: null,
        scale: 1,
        probes: { 1: { background: [0, 0, 0], rects: [0, 1].map(rect) } },
        tolerance: 24,
      },
      { load: () => Promise.resolve(module), canvas },
    )

    expect(result.pages[0].coverage).toEqual([1, 1])
  })
})

/** A Playwright browser stand-in whose page runs `renderInPage` with the fake pdf.js and answers routes. */
function fakeBrowser(fake) {
  const log = { routes: [], goto: [], closed: 0, evaluated: [] }
  const page = {
    route: async (pattern, handler) => {
      log.routes.push(pattern)
      await handler({
        request: () => ({ url: () => 'http://pdf-pages.invalid/document.pdf' }),
        fulfill: (response) => {
          log.fulfilled = response
          return Promise.resolve()
        },
      })
    },
    goto: (url) => {
      log.goto.push(url)
      return Promise.resolve()
    },
    evaluate: (fn, arg) => {
      log.evaluated.push(arg)
      return fn(arg, {
        load: () => Promise.resolve(fake.module),
        canvas: fake.canvas,
      })
    },
    close: () => {
      log.closed += 1
      return Promise.resolve()
    },
  }
  return { browser: { newPage: () => Promise.resolve(page) }, log }
}

describe('renderPdfPages', () => {
  it('serves the PDF on its own origin and returns PNG buffers', async () => {
    const fake = fakePdfjs({
      count: 2,
      widthPx: 10,
      heightPx: 10,
      paint: () => [0, 0, 0],
    })
    const { browser, log } = fakeBrowser(fake)
    const bytes = new Uint8Array([7])

    const result = await renderPdfPages({ browser, bytes, libDir: LIB })

    expect(log.routes).toEqual(['http://pdf-pages.invalid/**'])
    expect(log.fulfilled).toEqual({
      status: 200,
      contentType: 'application/pdf',
      body: bytes,
    })
    expect(log.goto).toEqual(['http://pdf-pages.invalid/'])
    expect(log.evaluated).toEqual([
      { range: null, scale: 0.5, probes: {}, tolerance: 24 },
    ])
    expect(result.count).toBe(2)
    expect(result.pages.map((one) => one.png.toString())).toEqual([
      'png1',
      'png2',
    ])
    expect(log.closed).toBe(1)
  })

  it('closes the page when the render fails', async () => {
    const fake = fakePdfjs({
      count: 1,
      widthPx: 10,
      heightPx: 10,
      paint: () => [0, 0, 0],
    })
    const { browser, log } = fakeBrowser(fake)
    fake.module.getDocument = () => ({
      promise: Promise.reject(new Error('bad pdf')),
    })

    await expect(
      renderPdfPages({ browser, bytes: new Uint8Array(), libDir: LIB }),
    ).rejects.toThrow('bad pdf')
    expect(log.closed).toBe(1)
  })
})

describe('pdfjsDir', () => {
  it('takes PDFJS_DIST_DIR when set', () => {
    expect(pdfjsDir({ PDFJS_DIST_DIR: 'x/pdfjs' })).toBe(
      path.resolve('x/pdfjs'),
    )
  })

  it('is the package directory of the resolved build', () => {
    const entry = () =>
      path.resolve('/repo/node_modules/pdfjs-dist/build/pdf.min.mjs')

    expect(pdfjsDir({}, entry)).toBe(
      path.resolve('/repo/node_modules/pdfjs-dist'),
    )
  })
})

describe('runCli', () => {
  it('writes one PNG per rendered page and logs the time', async () => {
    const fake = fakePdfjs({
      count: 5,
      widthPx: 10,
      heightPx: 20,
      paint: () => [0, 0, 0],
    })
    const { browser } = fakeBrowser(fake)
    const chromium = {
      launch: vi.fn(() =>
        Promise.resolve({ ...browser, close: vi.fn(() => Promise.resolve()) }),
      ),
    }
    const written = {}
    const files = {
      readFile: vi.fn(() => Promise.resolve(new Uint8Array([1]))),
      mkdir: vi.fn(() => Promise.resolve()),
      writeFile: (file, bytes) => {
        written[file] = bytes.toString()
        return Promise.resolve()
      },
    }
    const log = vi.fn()

    const paths = await runCli({
      args: ['dir/book.pdf', '--pages', '2-3', '--out', 'o', '--scale', '1'],
      chromium,
      fs: files,
      libDir: LIB,
      log,
    })

    expect(files.readFile).toHaveBeenCalledWith('dir/book.pdf')
    expect(files.mkdir).toHaveBeenCalledWith('o', { recursive: true })
    expect(paths).toEqual([
      path.join('o', 'book-p2.png'),
      path.join('o', 'book-p3.png'),
    ])
    expect(written).toEqual({
      [path.join('o', 'book-p2.png')]: 'png2',
      [path.join('o', 'book-p3.png')]: 'png3',
    })
    expect(log).toHaveBeenCalledWith(`${path.join('o', 'book-p2.png')} 10×20`)
    expect(log.mock.calls.at(-1)?.[0]).toMatch(/^2 of 5 pages in \d+\.\d s$/)
    const launched = await chromium.launch.mock.results[0].value
    expect(launched.close).toHaveBeenCalledOnce()
  })

  it('renders every page without --pages', async () => {
    const fake = fakePdfjs({
      count: 2,
      widthPx: 10,
      heightPx: 10,
      paint: () => [0, 0, 0],
    })
    const { browser, log: pageLog } = fakeBrowser(fake)
    const chromium = {
      launch: () =>
        Promise.resolve({ ...browser, close: () => Promise.resolve() }),
    }
    const files = {
      readFile: () => Promise.resolve(new Uint8Array()),
      mkdir: () => Promise.resolve(),
      writeFile: () => Promise.resolve(),
    }

    const paths = await runCli({
      args: ['b.pdf'],
      chromium,
      fs: files,
      libDir: LIB,
      log: () => undefined,
    })

    expect(pageLog.evaluated[0].range).toBeNull()
    expect(paths).toEqual([
      path.join(DEFAULT_OUT, 'b-p1.png'),
      path.join(DEFAULT_OUT, 'b-p2.png'),
    ])
  })
})
