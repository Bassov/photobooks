import { PDFDocument } from '@cantoo/pdf-lib'
import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import {
  gatePdfWorker,
  holdPdf,
  readExport,
  readExportBytes,
  releasePdf,
} from './fixtures/printJob'

// Designer Spec rd-prod-w6 §6 P40 (polka-finish-pdf), Musts P1–P10: the Finish sheet's PDF card in the product
// against the kit's `pdf-export` PE06–PE15. A run is held or forced through the runs' seam
// (`__photobooksFinish.dispatch.pdf`, P42a) where a Must names a step; P6, P7, P9, P10 run the real print on the
// test library (OPFS `photobooks-e2e-library`), its files in `exports/`. P11 (a saved interface size) is dropped:
// the new tree has no interface size (D8).

const TITLE = 'Thailand, summer 2026'
const SLUG = 'thailand-summer-2026'
const LIBRARY = 'photobooks-e2e-library'
const HALF = 0.5
const NOTE =
  'You can close this and keep editing. Changes from now on are not in this PDF.'

/** The kit's numbers (rd-finish, PE06–PE10): the open body with one and two lines of words; the running card. */
const BODY_ONE = 106.13
const BODY_TWO = 124.25
const RUN_CARD = 169.02
const RUN_BLOCK = { width: 532, height: 56.02 }

interface PdfWindow {
  __photobooksProject?: {
    getSnapshot: () => unknown
    dispatchBookOpForTests?: (op: unknown) => void
    createBookInLibrary: (title: string) => Promise<{ ok: boolean }>
    openBookFromLibrary: (id: string) => Promise<{ ok: boolean }>
  }
  __photobooksFinish?: {
    dispatch: { pdf: (event: object) => boolean }
  }
  __polkaFinish?: {
    rows: (rows: readonly object[] | null | undefined) => void
    hosting: (summary: object | null | undefined) => void
  }
}

const sheet = (page: Page) => page.getByRole('dialog', { name: 'Finish' })
const pdf = (page: Page) => sheet(page).locator('.pk-out').nth(0)
const opts = (page: Page) => pdf(page).locator('.pk-finish-opts')
const head = (page: Page) =>
  opts(page).getByRole('button', { name: /^Options/ })
const body = (page: Page) => opts(page).locator('.pk-disc-b')
const booklet = (page: Page, name: string) =>
  opts(page)
    .getByRole('radiogroup', { name: 'Booklet' })
    .getByRole('radio', { name })
const bleed = (page: Page) =>
  opts(page).getByRole('switch', { name: 'Bleed and crop marks' })
const note = (page: Page) => opts(page).locator('.pk-finish-optnote')
const value = (page: Page) => opts(page).locator('.pk-finish-opts-v')
const summary = (page: Page) => opts(page).locator('.pk-disc-sum')
const checkRows = (page: Page) =>
  pdf(page).getByRole('list', { name: 'Check' }).locator('li')
const files = (page: Page) =>
  pdf(page).getByRole('list', { name: 'Files' }).locator('li')
const checking = (page: Page) => pdf(page).locator('[data-kind="checking"]')
const runNote = (page: Page) => pdf(page).locator('.pk-run-note')
const bar = (page: Page) =>
  pdf(page).getByRole('progressbar', { name: 'Print-ready PDF' })
const finishButton = (page: Page) =>
  page.locator('.pk-topbar').getByRole('button', { name: 'Finish' })
const cross = (page: Page) => sheet(page).getByRole('button', { name: 'Close' })

async function sessionReady(page: Page) {
  await expect
    .poll(() =>
      page.evaluate(() => {
        const s = (
          window as unknown as PdfWindow
        ).__photobooksProject?.getSnapshot() as
          | {
              restorePending: boolean
              actionBusy: boolean
              bookId: string | null
            }
          | undefined
        return (
          s !== undefined &&
          !s.restorePending &&
          !s.actionBusy &&
          s.bookId !== null
        )
      }),
    )
    .toBe(true)
}

