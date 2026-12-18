import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import { pixelsAt } from './fixtures/paintProbe'

// Designer parity rd-prod-w5 p1 (round 97), the kit's `uikit/src/cover/**` as the reference at 1440 × 900:
// M290 the status line while a tray photo is carried on the Cover (`Drop on the front to make it the cover’s photo`)
// and on each Endpaper screen (`Drop on the endpaper to lay the photo across it`), gone after the drop, Esc and a
// release back on the tray; M291 the toasts `Photo removed from the cover` / `… from the endpaper` 12 px above the
// bar (y 690), the bar's top not covered. Kit rects from the Designer's `w5.json`, `w5b.json`, `probe2.txt`.

test.use({ viewport: { width: 1440, height: 900 } })

const OVER_FRONT = 'Drop on the front to make it the cover’s photo'
const OVER_ENDPAPER = 'Drop on the endpaper to lay the photo across it'
/** The kit's status line on each screen (x, y, w, h). */
const KIT_STATUS = {
  cover: [575.5, 68, 289, 28],
  endpaper: [569.5, 68, 301, 28],
} as const
/** The kit's toast after Remove on each screen, and the bar's top under it. */
const KIT_TOAST = {
  cover: [585, 690, 270, 36],
  endpaper: [572.5, 690, 295, 36],
} as const
const BAR_TOP = 738

interface Api {
  getBookStoreSnapshot: () => {
    book: {
      gallery: string[]
      cover: { front: { assetId?: string } }
      endpapers?: { front?: { assetId?: string } }
      spreads: { id: string; frames: { id: string; assetId?: string }[] }[]
    }
  }
  dispatchBookOpForTests: (op: Record<string, unknown>) => void
}

const snapshot = (page: Page) =>
  page.evaluate(() => {
    const a = window.__photobooksProject as unknown as Api | undefined
    if (!a) throw new Error('no test api')
    const b = a.getBookStoreSnapshot().book
    return {
      gallery: b.gallery,
      free: b.gallery.filter(
        (id) => !b.spreads.some((s) => s.frames.some((f) => f.assetId === id)),
      ),
      frames: b.spreads.flatMap((s) =>
        s.frames.map((f) => ({
          spreadId: s.id,
          frameId: f.id,
          assetId: f.assetId,
        })),
      ),
      cover: b.cover.front.assetId,
    }
  })

async function dispatch(page: Page, op: Record<string, unknown>) {
  await page.evaluate((bookOp) => {
    const a = window.__photobooksProject as unknown as Api | undefined
    if (!a) throw new Error('no test api')
    a.dispatchBookOpForTests(bookOp)
  }, op)
}

const status = (page: Page) => page.locator('.pk-status.pk-table-status')
const front = (page: Page) =>
  page.locator('.pk-coverset-face[data-face="front"]')
const sheet = (page: Page) => page.locator('.pk-endsheet-paper')
const tray = (page: Page) => page.locator('.pk-frame-tray > .pk-tray')
const tile = (page: Page, id: string) =>
  tray(page).locator(`[data-photo="${id}"]`)
const photoBar = (page: Page) => page.getByRole('toolbar', { name: 'Photo' })
const endbar = (page: Page) => page.locator('.pk-endbar')

/** `value`, or a failed run naming `what`. */
function need<T>(value: T | null | undefined, what: string): T {
  if (value === null || value === undefined) throw new Error(`no ${what}`)
  return value
}

async function boxOf(locator: Locator) {
  return need(await locator.boundingBox(), 'box')
}

