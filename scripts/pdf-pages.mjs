/* PDF pages as PNG files a worker can Read, with no native tools: `pnpm pdf:pages <file.pdf> [--pages 1-4]
   [--out dir] [--scale 0.5]` renders the pages with pdf.js (`pdfjs-dist`) inside Playwright's Chromium and writes
   `<out>/<name>-p<N>.png` (default out `.cache/agent/pdf-pages`, scale 0.5: 1 pt = 0.5 px; all pages when `--pages`
   is not given). `renderPdfPages` is the same render for a test, which can also measure painted area (`probes`). */
import fs from 'node:fs/promises'
import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

export const DEFAULT_OUT = '.cache/agent/pdf-pages'
export const DEFAULT_SCALE = 0.5

const ORIGIN = 'http://pdf-pages.invalid'
const PDF_PATH = '/document.pdf'
const MIME = {
  '.mjs': 'text/javascript',
  '.pdf': 'application/pdf',
  '.wasm': 'application/wasm',
}

/** `[from, to]` (1-based, inclusive) of `"3"` or `"1-4"`. */
export function pageRange(text) {
  const match = /^(\d+)(?:-(\d+))?$/.exec(text)
  if (match === null) throw new Error(`--pages: expected N or N-M, got ${text}`)
  const from = Number(match[1])
  const to = match[2] === undefined ? from : Number(match[2])
  if (from < 1 || to < from) throw new Error(`--pages: bad range ${text}`)
  return [from, to]
}

/** The CLI arguments as `{ file, range, out, scale }`; `range` is undefined for every page. */
export function cliOptions(args) {
  const options = { file: undefined, range: undefined, out: DEFAULT_OUT }
  let scale = DEFAULT_SCALE
  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i]
    if (!arg.startsWith('--')) {
      options.file = arg
      continue
    }
    const value = args[i + 1]
    if (value === undefined) throw new Error(`${arg} needs a value`)
    i += 1
    if (arg === '--pages') options.range = pageRange(value)
    else if (arg === '--out') options.out = value
    else if (arg === '--scale') scale = Number(value)
    else throw new Error(`unknown option ${arg}`)
  }
  if (options.file === undefined)
    throw new Error(
      'usage: pdf:pages <file.pdf> [--pages 1-4] [--out dir] [--scale 0.5]',
    )
  if (!(scale > 0)) throw new Error('--scale must be a positive number')
  return { ...options, scale }
}

/**
 * A request for `url` under the render origin: an empty document at `/`, the PDF's `bytes` at `/document.pdf`, else
 * a file of the pdf.js package at `libDir` (outside it or missing: 404).
 */
export async function serveFile(url, { bytes, libDir, readFile }) {
  const { pathname } = new URL(url)
  if (pathname === '/')
    return { status: 200, contentType: 'text/html', body: '<!doctype html>' }
  if (pathname === PDF_PATH)
    return { status: 200, contentType: MIME['.pdf'], body: bytes }
  const file = path.join(libDir, pathname)
  if (!file.startsWith(libDir + path.sep)) return { status: 404, body: '' }
  const body = await readFile(file).catch(() => undefined)
  if (body === undefined) return { status: 404, body: '' }
  const contentType = MIME[path.extname(file)] ?? 'application/octet-stream'
  return { status: 200, contentType, body }
}

/**
 * In a Chromium page: renders the pages in `range` (`[from, to]`, 1-based; null: all) of `/document.pdf` at `scale`
 * with pdf.js and returns the page `count` and, per page, its PNG
 * (base64), size in px and, for `probes[n]` (`{ background: [r, g, b], rects }`, rects in mm from the page's top-left
 * media corner), each rect's share of pixels that differ from the background by more than `tolerance` per channel.
 * `load(url)` imports pdf.js and `canvas()` makes a canvas (the page's own by default; a test passes stand-ins).
 */