const bookId = (page: Page) =>
  page.evaluate(
    () =>
      (
        (window as unknown as PdfWindow).__photobooksProject?.getSnapshot() as {
          bookId: string | null
        }
      ).bookId,
  )

async function dispatch(page: Page, op: Record<string, unknown>) {
  await page.evaluate((bookOp) => {
    const api = (window as unknown as PdfWindow).__photobooksProject
    if (!api?.dispatchBookOpForTests) throw new Error('no test api')
    api.dispatchBookOpForTests(bookOp)
  }, op)
}

/** The PDF store driven through the runs' seam (a step held as the kit's scenario). */
async function drive(page: Page, events: readonly object[]) {
  await page.evaluate((list) => {
    const api = (window as unknown as PdfWindow).__photobooksFinish
    if (!api) throw new Error('no runs seam')
    for (const event of list) api.dispatch.pdf(event)
  }, events)
}

/** `?ui=polka&testLibrary`: the test library's book in the new editor, titled; the PDF worker gated. */
async function openProduct(page: Page) {
  await page.setViewportSize({ width: 1440, height: 900 })
  await gatePdfWorker(page)
  await page.goto('/?ui=polka&testLibrary')
  await expect(page.locator('main.po-root')).toHaveAttribute(
    'data-surface',
    'editor',
  )
  await sessionReady(page)
  await dispatch(page, { type: 'setTitle', title: TITLE })
  await expect
    .poll(() =>
      page.evaluate(
        () => (window as unknown as PdfWindow).__polkaFinish !== undefined,
      ),
    )
    .toBe(true)
}

/** Finish, the check's rows forced (`undefined`: today's check). */
async function openSheet(page: Page, rows?: readonly object[]) {
  await page.evaluate((forced) => {
    const api = (window as unknown as PdfWindow).__polkaFinish
    if (!api) throw new Error('no finish seam')
    api.rows(forced)
    api.hosting(null)
  }, rows)
  await finishButton(page).click()
  await expect(sheet(page)).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  await checked(page)
}

/** The check has ended: its rows stand over Options and `Save PDF`. While it runs the card shows one `checking`
 *  row; its rows come in at once and move all under them (~105 px), so a press then lands where a button was
 *  (CI run 50126415583, P10: `Save PDF` missed, no run). The check runs when the sheet opens and again for
 *  another booklet. */
async function checked(page: Page) {
  await expect(checking(page)).toHaveCount(0)
}

/** A booklet picked, drawn, and its own check ended. */
async function pickBooklet(page: Page, name: string) {
  await booklet(page, name).click()
  await expect(booklet(page, name)).toHaveAttribute('aria-checked', 'true')
  await checked(page)
}

async function closeSheet(page: Page) {
  await cross(page).click()
  await expect(sheet(page)).toBeHidden()
}

/** A file row's `x.y KB|MB` (1024-based, as the card rounds it) is `bytes`, within the figure's last digit. */
async function expectSizeSaid(row: Locator, bytes: number) {
  const said = /([\d.]+) (KB|MB)$/.exec((await row.textContent()) ?? '')
  expect(said, 'a size').not.toBeNull()
  const [, figure = '', unit = ''] = said ?? []
  const decimals = figure.split('.')[1]?.length ?? 0
  const scale = unit === 'MB' ? 1024 * 1024 : 1024
  expect(
    Math.abs(bytes / scale - Number(figure)),
    `${figure} ${unit} for ${String(bytes)} bytes`,
  ).toBeLessThanOrEqual(0.5 * 10 ** -decimals + 1e-9)
}

/** The names in the library's `exports/`. */
const exportNames = (page: Page) =>
  page.evaluate(async (folder) => {
    const root = await navigator.storage.getDirectory()
    const library = await root.getDirectoryHandle(folder)
    const exports = await library.getDirectoryHandle('exports')
    const names: string[] = []
    for await (const name of (
      exports as unknown as { keys: () => AsyncIterable<string> }
    ).keys())
      names.push(name)
    return names
  }, LIBRARY)

