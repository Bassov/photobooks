import type { Locator, Page } from '@playwright/test'
import type { SitePageInput } from '../src/site/siteInput'
import { expect, test } from './fixtures/coverage'
import {
  dispatch,
  makeBook,
  need,
  quartersPng,
  snapshot,
} from './fixtures/coverQuarters'
import { polkaBookReady } from './fixtures/polkaHost'
import {
  connectPolkaHosting,
  routeFakeR2,
  serveStatic,
  writeTree,
} from './fixtures/polkaPublish'
import { polkaPublishToDone } from './fixtures/siteExport'

// site-cover-title-font (site-viewer "Cover title face"): the book's Title font reaches the front cover title in the
// editor's Preview and on the published site, in all four designs: Lora italic, Lora upright (both 400), the site's
// sans (the design's weight). A site written without the value keeps the design's own face. A 60-character title
// stays inside the front in every case.

test.use({ viewport: { width: 1440, height: 900 } })

/** 60 characters. */
const TITLE = 'A summer by the sea with the whole family, the boat and dogs'

const DESIGNS = {
  A: 'photo',
  B: 'cloth-photo',
  C: 'type',
  D: 'band',
} as const
type Letter = keyof typeof DESIGNS
const LETTERS = Object.keys(DESIGNS) as Letter[]
const FONTS = ['serif-italic', 'serif', 'sans'] as const
type Font = (typeof FONTS)[number]

/** The design's own title weight (engine.css): what the sans keeps. */
const DESIGN_WEIGHT: Record<Letter, string> = {
  A: '600',
  B: '400',
  C: '800',
  D: '600',
}

interface Face {
  family: string
  style: string
  weight: string
}

const LORA = /^"?Lora Variable"?,/
const INTER = /^"?Inter Variable"?,/

/** The face the front title computes for `font` in design `letter`; `undefined`: an entry without one. */
function expected(letter: Letter, font: Font | undefined) {
  if (font === 'serif-italic')
    return { family: LORA, style: 'italic', weight: '400' }
  if (font === 'serif') return { family: LORA, style: 'normal', weight: '400' }
  if (font === 'sans' || letter !== 'B')
    return { family: INTER, style: 'normal', weight: DESIGN_WEIGHT[letter] }
  return { family: LORA, style: 'italic', weight: '400' }
}

function expectFace(face: Face, letter: Letter, font: Font | undefined) {
  const want = expected(letter, font)
  const where = `design ${letter}, ${font ?? 'no Title font'}`
  expect(face.family, where).toMatch(want.family)
  expect({ style: face.style, weight: face.weight }, where).toEqual({
    style: want.style,
    weight: want.weight,
  })
}

/** The front title's computed face, and its text's box against the front's (px; the front clips). */
async function readFront(front: Locator) {
  await front.page().evaluate(() => document.fonts.ready)
  return front.evaluate((el) => {
    const title = el.querySelector('.ps-pb-cover-title')
    if (!title) throw new Error('no front title')
    const s = getComputedStyle(title)
    const range = document.createRange()
    range.selectNodeContents(title)
    const t = range.getBoundingClientRect()
    const c = el.getBoundingClientRect()
    return {
      face: { family: s.fontFamily, style: s.fontStyle, weight: s.fontWeight },
      text: title.textContent,
      inside:
        t.left >= c.left - 0.5 &&
        t.right <= c.right + 0.5 &&
        t.top >= c.top - 0.5 &&
        t.bottom <= c.bottom + 0.5,
      box: [
        t.left - c.left,
        t.right - c.right,
        t.top - c.top,
        t.bottom - c.bottom,
      ],
    }
  })
}

interface PreviewWindow {
  __polkaPreview?: { open: () => void; close: () => void }
}

/** A saved book of two photos, the first on the front, titled `TITLE` (the Preview's cover title is the book's). */
async function titledBook(page: Page) {
  await makeBook(page, [
    ['a-quarters.png', quartersPng(1200, 800)],
    ['b-quarters.png', quartersPng(1200, 800)],
  ])
  const quarters = async () =>
    Object.entries((await snapshot(page)).book.assets).find(([, a]) =>
      a.relativePath?.endsWith('a-quarters.png'),
    )?.[0]
  await expect.poll(quarters, { timeout: 30_000 }).toBeDefined()
  await dispatch(page, {
    type: 'setCoverPhoto',
    assetId: need(await quarters(), 'the photo'),
  })
  await dispatch(page, { type: 'setCoverText', panel: 'front', text: TITLE })
  await dispatch(page, { type: 'setTitle', title: TITLE })
  await page.keyboard.press('Control+s')
  await polkaBookReady(page, { saved: true })
}