export async function renderInPage(
  { range, scale, probes, tolerance },
  {
    load = (url) => import(url),
    canvas: makeCanvas = () => document.createElement('canvas'),
  } = {},
) {
  const pdfjs = await load('/build/pdf.min.mjs')
  pdfjs.GlobalWorkerOptions.workerSrc = '/build/pdf.worker.min.mjs'
  const task = pdfjs.getDocument({
    url: '/document.pdf',
    standardFontDataUrl: '/standard_fonts/',
    cMapUrl: '/cmaps/',
    wasmUrl: '/wasm/',
    // No eval-built font renderers (CVE-2024-4367 class): a PDF may come from anywhere.
    isEvalSupported: false,
  })
  const doc = await task.promise
  const pxPerMm = (72 / 25.4) * scale
  const painted = (context, background, rect) => {
    const x = Math.round(rect.x * pxPerMm)
    const y = Math.round(rect.y * pxPerMm)
    const w = Math.max(1, Math.round(rect.width * pxPerMm))
    const h = Math.max(1, Math.round(rect.height * pxPerMm))
    const { data } = context.getImageData(x, y, w, h)
    let count = 0
    for (let i = 0; i < data.length; i += 4) {
      const differs =
        Math.abs(data[i] - background[0]) > tolerance ||
        Math.abs(data[i + 1] - background[1]) > tolerance ||
        Math.abs(data[i + 2] - background[2]) > tolerance
      if (differs) count += 1
    }
    return count / (w * h)
  }
  const out = []
  const [from, to] = range ?? [1, doc.numPages]
  for (let n = from; n <= Math.min(to, doc.numPages); n += 1) {
    const page = await doc.getPage(n)
    const viewport = page.getViewport({ scale })
    const canvas = makeCanvas()
    canvas.width = Math.ceil(viewport.width)
    canvas.height = Math.ceil(viewport.height)
    const context = canvas.getContext('2d', { willReadFrequently: true })
    await page.render({ canvasContext: context, canvas, viewport }).promise
    const probe = probes[n]
    const coverage =
      probe === undefined
        ? []
        : probe.rects.map((rect) => painted(context, probe.background, rect))
    const png = canvas
      .toDataURL('image/png')
      .slice('data:image/png;base64,'.length)
    out.push({
      page: n,
      width: canvas.width,
      height: canvas.height,
      png,
      coverage,
    })
    page.cleanup()
  }
  const count = doc.numPages
  await task.destroy()
  return { count, pages: out }
}

/**
 * Renders a PDF's pages in `browser` (Playwright Chromium). `bytes` is the PDF; `range` the 1-based `[from, to]`
 * (default: all pages); `libDir` the `pdfjs-dist` package directory; `probes` as `renderInPage`. Returns
 * `{ count, pages: [{ page, width, height, png: Buffer, coverage }] }`.
 */
export async function renderPdfPages({
  browser,
  bytes,
  libDir,
  readFile = fs.readFile,
  range = null,
  scale = DEFAULT_SCALE,
  probes = {},
  tolerance = 24,
}) {
  const page = await browser.newPage()
  try {
    await page.route(`${ORIGIN}/**`, async (route) => {
      await route.fulfill(
        await serveFile(route.request().url(), { bytes, libDir, readFile }),
      )
    })
    await page.goto(`${ORIGIN}/`)
    const rendered = await page.evaluate(renderInPage, {
      range,
      scale,
      probes,
      tolerance,
    })
    return {
      count: rendered.count,
      pages: rendered.pages.map((one) => ({
        ...one,
        png: Buffer.from(one.png, 'base64'),
      })),
    }
  } finally {
    await page.close()
  }
}

const require = createRequire(import.meta.url)

/**
 * The `pdfjs-dist` package directory (`PDFJS_DIST_DIR` overrides it); `entry()` is the path of its
 * `build/pdf.min.mjs`.
 */
export function pdfjsDir(
  env = process.env,
  entry = () => require.resolve('pdfjs-dist/build/pdf.min.mjs'),
) {
  if (env.PDFJS_DIST_DIR !== undefined) return path.resolve(env.PDFJS_DIST_DIR)
  return path.dirname(path.dirname(entry()))
}

/** The CLI: renders the chosen pages of `args`' file and writes them as PNGs; returns the written paths. */
export async function runCli({ args, chromium, fs: files, libDir, log }) {
  const { file, range, out, scale } = cliOptions(args)
  const started = performance.now()
  const bytes = await files.readFile(file)
  const browser = await chromium.launch()
  try {
    const { count, pages } = await renderPdfPages({
      browser,
      bytes,
      libDir,
      readFile: files.readFile,
      range: range ?? null,
      scale,
    })
    await files.mkdir(out, { recursive: true })
    const name = path.basename(file, path.extname(file))
    const written = []
    for (const one of pages) {
      const png = path.join(out, `${name}-p${String(one.page)}.png`)
      await files.writeFile(png, one.png)
      written.push(png)
      log(`${png} ${String(one.width)}×${String(one.height)}`)
    }
    const seconds = ((performance.now() - started) / 1000).toFixed(1)
    log(`${String(pages.length)} of ${String(count)} pages in ${seconds} s`)
    return written
  } finally {
    await browser.close()
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { chromium } = await import('@playwright/test')
  await runCli({
    args: process.argv.slice(2),
    chromium,
    fs,
    libDir: pdfjsDir(),
    log: console.log,
  })
}
