import type { Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import { assertDocumentFitsViewport } from './fixtures/assertDocumentFitsViewport'
import { fillMadeBook } from './fixtures/madeBook'
import { pixelsAt } from './fixtures/paintProbe'
import { standInPng } from './fixtures/samplePhotos'
import { PERF_BUDGETS } from './perf/budgets'
import {
  browserAssertNoLoaf,
  browserClearLoafEntries,
  waitFrames,
} from './perf/perfFixture'

// The product's review of missing files on the kit's MissingReview (Designer Spec rd-prod-w2 §8 P18, Musts X1–X5).
// Books are made from OPFS photo folders behind the folder dialog's double (as `polka-tray.spec.ts`); a file goes
// missing when it is moved out of the folder and the book is opened again; `move` keeps its size and date, so the
// relink's match by name, size and date finds it in another folder.

declare global {
  interface Window {
    __pickerCalls?: number
    __pickerAnswers?: string[]
  }
}

const SAMPLE_HOST = 'https://polka-demo-photos.photobooks-bassov.workers.dev/'

test.use({ viewport: { width: 1440, height: 900 } })

type FileSpec = readonly [name: string, bytes: number[]]

const GROUNDS = [
  '#c0392b',
  '#2e86c1',
  '#28b463',
  '#d4ac0d',
  '#8e44ad',
  '#16a085',
  '#d35400',
  '#2c3e50',
  '#7f8c8d',
  '#e84393',
  '#00b894',
  '#6c5ce7',
]
const photos = (n: number): FileSpec[] =>
  GROUNDS.slice(0, n).map(
    (ground, i) =>
      [
        `p${String(i + 1).padStart(2, '0')}.png`,
        [...standInPng(1200, 800, ground)],
      ] as const,
  )

/** The folder dialog's double: each call answers the next OPFS folder of `window.__pickerAnswers`. */
async function stubPicker(page: Page, answers: string[]) {
  await page.addInitScript((given) => {
    window.__pickerCalls = 0
    window.__pickerAnswers = given
    Object.defineProperty(window, 'showDirectoryPicker', {
      configurable: true,
      value: async () => {
        const answer = window.__pickerAnswers?.[window.__pickerCalls ?? 0]
        window.__pickerCalls = (window.__pickerCalls ?? 0) + 1
        if (answer === undefined || answer === 'abort') {
          throw new DOMException('closed', 'AbortError')
        }
        const root = await navigator.storage.getDirectory()
        return root.getDirectoryHandle(answer, { create: true })
      },
    })
  }, answers)
}

/** The next folder dialogs answer `answers` (a reload starts the double again). */
const answerNext = (page: Page, answers: string[]) =>
  page.evaluate((given) => {
    window.__pickerCalls = 0
    window.__pickerAnswers = given
  }, answers)

async function folder(page: Page, name: string, files: readonly FileSpec[]) {
  await page.evaluate(
    async ({ name, files }) => {
      const root = await navigator.storage.getDirectory()
      const dir = await root.getDirectoryHandle(name, { create: true })
      for (const [file, bytes] of files) {
        const handle = await dir.getFileHandle(file, { create: true })
        const writable = await handle.createWritable()
        await writable.write(new Uint8Array(bytes))
        await writable.close()
      }
    },
    { name, files },
  )
}

/** The files `names` move from OPFS folder `from` to `to` (size and date kept). */
async function move(
  page: Page,
  names: readonly string[],
  from: string,
  to: string,
) {
  await page.evaluate(
    async ({ names, from, to }) => {
      const root = await navigator.storage.getDirectory()
      const source = await root.getDirectoryHandle(from, { create: true })
      const target = await root.getDirectoryHandle(to, { create: true })
      for (const name of names) {
        const handle = (await source.getFileHandle(
          name,
        )) as FileSystemFileHandle & {
          move: (dir: FileSystemDirectoryHandle) => Promise<void>
        }
        await handle.move(target)
      }
    },
    { names, from, to },
  )
}

interface Api {
  getBookStoreSnapshot: () => {
    book: {
      gallery: string[]
      assets: Record<string, { relativePath?: string }>
      spreads: { id: string; frames: { id: string; assetId?: string }[] }[]
    }
    importRunning: boolean
  }
  dispatchBookOpForTests: (op: Record<string, unknown>) => void
}

const api = (page: Page) =>
  page.evaluate(() => {
    const a = window.__photobooksProject as unknown as Api | undefined
    if (!a) throw new Error('no test api')
    const { book, importRunning } = a.getBookStoreSnapshot()
    const names: Record<string, string> = {}
    for (const [id, asset] of Object.entries(book.assets)) {
      names[id] = asset.relativePath?.split('/').pop() ?? id
    }
    return { spreads: book.spreads, names, importRunning }
  })

async function dispatch(page: Page, op: Record<string, unknown>) {
  await page.evaluate((bookOp) => {
    const a = window.__photobooksProject as unknown as Api | undefined
    if (!a) throw new Error('no test api')
    a.dispatchBookOpForTests(bookOp)
  }, op)
}

const tray = (page: Page) => page.locator('.pk-frame-tray > .pk-tray')
const link = (page: Page) =>
  tray(page).getByRole('button', { name: /missing$/ })
const review = (page: Page) =>
  page.getByRole('dialog', { name: 'Missing files' })
const reviewRows = (page: Page) =>
  review(page).getByRole('list', { name: 'Files' }).getByRole('listitem')
const triangles = (page: Page) => page.locator('.pk-slot[data-kind="missing"]')

async function settled(page: Page) {
  await expect(page.locator('main.po-root')).toHaveAttribute(
    'data-surface',
    'editor',
    { timeout: 30_000 },
  )
  await expect(tray(page)).toBeVisible({ timeout: 30_000 })
  await expect
    .poll(async () => (await api(page)).importRunning, { timeout: 30_000 })
    .toBe(false)
  await page.evaluate(() => document.fonts.ready)
}

/** `/`, the library `Polka`, a book from the OPFS folder `Trip` holding `files`. */
async function makeBook(page: Page, files: readonly FileSpec[], query = '') {
  await stubPicker(page, ['Polka', 'Trip'])
  await page.route(`${SAMPLE_HOST}**`, (route) => route.abort())
  await page.goto(`/${query.replace(/^&/, '?')}`)
  await page.getByRole('button', { name: 'Choose the library folder…' }).click()
  await expect(
    page.getByRole('heading', { name: 'Books are kept in Polka' }),
  ).toBeVisible()
  await folder(page, 'Trip', files)
  await page.getByRole('button', { name: 'Choose a photo folder…' }).click()
  await settled(page)
  await fillMadeBook(page, files.length)
}

/** The placed frames, in the book's order. */
async function placed(page: Page) {
  const { spreads, names } = await api(page)
  return spreads.flatMap((s, index) =>
    s.frames
      .filter((f) => f.assetId !== undefined)
      .map((f) => ({
        index,
        spreadId: s.id,
        frameId: f.id,
        assetId: f.assetId ?? '',
        name: names[f.assetId ?? ''] ?? '',
      })),
  )
}

/** Two photos of one spread: their files, and the spread's index. */
async function twoOnOneSpread(page: Page) {
  const frames = await placed(page)
  const pair = frames.filter(
    (f, _, all) => all.filter((g) => g.spreadId === f.spreadId).length >= 2,
  )
  const [a, b] = pair.filter((f) => f.spreadId === pair[0]?.spreadId)
  if (a === undefined || b === undefined) throw new Error('no spread of two')
  return { a, b }
}

/** `value`, or a failed run naming `what`. */
function need<T>(value: T | null | undefined, what: string): T {
  if (value === null || value === undefined) throw new Error(`no ${what}`)
  return value
}

/** A row's pages for spread `index` (its first words: `page 1`, `pages 2–`). */
const pagesOf = (index: number) =>
  index === 0 ? 'page 1' : `pages ${String(index * 2)}–`

/** The book saved, then opened again: the files moved away are missing. */
async function reopen(page: Page) {
  await page.keyboard.press('Control+s')
  await page.reload()
  await settled(page)
}

/** Paint: the tray's tile of photo `name` is not a missing one and shows its colour (`p03.png` → `GROUNDS[2]`)
 *  at its middle. */
async function paintsPhoto(page: Page, name: string): Promise<boolean> {
  const ground = GROUNDS[Number(/\d+/.exec(name)?.[0] ?? '0') - 1]
  if (ground === undefined) throw new Error(`no ground for ${name}`)
  const want = [1, 3, 5].map((i) => parseInt(ground.slice(i, i + 2), 16))
  const tile = tray(page).getByRole('row', { name, exact: true })
  if ((await tile.getAttribute('data-status')) === 'missing') return false
  const box = await tile.boundingBox()
  if (box === null) return false
  const [rgba] = await pixelsAt(tile, [{ x: box.width / 2, y: box.height / 2 }])
  // a placed tile is drawn faded over white: each channel is the ground's by one same share
  const share = want.map((v, c) => (255 - (rgba?.[c] ?? 255)) / (255 - v))
  return (
    Math.min(...share) > 0.2 && Math.max(...share) - Math.min(...share) < 0.15
  )
}

/** What stands at the centre of `selector`'s first box is inside it. */
const onTop = (page: Page, selector: string) =>
  page
    .locator(selector)
    .first()
    .evaluate((el) => {
      const r = el.getBoundingClientRect()
      const hit = document.elementFromPoint(
        r.x + r.width / 2,
        r.y + r.height / 2,
      )
      return hit !== null && el.contains(hit)
    })

test('X1 two files gone: cells say 2 missing, frames show ▲, the tray link opens the review as the kit’s 02', async ({
  page,
}) => {
  await makeBook(page, photos(6))
  const { a, b } = await twoOnOneSpread(page)
  await move(page, [a.name, b.name], 'Trip', 'Away')
  await reopen(page)

  await expect(link(page)).toHaveText('2 missing')
  await expect(
    page
      .getByRole('region', { name: 'Whole book' })
      .getByRole('listitem', { name: /2 missing/ }),
  ).toHaveCount(1)
  await expect(triangles(page)).toHaveCount(2)
  // paint: each ▲ frame is on top at its middle (nothing over it), its triangle drawn
  expect(await onTop(page, '.pk-slot[data-kind="missing"]')).toBe(true)
  await expect(triangles(page).first().locator('svg')).toBeVisible()

  await link(page).click()
  await expect(review(page)).toBeVisible()
  await expect(review(page).locator('b')).toHaveText('2 photos are not in Trip')
  await expect(review(page).locator('p')).toHaveText(
    'The files were moved, renamed or deleted. Their frames print empty until the photos are back.',
  )
  await expect(reviewRows(page)).toHaveCount(2)
  await expect(reviewRows(page).first()).toContainText(a.name)
  await expect(reviewRows(page).first()).toContainText(pagesOf(a.index))
  await expect(
    review(page).getByRole('button', { name: 'Look in another folder…' }),
  ).toBeFocused()
  await expect(
    review(page).getByRole('link', { name: 'Check the folder again' }),
  ).toBeVisible()
  // paint: the review stands on top of the table
  expect(await onTop(page, '.pk-missrev')).toBe(true)
})

test('X2 Check the folder again after the files return clears all', async ({
  page,
}) => {
  await makeBook(page, photos(6))
  const { a, b } = await twoOnOneSpread(page)
  await move(page, [a.name, b.name], 'Trip', 'Away')
  await reopen(page)
  await expect(link(page)).toHaveText('2 missing')
  await link(page).click()

  // nothing back yet: the toast says so, the rows stay
  await review(page)
    .getByRole('link', { name: 'Check the folder again' })
    .click()
  await expect(page.getByText('The files are still not in Trip')).toBeVisible()
  await expect(reviewRows(page)).toHaveCount(2)

  await move(page, [a.name, b.name], 'Away', 'Trip')
  await review(page)
    .getByRole('link', { name: 'Check the folder again' })
    .click()
  await expect(link(page)).toHaveCount(0)
  await expect(review(page)).toHaveCount(0)
  await expect(triangles(page)).toHaveCount(0)
  await expect(
    page
      .getByRole('region', { name: 'Whole book' })
      .getByRole('listitem', { name: /missing/ }),
  ).toHaveCount(0)
})

test('X3 another folder holding one of the two: Relink leaves one row', async ({
  page,
}) => {
  await makeBook(page, photos(6))
  const { a, b } = await twoOnOneSpread(page)
  await move(page, [a.name], 'Trip', 'Away')
  await move(page, [b.name], 'Trip', 'Gone')
  await reopen(page)
  await answerNext(page, ['Away'])
  await link(page).click()
  await review(page)
    .getByRole('button', { name: 'Look in another folder…' })
    .click()
  await expect(review(page).locator('b')).toHaveText('1 of 2 photos found')
  await expect(reviewRows(page).filter({ hasText: a.name })).toContainText(
    'Found in Away',
  )
  await review(page).getByRole('button', { name: 'Relink 1 photo' }).click()
  await expect(page.getByText('1 photo relinked')).toBeVisible()
  await expect(reviewRows(page)).toHaveCount(1)
  await expect(reviewRows(page).first()).toContainText(b.name)
  await expect(link(page)).toHaveText('1 missing')
  await expect(triangles(page)).toHaveCount(1)

  // the folder relinked from is the book's too: after a reload the photo is there, the other one still missing
  await reopen(page)
  await expect(link(page)).toHaveText('1 missing')
  await expect(triangles(page)).toHaveCount(1)
  await expect.poll(() => paintsPhoto(page, a.name)).toBe(true)
  await link(page).click()
  await expect(reviewRows(page)).toHaveCount(1)
  await expect(reviewRows(page).first()).toContainText(b.name)
})

const ASK = 'pk-test-ask'
const REFUSE = 'pk-test-refuse'
const ASKED = 'pk-test-asked'

/** Chrome's double for the folders of `sessionStorage[ASK]` (asks again, then allows) and of
 *  `sessionStorage[REFUSE]` (asks again, then refuses); every ask's folder lands in `ASKED`. */
async function stubPermissions(page: Page) {
  await page.addInitScript(
    ({ askKey, refuseKey, askedKey }) => {
      type Ask = (d?: unknown) => Promise<PermissionState>
      const proto = FileSystemHandle.prototype as unknown as {
        queryPermission?: Ask
        requestPermission?: Ask
      }
      const query = proto.queryPermission
      const request = proto.requestPermission
      const list = (key: string) =>
        JSON.parse(sessionStorage.getItem(key) ?? '[]') as string[]
      const named = (handle: FileSystemHandle, key: string) =>
        handle.kind === 'directory' && list(key).includes(handle.name)
      proto.queryPermission = function (this: FileSystemHandle, d) {
        if (named(this, askKey) || named(this, refuseKey)) {
          return Promise.resolve('prompt')
        }
        return query ? query.call(this, d) : Promise.resolve('granted')
      }
      proto.requestPermission = function (this: FileSystemHandle, d) {
        if (this.kind === 'directory') {
          sessionStorage.setItem(
            askedKey,
            JSON.stringify([...list(askedKey), this.name]),
          )
        }
        if (named(this, refuseKey)) return Promise.resolve('denied')
        if (named(this, askKey)) {
          sessionStorage.setItem(
            askKey,
            JSON.stringify(list(askKey).filter((n) => n !== this.name)),
          )
          return Promise.resolve('granted')
        }
        return request ? request.call(this, d) : Promise.resolve('granted')
      }
    },
    { askKey: ASK, refuseKey: REFUSE, askedKey: ASKED },
  )
}

/** `sessionStorage[key]` holds the folder names `names`. */
async function keep(page: Page, key: string, names: string[]) {
  await page.evaluate(
    ({ key, names }) => {
      sessionStorage.setItem(key, JSON.stringify(names))
    },
    { key, names },
  )
}

test('X8 the folder relinked from refused: its photo is missing, the tray and the other photos stay', async ({
  page,
}) => {
  await makeBook(page, photos(6))
  const { a } = await twoOnOneSpread(page)
  await move(page, [a.name], 'Trip', 'Away')
  await reopen(page)
  await answerNext(page, ['Away'])
  await link(page).click()
  await review(page)
    .getByRole('button', { name: 'Look in another folder…' })
    .click()
  await review(page).getByRole('button', { name: 'Relink 1 photo' }).click()
  await expect(page.getByText('1 photo relinked')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(link(page)).toHaveCount(0)
  await stubPermissions(page)
  const others = photos(6)
    .map(([name]) => name)
    .filter((name) => name !== a.name)

  // only Away asks again: no Allow access, its photo reads missing, every other tile paints
  await keep(page, REFUSE, ['Away'])
  await reopen(page)
  await expect(
    tray(page).getByRole('button', { name: /^Allow access/ }),
  ).toHaveCount(0)
  await expect(link(page)).toHaveText('1 missing')
  for (const name of others) {
    await expect.poll(() => paintsPhoto(page, name)).toBe(true)
  }

  // Trip asks again too: one Allow access asks Trip, then Away; Away refuses, the tray works
  await keep(page, ASK, ['Trip'])
  await reopen(page)
  await page.getByRole('button', { name: 'Allow access to Trip' }).click()
  await expect(
    tray(page).getByRole('button', { name: /^Allow access/ }),
  ).toHaveCount(0)
  // Away is asked after Trip's answer lands, so the list is polled, not read once
  await expect
    .poll(() =>
      page.evaluate(
        ({ key }) =>
          JSON.parse(sessionStorage.getItem(key) ?? '[]') as string[],
        { key: ASKED },
      ),
    )
    .toEqual(['Trip', 'Away'])
  await expect(link(page)).toHaveText('1 missing')
  for (const name of others) {
    await expect.poll(() => paintsPhoto(page, name)).toBe(true)
  }
})

test('X7 two folders relinked from, one of them gone: a reload says 1 missing, the other photo is there', async ({
  page,
}) => {
  await makeBook(page, photos(6))
  const { a, b } = await twoOnOneSpread(page)
  await move(page, [a.name], 'Trip', 'Away')
  await move(page, [b.name], 'Trip', 'Gone')
  await reopen(page)
  await link(page).click()
  for (const from of ['Away', 'Gone']) {
    await answerNext(page, [from])
    await review(page)
      .getByRole('button', { name: 'Look in another folder…' })
      .click()
    await review(page).getByRole('button', { name: 'Relink 1 photo' }).click()
    await expect(page.getByText('1 photo relinked')).toBeVisible()
  }
  await expect(link(page)).toHaveCount(0)

  // the second folder goes while the book is closed
  await page.keyboard.press('Control+s')
  await page.evaluate(async () => {
    const root = await navigator.storage.getDirectory()
    await root.removeEntry('Gone', { recursive: true })
  })
  await page.reload()
  await settled(page)
  await expect(link(page)).toHaveText('1 missing')
  await expect(triangles(page)).toHaveCount(1)
  await expect.poll(() => paintsPhoto(page, a.name)).toBe(true)
  await link(page).click()
  await expect(reviewRows(page)).toHaveCount(1)
  await expect(reviewRows(page).first()).toContainText(b.name)
})

test('X4 a file on the cover and in a frame has one row saying cover', async ({
  page,
}) => {
  await makeBook(page, photos(6))
  const first = need((await placed(page))[0], 'a placed photo')
  await dispatch(page, { type: 'setCoverPhoto', assetId: first.assetId })
  await move(page, [first.name], 'Trip', 'Away')
  await reopen(page)
  await expect(link(page)).toHaveText('1 missing')
  await link(page).click()
  await expect(reviewRows(page)).toHaveCount(1)
  await expect(reviewRows(page).first()).toContainText(first.name)
  await expect(reviewRows(page).first()).toContainText('cover')

  // its cross: the photo leaves its frames, the cover and the book, as the tray's Remove (no Undo)
  expect(
    (await placed(page)).filter((f) => f.assetId === first.assetId).length,
  ).toBeGreaterThan(0)
  await review(page)
    .getByRole('button', { name: `Remove ${first.name} from the book` })
    .click()
  // it is in a frame: the tray's question first
  await confirmRemove(page)
  await expect(page.locator('.pk-toast')).toHaveText(
    '1 photo removed from the book',
  )
  // nothing is missing any more: the review closes with the tray's link
  await expect(review(page)).toHaveCount(0)
  await expect(link(page)).toHaveCount(0)
  expect(
    (await placed(page)).filter((f) => f.assetId === first.assetId),
  ).toHaveLength(0)
})

/** The tray's question before a photo in a frame leaves the book, answered `Remove photo`. */
async function confirmRemove(page: Page) {
  const ask = page.getByRole('alertdialog')
  await expect(ask).toContainText('Remove this photo from the book?')
  await ask.getByRole('button', { name: 'Remove photo' }).click()
  await expect(ask).toHaveCount(0)
}

/** The tray's `N of M placed`, as numbers. */
async function placedCount(page: Page) {
  const text = await tray(page)
    .locator('.pk-tray-l1 > span.pk-tray-mono')
    .innerText()
  const match = /^(\d+) of (\d+) placed$/.exec(text.trim())
  if (match === null) throw new Error(`no placed count in "${text}"`)
  return { placed: Number(match[1]), of: Number(match[2]) }
}

test('X6 a file deleted from disk: Remove from the book takes it out of the list, the strip and the count', async ({
  page,
}) => {
  await makeBook(page, photos(6))
  const gone = need((await placed(page))[0], 'a placed photo')
  // on disk the file is deleted while the book is closed
  await page.evaluate(async (name) => {
    const root = await navigator.storage.getDirectory()
    const trip = await root.getDirectoryHandle('Trip')
    await trip.removeEntry(name)
  }, gone.name)
  await reopen(page)
  await expect(link(page)).toHaveText('1 missing')
  await expect(page.locator('.pk-tile[data-status="missing"]')).toHaveCount(1)
  const was = await placedCount(page)

  await link(page).click()
  await expect(review(page).locator('b')).toHaveText('1 photo is not in Trip')
  await review(page)
    .getByRole('button', { name: `Remove ${gone.name} from the book` })
    .click()
  // Cancel changes nothing; Remove photo takes it out
  const ask = page.getByRole('alertdialog')
  await expect(ask).toContainText('Remove this photo from the book?')
  await ask.getByRole('button', { name: 'Cancel' }).click()
  await expect(ask).toHaveCount(0)
  await expect(link(page)).toHaveText('1 missing')
  await expect(reviewRows(page)).toHaveCount(1)
  await review(page)
    .getByRole('button', { name: `Remove ${gone.name} from the book` })
    .click()
  await confirmRemove(page)

  // the photo has left the book: no row, no link, no missing tile, one photo fewer in the count
  await expect(review(page)).toHaveCount(0)
  await expect(link(page)).toHaveCount(0)
  await expect(page.locator('.pk-tile[data-status="missing"]')).toHaveCount(0)
  await expect(triangles(page)).toHaveCount(0)
  await expect
    .poll(() => placedCount(page))
    .toStrictEqual({ placed: was.placed - 1, of: was.of - 1 })
  // paint: the strip's first tile, at its middle, is a photo, not a missing one
  const first = await tray(page)
    .locator('.pk-tile')
    .first()
    .evaluate((el) => {
      const r = el.getBoundingClientRect()
      const hit = document.elementFromPoint(
        r.x + r.width / 2,
        r.y + r.height / 2,
      )
      return hit?.closest('.pk-tile')?.getAttribute('data-status') ?? 'none'
    })
  expect(first).not.toBe('missing')

  // it stays out after the book is opened again
  await reopen(page)
  await expect(link(page)).toHaveCount(0)
  expect((await placed(page)).filter((f) => f.name === gone.name)).toHaveLength(
    0,
  )
})

test.describe('X5 missing-assets-relink on the new screen', () => {
  test('nothing missing: no link, no ▲', async ({ page }) => {
    await makeBook(page, photos(4))
    await reopen(page)
    await expect(tray(page).locator('[data-photo]')).toHaveCount(4)
    await expect(link(page)).toHaveCount(0)
    await expect(triangles(page)).toHaveCount(0)
  })

  test('a long review scrolls inside its popover, the page does not scroll', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 520 })
    const all = photos(12)
    await makeBook(page, all)
    await move(
      page,
      all.map(([name]) => name),
      'Trip',
      'Away',
    )
    await reopen(page)
    await expect(link(page)).toHaveText('12 missing')
    await link(page).click()
    await expect(reviewRows(page)).toHaveCount(12)
    const pop = page.locator('.pk-missrev')
    const scroll = await pop.evaluate((el) => ({
      overflow: el.scrollHeight > el.clientHeight,
      bottom: el.getBoundingClientRect().bottom,
    }))
    expect(scroll.overflow).toBe(true)
    expect(scroll.bottom).toBeLessThanOrEqual(520)
    await pop.hover()
    await page.mouse.wheel(0, 400)
    await expect
      .poll(() => pop.evaluate((el) => el.scrollTop))
      .toBeGreaterThan(0)
    expect(
      await page.evaluate(() => [
        window.scrollX,
        window.scrollY,
        document.documentElement.scrollHeight <= window.innerHeight,
      ]),
    ).toStrictEqual([0, 0, true])
  })

  test('another folder by name, size and date, then Relink clears the link', async ({
    page,
  }) => {
    await makeBook(page, photos(6))
    const { a, b } = await twoOnOneSpread(page)
    await move(page, [a.name, b.name], 'Trip', 'Away')
    await reopen(page)
    await answerNext(page, ['Away'])
    await link(page).click()
    await review(page)
      .getByRole('button', { name: 'Look in another folder…' })
      .click()
    await review(page).getByRole('button', { name: 'Relink 2 photos' }).click()
    await expect(page.getByText('2 photos relinked')).toBeVisible()
    await expect(link(page)).toHaveCount(0)
    await expect(triangles(page)).toHaveCount(0)
  })

  test('the tray scrolls while the folder is read, the page does not', async ({
    page,
  }) => {
    const all = photos(12)
    await makeBook(page, all)
    await move(page, [need(all[0], 'a photo')[0]], 'Trip', 'Away')
    await reopen(page)
    await link(page).click()
    await review(page)
      .getByRole('link', { name: 'Check the folder again' })
      .click()
    await page.keyboard.press('Escape')
    const strip = tray(page).locator('.pk-tray-strip')
    await strip.hover()
    await page.mouse.wheel(0, 300)
    expect(
      await page.evaluate(() => [window.scrollX, window.scrollY]),
    ).toStrictEqual([0, 0])
    await expect(link(page)).toHaveText('1 missing')
  })
})