/** The painter fixture's book (280 × 210, *Photo all over*) on its Cover, one photo in no frame for the tray. */
async function openCover(page: Page): Promise<string> {
  await page.goto('/?ui=polka&fixture=painter&spreads=13')
  await expect(page.locator('header.pk-topbar')).toBeVisible()
  await expect
    .poll(async () => (await snapshot(page)).gallery.length)
    .toBeGreaterThan(1)
  await dispatch(page, { type: 'setTrim', widthMm: 280, heightMm: 210 })
  await dispatch(page, { type: 'setCoverStyle', patch: { design: 'photo' } })
  const { gallery, frames } = await snapshot(page)
  await dispatch(page, { type: 'setCoverPhoto', assetId: gallery[0] })
  const last = need(gallery.at(-1), 'gallery photo')
  for (const f of frames.filter((g) => g.assetId === last)) {
    await dispatch(page, { type: 'unplace', ...f })
  }
  await page
    .locator('.pk-fp-grid > .pk-fp-cell[data-kind="cover"] .pk-fp-paper')
    .click()
  await expect(page.locator('.pk-coverset')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  await page.mouse.move(2, 2)
  return last
}

/** Next in the pager until the endpaper bar reads `label`. */
async function walkTo(page: Page, label: 'Front endpaper' | 'Back endpaper') {
  const next = page.getByRole('button', { name: 'Next spread' })
  await expect
    .poll(
      async () => {
        const bars = await endbar(page).allTextContents()
        if (bars.some((t) => t.includes(label))) return true
        await next.click()
        return false
      },
      { timeout: 30_000, intervals: [500] },
    )
    .toBe(true)
  await expect(sheet(page)).toBeVisible()
  await page.mouse.move(2, 2)
}

/** A press on the tray tile `id` carried to the middle of `over` (the button held). */
async function carryOver(page: Page, id: string, over: Locator) {
  const from = await boxOf(tile(page, id))
  const to = await boxOf(over)
  const at = { x: to.x + to.width * 0.4, y: to.y + to.height * 0.6 }
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2)
  await page.mouse.down()
  await page.mouse.move(at.x, from.y - 20, { steps: 4 })
  await page.mouse.move(at.x, at.y, { steps: 6 })
  return from
}

/** The rect is the kit's within 0.5 px. */
async function expectRect(
  locator: Locator,
  [x, y, w, h]: readonly [number, number, number, number],
) {
  const b = await boxOf(locator)
  expect(Math.abs(b.x - x), `x ${String(b.x)}`).toBeLessThanOrEqual(0.5)
  expect(Math.abs(b.y - y), `y ${String(b.y)}`).toBeLessThanOrEqual(0.5)
  expect(Math.abs(b.width - w), `w ${String(b.width)}`).toBeLessThanOrEqual(0.5)
  expect(Math.abs(b.height - h), `h ${String(b.height)}`).toBeLessThanOrEqual(
    0.5,
  )
}

/** The status line stands with `words` at the kit's rect, in its type and colours, painted on top. */
async function expectStatus(
  page: Page,
  words: string,
  rect: readonly [number, number, number, number],
) {
  const line = status(page)
  await expect(line).toHaveText(words)
  await expect(line).toHaveAttribute('role', 'status')
  await expectRect(line, rect)
  expect(
    await line.evaluate((el) => {
      const s = getComputedStyle(el)
      return [s.fontSize, s.fontWeight, s.color, s.backgroundColor]
    }),
  ).toEqual(['12.5px', '500', 'rgb(91, 95, 89)', 'rgb(250, 251, 248)'])
  // painted: the topmost hit at its middle is the line (it takes no pointer, so look through pointer-events)
  const b = await boxOf(line)
  expect(
    await page.evaluate(
      ({ x, y }) => {
        // hit testing skips pointer-events: none; let everything take the pointer for the probe
        const css = document.head.appendChild(document.createElement('style'))
        css.textContent = '* { pointer-events: auto !important }'
        const top = document.elementsFromPoint(x, y)[0]
        css.remove()
        return top?.closest('.pk-status')?.textContent.trim() ?? ''
      },
      { x: b.x + b.width / 2, y: b.y + b.height / 2 },
    ),
  ).toBe(words)
  // the fade in done: its ground at the left pad, ink in the words along the middle
  const row = Array.from({ length: Math.floor(b.width) - 4 }, (_, i) => ({
    x: i + 2,
    y: Math.floor(b.height / 2),
  }))
  await expect
    .poll(async () => {
      const px = await pixelsAt(line, [{ x: 3, y: 3 }, ...row])
      const [ground, ...rest] = px
      const darkest = Math.min(...rest.map((p) => p[0] ?? 255))
      return { ground: ground?.slice(0, 3), inked: darkest < 160 }
    })
    .toEqual({ ground: [250, 251, 248], inked: true })
}