async function heightOf(loc: Locator): Promise<number> {
  const b = await loc.boundingBox()
  if (b === null) throw new Error(`no box: ${loc.toString()}`)
  return b.height
}

const near = (got: number, want: number, what: string) => {
  expect(
    Math.abs(got - want),
    `${what} = ${String(got)}, want ${String(want)}`,
  ).toBeLessThanOrEqual(HALF)
}

/** A box's height once its size change has run (read mid-animation it is short). */
async function settlesNear(loc: Locator, want: number, what: string) {
  await expect(async () => {
    near(await heightOf(loc), want, what)
  }).toPass()
}

/** The book's pages, as the open Options' line says them. */
async function pagesSaid(page: Page): Promise<number> {
  const text = (await note(page).textContent()) ?? ''
  const m = /(\d+) pages/.exec(text)
  if (m === null) throw new Error(`no pages in “${text}”`)
  return Number(m[1])
}

/** The next PDF write fails as `name` (a refused folder, a full disk, anything else). */
const failNextWrite = (page: Page, name: string) =>
  page.evaluate((errorName) => {
    const proto = FileSystemFileHandle.prototype
    const native = Reflect.get(proto, 'createWritable')
    proto.createWritable = function deny(
      this: FileSystemFileHandle,
      ...args: Parameters<typeof native>
    ) {
      if (!this.name.endsWith('.pdf')) return native.apply(this, args)
      Reflect.set(proto, 'createWritable', native)
      return Promise.reject(new DOMException('refused', errorName))
    }
  }, name)

/** A booklet picked and the switch set, each checked as drawn. */
async function setOptions(page: Page, pick: string, marks: boolean) {
  await pickBooklet(page, pick)
  if ((await bleed(page).isChecked()) !== marks) {
    await opts(page).getByText('Bleed and crop marks').click()
  }
  if (marks) {
    await expect(bleed(page)).toBeChecked()
    await expect(value(page)).toHaveText(/^[\d.]+ mm, from .+$/)
  } else {
    await expect(bleed(page)).not.toBeChecked()
    await expect(value(page)).toHaveText('Trim size, no marks')
  }
}

/** The open body: 106.13 with one line of words, 124.25 with two (the note 18.13 or 36.25). */
async function expectBody(page: Page, what: string) {
  const lines = Math.round((await heightOf(note(page))) / 18.125)
  expect([1, 2], `${what}: ${String(lines)} lines`).toContain(lines)
  near(
    await heightOf(body(page)),
    lines === 1 ? BODY_ONE : BODY_TWO,
    `${what} body`,
  )
}

/** The done rows' file names. */
const fileNames = (page: Page) => files(page).locator('code').allTextContents()

const OLD_ROW = (id: string, pages: number[] = []) => ({
  id,
  count: 1,
  text: 'x',
  pages,
})