// missing-assets-relink's `filmstrip scrolls during rescan … within frame-budget gates` (e2e-import-polka): the
// folder check's row held (`Checking photos`), the tray strip scrolls with no LoAF and the page does not scroll.
test.describe('frame-budget gates', () => {
  test('polka: the tray strip scrolls while the folder is checked, no LoAF, the page does not scroll', async ({
    page,
  }) => {
    test.setTimeout(120_000)
    const many: FileSpec[] = [...photos(12), ...photos(12)].map(
      ([, bytes], i) => [`q${String(i + 1).padStart(2, '0')}.png`, bytes],
    )
    await makeBook(page, many, '&perf=1')
    await page.waitForFunction(() => window.__photobooksPerf !== undefined)
    const strip = tray(page).locator('.pk-tray-strip')
    await expect(strip.locator('[data-photo]')).not.toHaveCount(0)
    await page.evaluate(() => {
      const api = window.__photobooksProject as unknown as
        { setFolderRescanProgressForTests: (s: unknown) => void } | undefined
      api?.setFolderRescanProgressForTests({
        total: 64,
        completed: 8,
        running: true,
        phase: 'priority',
      })
    })
    await expect(tray(page).locator('.pk-tray-l2')).toContainText(
      'Checking photos',
    )
    await waitFrames(page, 6)
    await page.evaluate(browserClearLoafEntries)
    for (let i = 0; i < 30; i += 1) {
      await strip.evaluate((el) => {
        el.scrollLeft += 160
        el.scrollTop += 40
      })
      await waitFrames(page, 2)
    }
    await page.evaluate(browserAssertNoLoaf, PERF_BUDGETS.loafEntriesMax)
    // the strip is the scrollport (it overflows and moved); the document fits the window (Polka draws no
    // testids, so `assertNamedScrollport`'s check is read off the strip itself)
    const port = await strip.evaluate((el) => ({
      overflows:
        el.scrollWidth > el.clientWidth || el.scrollHeight > el.clientHeight,
      moved: el.scrollLeft + el.scrollTop,
    }))
    expect(port.overflows).toBe(true)
    expect(port.moved).toBeGreaterThan(0)
    await assertDocumentFitsViewport(page)
    expect(
      await page.evaluate(() => [window.scrollX, window.scrollY]),
    ).toStrictEqual([0, 0])
  })
})