/** The toast with `words` at the kit's rect; the bar's top 38 px under it are the bar's. */
async function expectToast(
  page: Page,
  words: string,
  rect: readonly [number, number, number, number],
  bar: Locator,
) {
  const toast = page.locator('.pk-toast', { hasText: words })
  await expect(toast).toBeVisible()
  await expectRect(toast, rect)
  const b = await boxOf(bar)
  expect(b.y).toBe(BAR_TOP)
  const t = await boxOf(toast)
  expect(t.y + t.height).toBeLessThanOrEqual(b.y - 12)
  // the bar's top band under the toast's middle is the bar's, not the toast's
  const hits = await page.evaluate(
    ({ x, ys }) =>
      ys.map((y) => {
        const hit = document.elementFromPoint(x, y)
        return hit?.closest('.pk-toast') ? 'toast' : 'other'
      }),
    { x: t.x + t.width / 2, ys: [b.y + 2, b.y + 19, b.y + 37] },
  )
  expect(hits).toEqual(['other', 'other', 'other'])
  expect(
    await bar.evaluate(
      (el, at) => {
        const hit = document.elementFromPoint(at.x, at.y)
        return hit !== null && el.contains(hit)
      },
      { x: b.x + 8, y: b.y + 19 },
    ),
  ).toBe(true)
}

test.describe('M290 the carry’s status line on the Cover and the endpapers', () => {
  test('Cover: carried over the front it says so; gone after Esc, a release on the tray, and the drop', async ({
    page,
  }) => {
    const id = await openCover(page)
    await expect(status(page)).toHaveCount(0)
    // Esc puts the carry away
    await carryOver(page, id, front(page))
    await expect(front(page)).toHaveAttribute('data-target', '')
    await expectStatus(page, OVER_FRONT, KIT_STATUS.cover)
    await page.keyboard.press('Escape')
    await expect(status(page)).toHaveCount(0)
    await page.mouse.up()
    // left back over the tray and released there
    const from = await carryOver(page, id, front(page))
    await expect(status(page)).toHaveText(OVER_FRONT)
    await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2, {
      steps: 6,
    })
    await page.mouse.up()
    await expect(status(page)).toHaveCount(0)
    // dropped on the front: the cover's photo, the line gone
    await carryOver(page, id, front(page))
    await expect(status(page)).toHaveText(OVER_FRONT)
    await page.mouse.up()
    await expect.poll(async () => (await snapshot(page)).cover).toBe(id)
    await expect(status(page)).toHaveCount(0)
  })

  for (const side of ['Front endpaper', 'Back endpaper'] as const) {
    test(`${side}: carried over the sheet it says so; gone after Esc and the drop`, async ({
      page,
    }) => {
      const id = await openCover(page)
      await walkTo(page, side)
      await expect(status(page)).toHaveCount(0)
      await carryOver(page, id, sheet(page))
      await expect(sheet(page)).toHaveAttribute('data-target', '')
      await expectStatus(page, OVER_ENDPAPER, KIT_STATUS.endpaper)
      await page.keyboard.press('Escape')
      await expect(status(page)).toHaveCount(0)
      await page.mouse.up()
      await carryOver(page, id, sheet(page))
      await expect(status(page)).toHaveText(OVER_ENDPAPER)
      await page.mouse.up()
      await expect(status(page)).toHaveCount(0)
      await expect(sheet(page)).not.toHaveAttribute('data-target', '')
    })
  }
})

test.describe('M291 the toasts 12 px above the bar on the Cover and the endpapers', () => {
  test('Cover: Photo removed from the cover stands at the kit’s place, the bar uncovered', async ({
    page,
  }) => {
    await openCover(page)
    const f = await boxOf(front(page))
    await page.mouse.click(f.x + f.width * 0.5, f.y + f.height * 0.85)
    await photoBar(page).getByRole('button', { name: 'Remove' }).click()
    await expect.poll(async () => (await snapshot(page)).cover).toBe(undefined)
    await expectToast(
      page,
      'Photo removed from the cover',
      KIT_TOAST.cover,
      page.getByRole('toolbar', { name: 'Cover' }),
    )
  })

  test('Front endpaper: Photo removed from the endpaper stands at the kit’s place, the bar uncovered', async ({
    page,
  }) => {
    const id = await openCover(page)
    await walkTo(page, 'Front endpaper')
    await carryOver(page, id, sheet(page))
    await page.mouse.up()
    await expect(page.locator('.pk-carried')).toHaveCount(0)
    const s = await boxOf(sheet(page))
    await page.mouse.click(s.x + s.width * 0.3, s.y + s.height * 0.5)
    await photoBar(page).getByRole('button', { name: 'Remove' }).click()
    await expectToast(
      page,
      'Photo removed from the endpaper',
      KIT_TOAST.endpaper,
      page.getByRole('toolbar', { name: 'Endpaper' }),
    )
  })
})