test.describe('polka Finish: the PDF card (rd-prod-w6 §6 P40)', () => {
  test('P1 Options open, each of the four settings: the summary, the words, the body as PE06–PE09', async ({
    page,
  }) => {
    await openProduct(page)
    await openSheet(page)
    await head(page).click()
    await expect(head(page)).toHaveAttribute('aria-expanded', 'true')
    const pages = await pagesSaid(page)
    const cases = [
      {
        pick: 'None',
        marks: true,
        sum: 'Pages and cover, crop marks, no booklet',
        words: new RegExp(
          `^${String(pages)} pages in one file\\. The cover in another, [\\d.]+ × [\\d.]+ cm with its spine\\.$`,
        ),
      },
      {
        pick: 'None',
        marks: false,
        sum: 'Pages and cover, no marks, no booklet',
        words: new RegExp(
          `^${String(pages)} pages in one file, at the trim size\\. The cover in another, [\\d.]+ × [\\d.]+ cm with its spine\\.$`,
        ),
      },
      {
        pick: '2 pages a side',
        marks: true,
        sum: 'Booklet of 2 pages a side, crop marks, no cover',
        words: new RegExp(
          `^For a printer that prints both sides: ${String(pages)} pages on ${String(Math.ceil(pages / 4))} sheets, to fold and staple\\. No cover file\\.$`,
        ),
      },
      {
        pick: '4 pages a side',
        marks: false,
        sum: 'Booklet of 4 pages a side, no marks, no cover',
        words: new RegExp(
          `^For a printer that prints both sides: ${String(pages)} pages on ${String(Math.ceil(pages / 8))} sheets, to cut, fold and staple\\. No cover file\\.$`,
        ),
      },
    ] as const
    for (const c of cases) {
      await setOptions(page, c.pick, c.marks)
      await expect(note(page)).toHaveText(c.words)
      await expectBody(page, c.pick)
      await head(page).click()
      await expect(body(page)).toBeHidden()
      await expect(summary(page)).toHaveText(c.sum)
      await head(page).click()
      await expect(body(page)).toBeVisible()
    }
    // no radio input and no tick box (D10.1)
    await expect(pdf(page).locator('input[type=radio]')).toHaveCount(0)
    await expect(pdf(page).getByRole('checkbox')).toHaveCount(0)
  })

  test('P2 a booklet picked: the cover’s rows leave at once', async ({
    page,
  }) => {
    await openProduct(page)
    await openSheet(page, [
      OLD_ROW('dpi-below-warn', [3]),
      OLD_ROW('cover-front-empty'),
    ])
    const cover = checkRows(page).filter({ hasText: 'front cover' })
    await expect(cover).toHaveCount(1)
    const all = await checkRows(page).count()
    await head(page).click()
    await booklet(page, '2 pages a side').click()
    await expect(cover).toHaveCount(0)
    await expect(checkRows(page)).toHaveCount(all - 1)
    await checked(page)
    await booklet(page, 'None').click()
    await expect(cover).toHaveCount(1)
    await expect(checkRows(page)).toHaveCount(all)
  })

  test('P3 the setting and the open row are kept: sheet closed, reload, another book has its own', async ({
    page,
  }) => {
    await openProduct(page)
    const first = await bookId(page)
    await openSheet(page)
    await head(page).click()
    await pickBooklet(page, '4 pages a side')
    await opts(page).getByText('Bleed and crop marks').click()
    await expect(bleed(page)).not.toBeChecked()

    const asLeft = async () => {
      await expect(head(page)).toHaveAttribute('aria-expanded', 'true')
      await expect(booklet(page, '4 pages a side')).toHaveAttribute(
        'aria-checked',
        'true',
      )
      await expect(bleed(page)).not.toBeChecked()
    }
    await closeSheet(page)
    await openSheet(page)
    await asLeft()

    await page.reload()
    await expect(page.locator('main.po-root')).toHaveAttribute(
      'data-surface',
      'editor',
    )
    await sessionReady(page)
    expect(await bookId(page)).toBe(first)
    await openSheet(page)
    await asLeft()
    await closeSheet(page)

    // another book: its own options (the default), the first keeps its own
    const made = await page.evaluate(async () => {
      const api = (window as unknown as PdfWindow).__photobooksProject
      return (await api?.createBookInLibrary('Ruby'))?.ok === true
    })
    expect(made).toBe(true)
    await expect.poll(() => bookId(page)).not.toBe(first)
    await sessionReady(page)
    await openSheet(page)
    await expect(head(page)).toHaveAttribute('aria-expanded', 'false')
    await expect(summary(page)).toHaveText(
      'Pages and cover, crop marks, no booklet',
    )
    await closeSheet(page)
    await page.evaluate(async (id) => {
      await (
        window as unknown as PdfWindow
      ).__photobooksProject?.openBookFromLibrary(id ?? '')
    }, first)
    await expect.poll(() => bookId(page)).toBe(first)
    await sessionReady(page)
    await openSheet(page)
    await asLeft()
  })

  test('P4 a run held at page 14 of 26: the run block as PE10, the button busy, the value text', async ({
    page,
  }) => {
    await openProduct(page)
    await openSheet(page)
    await drive(page, [
      { type: 'start', sheets: 26 },
      { type: 'progress', painted: 13 },
    ])
    await expect(bar(page)).toHaveAttribute(
      'aria-valuetext',
      'Page 14 of 26, 46 %',
    )
    const runHead = pdf(page).locator('.pk-run .pk-prog-h')
    await expect(runHead.locator('span').first()).toHaveText('Page 14 of 26')
    await expect(runHead.locator('.pk-prog-count')).toHaveText('46 %')
    await expect(runNote(page)).toHaveText(NOTE)
    const busy = pdf(page).getByRole('button', { name: /Saving PDF…/ })
    await expect(busy).toBeVisible()
    await expect(busy).toHaveAttribute('data-pending', 'true')
    await expect(busy).toBeFocused()
    await expect(pdf(page).getByRole('status')).toHaveText('Saving the PDF')
    // PE10's block: 532 × 56.02 inside a card of 169.02
    const block = await pdf(page).locator('.pk-run').boundingBox()
    near(block?.width ?? 0, RUN_BLOCK.width, 'run block width')
    near(block?.height ?? 0, RUN_BLOCK.height, 'run block height')
    await settlesNear(pdf(page), RUN_CARD, 'card height')
    // the cover, then the saving
    await drive(page, [{ type: 'progress', painted: 26 }])
    await expect(runHead.locator('span').first()).toHaveText('Cover')
    await drive(page, [{ type: 'saving' }])
    await expect(runHead.locator('span').first()).toHaveText('Saving the files')
    await expect(bar(page)).toHaveAttribute(
      'aria-valuetext',
      'Saving the files, 97 %',
    )
  })

  test('P5 a booklet held at imposing: Sheet 3 of 7 as PE11', async ({
    page,
  }) => {
    await openProduct(page)
    await openSheet(page)
    await drive(page, [
      { type: 'start', sheets: 26, layout: '2up' },
      { type: 'imposing', imposed: 2, sheets: 7 },
    ])
    await expect(bar(page)).toHaveAttribute(
      'aria-valuetext',
      'Sheet 3 of 7, 84 %',
    )
    await settlesNear(pdf(page), RUN_CARD, 'card height')
    await drive(page, [{ type: 'saving' }])
    await expect(bar(page)).toHaveAttribute(
      'aria-valuetext',
      'Saving the file, 97 %',
    )
  })

  test('P6 a real run: two files in exports/ with the product’s names, PE12, Open pages opens a tab', async ({
    page,
  }) => {
    await openProduct(page)
    await openSheet(page)
    await head(page).click()
    const pages = await pagesSaid(page)
    await pdf(page).getByRole('button', { name: 'Save PDF' }).click()
    await expect(files(page)).toHaveCount(2, { timeout: 60_000 })
    const [pagesFile, coverFile] = await fileNames(page)
    expect(pagesFile).toMatch(new RegExp(`^${SLUG}-.+\\.pdf$`))
    expect(coverFile).toBe(pagesFile?.replace(/\.pdf$/, '-cover.pdf'))
    await expect(files(page).nth(0)).toContainText(
      new RegExp(`${String(pages)} pages, [\\d.]+ (KB|MB)$`),
    )
    await expect(files(page).nth(1)).toContainText(/cover, [\d.]+ (KB|MB)$/)
    await expect(runNote(page)).toHaveText(/^Saved in .+\/exports\.$/)
    await expect(pdf(page).getByRole('status')).toHaveText('The PDF is ready')
    for (const [i, name] of [pagesFile, coverFile].entries()) {
      const written = await readExport(page, LIBRARY, name ?? '')
      expect(written?.head, name).toBe('%PDF-')
      // the row's size is the written file's
      await expectSizeSaid(files(page).nth(i), written?.bytes ?? 0)
    }
    const openPages = pdf(page).getByRole('button', { name: 'Open pages' })
    await expect(openPages).toBeFocused()
    await expect(
      pdf(page).getByRole('button', { name: 'Open cover' }),
    ).toBeVisible()
    await expect(
      pdf(page).getByRole('button', { name: 'Save PDF' }),
    ).toHaveCount(0)
    // each button opens its own file in a tab: the tab's address is a blob of that file
    await page.evaluate(() => {
      const w = window as unknown as { __opened: string[] }
      w.__opened = []
      window.open = (url) => {
        w.__opened.push(String(url))
        return null
      }
    })
    const openedSizes = () =>
      page.evaluate(() =>
        Promise.all(
          (window as unknown as { __opened: string[] }).__opened.map(
            async (url) => (await (await fetch(url)).blob()).size,
          ),
        ),
      )
    await openPages.click()
    await pdf(page).getByRole('button', { name: 'Open cover' }).click()
    await expect
      .poll(openedSizes)
      .toEqual([
        (await readExport(page, LIBRARY, pagesFile ?? ''))?.bytes,
        (await readExport(page, LIBRARY, coverFile ?? ''))?.bytes,
      ])
  })

  // each paper sheet is two PDF pages and no cover file is written (both booklets)
  for (const [title, booklet, tag, edge] of [
    [
      'P7 a booklet: one file, PE13’s fold words, Open PDF',
      '2 pages a side',
      '2up',
      'short',
    ],
    [
      'P7 a booklet of 4 pages a side: one file, flip on the long edge, Open PDF',
      '4 pages a side',
      '4up',
      'long',
    ],
  ] as const)
    test(title, async ({ page }) => {
      await openProduct(page)
      await openSheet(page)
      await head(page).click()
      await pickBooklet(page, booklet)
      await pdf(page).getByRole('button', { name: 'Save PDF' }).click()
      await expect(files(page)).toHaveCount(1, { timeout: 60_000 })
      const [file = ''] = await fileNames(page)
      expect(file).toMatch(new RegExp(`^${SLUG}-.+-${tag}\\.pdf$`))
      await expect(files(page).nth(0)).toContainText(
        /\d+ pages on \d+ sheets?, [\d.]+ (KB|MB)$/,
      )
      await expect(runNote(page)).toHaveText(
        new RegExp(
          `^Saved in .+/exports\\. Print on both sides and flip on the ${edge} edge\\.`,
        ),
      )
      expect((await readExport(page, LIBRARY, file))?.head).toBe('%PDF-')
      // each paper sheet is two PDF pages (front and back); the booklet writes no cover file
      const sheets = Number(
        / on (\d+) sheets?,/.exec(
          (await files(page).nth(0).textContent()) ?? '',
        )?.[1],
      )
      expect(sheets).toBeGreaterThan(0)
      const doc = await PDFDocument.load(
        await readExportBytes(page, LIBRARY, file),
      )
      expect(doc.getPageCount()).toBe(2 * sheets)
      expect(await exportNames(page)).toEqual([file])
      await expect(
        pdf(page).getByRole('button', { name: 'Open PDF' }),
      ).toBeVisible()
      await expect(
        pdf(page).getByRole('button', { name: 'Open cover' }),
      ).toHaveCount(0)
    })

  test('P8 photos not read: the triangle row with its pages and the cover, as PE14', async ({
    page,
  }) => {
    await openProduct(page)
    await openSheet(page)
    await page.evaluate(() => {
      const api = (window as unknown as PdfWindow).__photobooksFinish
      if (!api) throw new Error('no runs seam')
      const handle = (name: string) => ({
        kind: 'file',
        name,
        getFile: () => Promise.resolve(new Blob(['%PDF-'])),
        createWritable: () => Promise.reject(new Error('read only')),
      })
      api.dispatch.pdf({ type: 'start', sheets: 20 })
      api.dispatch.pdf({
        type: 'done',
        file: 'thailand-summer-2026-A5.pdf',
        layout: 'single',
        sheets: 20,
        bytes: 52_323_942,
        skipped: { count: 2, pages: [3, 12], cover: true },
        handle: handle('thailand-summer-2026-A5.pdf'),
        cover: {
          file: 'thailand-summer-2026-A5-cover.pdf',
          bytes: 3_040_870,
          handle: handle('thailand-summer-2026-A5-cover.pdf'),
        },
        library: 'Family',
      })
    })
    await expect(files(page)).toHaveCount(3)
    await expect(files(page).nth(0)).toContainText('49.9 MB')
    await expect(files(page).nth(1)).toContainText('cover, 2.9 MB')
    const look = files(page).nth(2)
    await expect(look).toHaveAttribute('data-kind', 'look')
    await expect(look).toContainText(
      '2 photos could not be read and print as empty frames',
    )
    await expect(look.locator('.pk-finish-check-pages')).toHaveText(
      'pages 3, 12, cover',
    )
    await expect(runNote(page)).toHaveText('Saved in Family/exports.')
  })

  test('P9 each failure: PE15’s form and its sentence; Try again runs the same snapshot', async ({
    page,
  }) => {
    await openProduct(page)
    const cases = [
      [
        'NotAllowedError',
        `Polka cannot write to “${LIBRARY}”. Allow access to the folder and try again.`,
      ],
      ['QuotaExceededError', 'The disk is full.'],
      ['UnknownError', 'Something went wrong while the PDF was made.'],
    ] as const
    for (const [name, why] of cases) {
      await dispatch(page, { type: 'setTitle', title: TITLE })
      await openSheet(page)
      await failNextWrite(page, name)
      await pdf(page).getByRole('button', { name: 'Save PDF' }).click()
      await expect(pdf(page).locator('.pk-fail')).toBeVisible({
        timeout: 60_000,
      })
      await expect(pdf(page)).toContainText('The PDF was not saved')
      await expect(pdf(page).locator('.pk-fail')).toContainText(why)
      const again = pdf(page).getByRole('button', { name: 'Try again' })
      await expect(again).toBeFocused()
      // the book changes after the press: Try again prints the book as it was
      await dispatch(page, { type: 'setTitle', title: 'Renamed' })
      await again.click()
      await expect(files(page)).toHaveCount(2, { timeout: 60_000 })
      const [file = ''] = await fileNames(page)
      expect(file, name).toMatch(new RegExp(`^${SLUG}-`))
      // the retried file is written whole: a PDF
      expect((await readExport(page, LIBRARY, file))?.head, name).toBe('%PDF-')
      await closeSheet(page)
    }
  })

  test('P10 an edit during the run does not change the file’s page count', async ({
    page,
  }) => {
    await openProduct(page)
    await openSheet(page)
    await head(page).click()
    const pages = await pagesSaid(page)
    await holdPdf(page)
    await pdf(page).getByRole('button', { name: 'Save PDF' }).click()
    await expect(bar(page)).toBeVisible()
    const painted = await page.evaluate(
      () =>
        (
          (
            window as unknown as {
              __photobooksFinish?: { snapshot: () => { pdf: object } }
            }
          ).__photobooksFinish?.snapshot().pdf as { sheets?: number }
        ).sheets ?? 0,
    )
    expect(painted).toBeGreaterThan(0)
    await dispatch(page, { type: 'setPageCount', pages: pages + 8 })
    await releasePdf(page)
    await expect(files(page)).toHaveCount(2, { timeout: 60_000 })
    await expect(files(page).nth(0)).toContainText(`${String(pages)} pages`)
    const [file] = await fileNames(page)
    const doc = await PDFDocument.load(
      await readExportBytes(page, LIBRARY, file ?? ''),
    )
    expect(doc.getPageCount()).toBe(painted)
    // the edit itself is in the book: the next visit counts it
    await closeSheet(page)
    await openSheet(page)
    await expect(note(page)).not.toHaveText(
      new RegExp(`^${String(pages)} pages `),
    )
  })
})