test('Preview: the front title in the Title font for every design, a 60-character title inside the front', async ({
  page,
}) => {
  test.setTimeout(240_000)
  expect(TITLE).toHaveLength(60)
  await titledBook(page)
  await expect
    .poll(() =>
      page.evaluate(
        () => (window as unknown as PreviewWindow).__polkaPreview !== undefined,
      ),
    )
    .toBe(true)
  const preview = page.locator('.pk-preview .pk-site.ps-pv')
  const front = preview
    .locator('.ps-pv-stage .ps-b3d-front-out .ps-pb-cover')
    .first()
  for (const letter of LETTERS) {
    const shots: Buffer[] = []
    for (const font of FONTS) {
      await dispatch(page, {
        type: 'setCoverStyle',
        patch: { design: DESIGNS[letter], titleFont: font },
      })
      await page.evaluate(() => {
        ;(window as unknown as PreviewWindow).__polkaPreview?.open()
      })
      await expect(preview).toHaveAttribute('data-state', 'hand')
      await expect(front).toHaveAttribute('data-design', letter)
      const read = await readFront(front)
      expectFace(read.face, letter, font)
      expect(read.inside, `${letter} ${font}: ${String(read.box)}`).toBe(true)
      // painted: the three fonts draw the title differently
      shots.push(await front.locator('.ps-pb-cover-title').screenshot())
      await page.evaluate(() => {
        ;(window as unknown as PreviewWindow).__polkaPreview?.close()
      })
      await expect(page.locator('.pk-preview')).toHaveCount(0)
    }
    const [italic, upright, sans] = shots.map((b) => b.toString('base64'))
    expect(italic, `${letter}: Lora italic vs Lora`).not.toBe(upright)
    expect(upright, `${letter}: Lora vs sans`).not.toBe(sans)
    expect(italic, `${letter}: Lora italic vs sans`).not.toBe(sans)
  }
})

/** The page's `#site-data` text. */
function dataText(html: string): string {
  return need(
    /<script[^>]*id="site-data"[^>]*>([\s\S]*?)<\/script>/.exec(html)?.[1],
    '#site-data',
  )
}

/** A home page's catalog data: its text in the page, the data, the first book. */
function catalogOf(html: string) {
  const text = dataText(html)
  const data = JSON.parse(text) as SitePageInput
  if (data.kind !== 'catalog') throw new Error('not a catalog page')
  return { text, data, book: need(data.books[0], 'a book') }
}

/** The computed families of the spine titles on the page. */
const spineFaces = (page: Page) =>
  page.evaluate(() =>
    [
      ...document.querySelectorAll(
        '.pk-site .ps-pb-cover[data-face="spine"] .ps-pb-spine-title',
      ),
    ].map((el) => getComputedStyle(el).fontFamily),
  )

test('published: the home shelf draws the front title in the Title font; a site without one keeps the design face', async ({
  page,
}) => {
  test.setTimeout(240_000)
  const r2 = await routeFakeR2(page)
  await titledBook(page)
  await dispatch(page, {
    type: 'setCoverStyle',
    patch: { design: 'band', titleFont: 'serif' },
  })
  await page.keyboard.press('Control+s')
  await polkaBookReady(page, { saved: true })
  await connectPolkaHosting(page, r2)
  await polkaPublishToDone(page)
  const files = new Map(
    [...r2.objects].filter(([key]) => !key.startsWith('_photobooks/')),
  )
  const home = need(files.get('index.html'), 'index.html').toString()
  const { text, data, book } = catalogOf(home)
  // the export writes the Title font beside the design
  expect(book).toMatchObject({
    title: TITLE,
    design: 'band',
    titleFont: 'serif',
  })

  // the same home with the one book in each design and font, and without a Title font (a site written before it)
  const cases = LETTERS.flatMap((letter) =>
    [...FONTS, undefined].map((font) => ({
      letter,
      font,
      file: `v-${letter}-${font ?? 'none'}.html`,
    })),
  )
  for (const { letter, font, file } of cases) {
    const entry = { ...book, design: DESIGNS[letter], titleFont: font }
    const json = JSON.stringify({ ...data, books: [entry] })
    files.set(file, Buffer.from(home.replace(text, json)))
  }
  const { server, url } = await serveStatic(
    await writeTree(test.info(), files, 'bucket'),
  )
  const viewer = await page.context().newPage()
  const errors: string[] = []
  viewer.on('pageerror', (e) => errors.push(e.message))
  try {
    for (const { letter, font, file } of cases) {
      const where = `${letter} ${font ?? 'none'}`
      await viewer.goto(`${url}${file}`)
      const front = viewer
        .locator('.pk-site .ps-pb-cover[data-face="front"]')
        .filter({ visible: true })
        .first()
      await expect(front).toHaveAttribute('data-design', letter, {
        timeout: 30_000,
      })
      const read = await readFront(front)
      expectFace(read.face, letter, font)
      expect(read.inside, `${where}: ${String(read.box)}`).toBe(true)
      // the spines keep the design's face
      for (const family of await spineFaces(viewer))
        expect(family, where).toMatch(letter === 'B' ? LORA : INTER)
    }
    expect(errors, 'site: page errors').toEqual([])
  } finally {
    await viewer.close()
    server.close()
  }
})
