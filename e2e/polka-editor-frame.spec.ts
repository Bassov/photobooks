import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'

// Designer Spec rd-prod-w2 §6 (P09b polka-editor-table), Musts E2, E5–E8, E10:
// the new editor's table, status line, toasts and narrow forms against the
// kit's `editor-chrome-toolbar` scenarios, rects and computed type within
// 0.5 px, the same words. The product's test book takes the kit's book words
// first (title, size, pages). E9 does not apply (D8: no interface size).

const SLUG = 'editor-chrome-toolbar'
const TITLE = 'Thailand, summer 2026'
const SAMPLE = { title: TITLE, widthMm: 280, heightMm: 210, pages: 110 }
const GUIDE = 'Vertical guide at 62.6 mm on the left page'

test.use({ viewport: { width: 1440, height: 900 } })

type Part = Record<string, number | string>

/** The frame's seam in test builds (`src/polka/editor/frame/testing/frameTestApi.ts`). */
interface FrameWindow {
  __polkaFrame?: {
    open: (index?: number) => void
    status: (text: string) => void
    toast: (key: string, text: string) => void
  }
}

const bar = (page: Page) => page.locator('header.pk-topbar')
const btn = (page: Page, name: string) =>
  bar(page).getByRole('button', { name, exact: true })

/** The bar's parts in DOM order: its three groups and what stands in them. */
const PARTS =
  'header.pk-topbar, header.pk-topbar > *, .pk-topbar-l > *, .pk-topbar-r > *'

/** Rects relative to `origin`, type and words of what `sel` finds, in order. */
function measure(page: Page, sel: string, origin: string): Promise<Part[]> {
  return page.evaluate(
    ([s, o]) => {
      const from = document.querySelector(o)
      if (!from) throw new Error(`no ${o}`)
      const at = from.getBoundingClientRect()
      const round = (v: number) => Math.round(v * 100) / 100
      return [...document.querySelectorAll(s)].map((el) => {
        const r = el.getBoundingClientRect()
        const cs = getComputedStyle(el)
        // a part not drawn (`Saved` under 1100) has no place, only no size
        const shown = cs.display !== 'none'
        return {
          x: shown ? round(r.x - at.x) : 0,
          y: shown ? round(r.y - at.y) : 0,
          w: round(r.width),
          h: round(r.height),
          size: cs.fontSize,
          weight: cs.fontWeight,
          family: cs.fontFamily,
          text: el.textContent.replace(/\s+/g, ' ').trim(),
        }
      })
    },
    [sel, origin] as const,
  )
}

const measureBar = (page: Page) => measure(page, PARTS, 'header.pk-topbar')

/** Every number within 0.5 px, every word the same. */
function expectParity(product: Part[], kit: Part[], what: string) {
  expect(product.length, `${what}: count`).toBe(kit.length)
  kit.forEach((k, i) => {
    for (const [key, want] of Object.entries(k)) {
      const got = product[i]?.[key]
      const name = `${what} ${String(i)} (${String(k.text)}).${key}`
      if (typeof want === 'number') {
        expect(
          Math.abs((got as number) - want),
          `${name}: ${String(got)} vs ${String(want)}`,
        ).toBeLessThanOrEqual(0.5)
      } else {
        expect(got, name).toBe(want)
      }
    }
  })
}

/** The kit's scenario, its frame at the window's size (`#/full` stands a bar above it). */
async function openKit(
  page: Page,
  scenario: string,
  size = { width: 1440, height: 900 },
) {
  await page.setViewportSize(size)
  await page.goto(
    `/uikit/#/full/${SLUG}?scenario=${encodeURIComponent(scenario)}&still=1`,
  )
  await expect(bar(page)).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  const top = await page
    .locator('.pk-frame')
    .evaluate((el) => el.getBoundingClientRect().y)
  await page.setViewportSize({ width: size.width, height: size.height + top })
}

async function dispatch(page: Page, op: Record<string, unknown>) {
  await page.evaluate((bookOp) => {
    const api = window.__photobooksProject
    if (!api?.dispatchBookOpForTests) throw new Error('no test api')
    api.dispatchBookOpForTests(bookOp)
  }, op)
}

/** `?ui=polka` opens the test library's book into the new editor; it takes the kit's book words and is saved. */
async function openProduct(page: Page, size = { width: 1440, height: 900 }) {
  await page.setViewportSize(size)
  await page.goto('/?ui=polka&testLibrary')
  await expect(page.locator('main.po-root')).toHaveAttribute(
    'data-surface',
    'editor',
  )
  await expect(bar(page)).toBeVisible()
  await expect
    .poll(() =>
      page.evaluate(() => {
        const s = window.__photobooksProject?.getSnapshot() as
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
          s.bookId !== null &&
          (window as unknown as FrameWindow).__polkaFrame !== undefined
        )
      }),
    )
    .toBe(true)
  await dispatch(page, { type: 'setTitle', title: SAMPLE.title })
  await dispatch(page, {
    type: 'setTrim',
    widthMm: SAMPLE.widthMm,
    heightMm: SAMPLE.heightMm,
  })
  await dispatch(page, { type: 'setPageCount', pages: SAMPLE.pages })
  await expect(bar(page).locator('.pk-saved')).toHaveAttribute(
    'data-state',
    'saved',
  )
  await page.evaluate(() => document.fonts.ready)
}

/** The first spread on the table (P12 opens it by a click; the seam stands in). */
async function openSpread(page: Page) {
  await page.evaluate(() => {
    ;(window as unknown as FrameWindow).__polkaFrame?.open(0)
  })
  await expect(btn(page, 'Whole book')).toBeVisible()
}

/** The autosave's clock held: an edit waits to be saved until `fireSave`. */
async function holdSave(page: Page) {
  await page.evaluate(() => {
    const held: (() => void)[] = []
    const w = window as unknown as { __heldSaves: (() => void)[] }
    w.__heldSaves = held
    window.__photobooksProject?.configureProjectSession({
      timers: {
        setTimeout: ((fn: () => void) => {
          held.push(fn)
          return held.length
        }) as unknown as typeof setTimeout,
        clearTimeout: (() => undefined) as typeof clearTimeout,
      },
    })
  })
}

async function fireSave(page: Page) {
  await page.evaluate(() => {
    const w = window as unknown as { __heldSaves: (() => void)[] }
    for (const fn of w.__heldSaves.splice(0)) fn()
  })
}

/** The library's files: a write that never ends, or one that fails. */
async function stallWrites(page: Page, how: 'hang' | 'fail') {
  await page.evaluate((mode) => {
    FileSystemFileHandle.prototype.createWritable = () =>
      mode === 'hang'
        ? new Promise(() => undefined)
        : Promise.reject(new DOMException('No room', 'QuotaExceededError'))
  }, how)
}

/** An edit that leaves the bar's words as they were: the title away and back. */
async function edit(page: Page) {
  await dispatch(page, { type: 'setTitle', title: 'Thailand' })
  await dispatch(page, { type: 'setTitle', title: TITLE })
}

test('E2 the saving word: Unsaved changes, Saving, Not saved, as the kit', async ({
  page,
}) => {
  await openKit(page, 'Unsaved changes')
  const kitUnsaved = await measureBar(page)
  await openKit(page, 'Saving')
  const kitSaving = await measureBar(page)
  await openKit(page, 'Not saved')
  const kitFailed = await measureBar(page)

  await openProduct(page)
  await openSpread(page)
  await holdSave(page)
  await edit(page)
  await expect(bar(page).locator('.pk-saved')).toHaveText('Unsaved changes')
  expectParity(await measureBar(page), kitUnsaved, 'Unsaved changes')

  await stallWrites(page, 'hang')
  await fireSave(page)
  await expect(bar(page).locator('.pk-saved')).toHaveText('Saving…')
  // the kit's "Saving" stands in Design (off in the product until P22): the switch's selected segment differs
  const notSwitch = (parts: Part[]) =>
    parts.filter((p) => p.text !== 'ArrangeDesign')
  expectParity(
    notSwitch(await measureBar(page)),
    notSwitch(kitSaving),
    'Saving',
  )

  await openProduct(page)
  await holdSave(page)
  await stallWrites(page, 'fail')
  await edit(page)
  await fireSave(page)
  // `Not saved` is a button: it brings back the toast that says why
  await expect(btn(page, 'Not saved')).toBeVisible()
  expectParity(await measureBar(page), kitFailed, 'Not saved')
})

for (const width of [1024, 880] as const) {
  test(`E5 Window ${String(width)}: the kit’s narrow bar, no sideways scroll`, async ({
    page,
  }) => {
    const size = { width, height: 768 }
    await openKit(page, `Window ${String(width)}`)
    const kit = await measureBar(page)

    await openProduct(page, size)
    await openSpread(page)
    expectParity(await measureBar(page), kit, `Window ${String(width)}`)
    expect(
      await page.evaluate(() => ({
        page:
          document.documentElement.scrollWidth -
          document.documentElement.clientWidth,
        frame: document.querySelector('.pk-frame')?.getBoundingClientRect()
          .width,
      })),
    ).toEqual({ page: 0, frame: width })
  })
}

/** The open "…" menu's rows, relative to its button. */
function menuRows(page: Page) {
  return measure(
    page,
    '[role="menu"], [role="menu"] [role="menuitem"], [role="menu"] [role="separator"]',
    'header.pk-topbar [aria-label="More"]',
  )
}

// the name predates P20 (polka-shortcuts turned Shortcuts on); kept for the test ratchet
test('E6 the "…" menu: the kit’s rows, Shortcuts off (Settings is on since P43c)', async ({
  page,
}) => {
  await openKit(page, 'More menu')
  await expect(page.getByRole('menu')).toBeVisible()
  const kit = await menuRows(page)

  await openProduct(page)
  await btn(page, 'More').click()
  await expect(page.getByRole('menu')).toBeVisible()
  expectParity(await menuRows(page), kit, 'More menu')
  await expect(
    page.getByRole('menuitem', { name: /^Shortcuts/ }),
  ).not.toHaveAttribute('aria-disabled', 'true')
  await expect(
    page.getByRole('menuitem', { name: /^Settings/ }),
  ).not.toHaveAttribute('aria-disabled', 'true')
})

/** The status line relative to the table, its words, and its live value's type. */
async function statusLine(page: Page) {
  const [line] = await measure(page, '.pk-table-status', 'main.pk-frame-table')
  const value = await page
    .locator('.pk-table-status b')
    .evaluate((el) => `${el.textContent} ${getComputedStyle(el).fontWeight}`)
  return [{ ...line, value }]
}

/** The toasts relative to the window's lower edge. */
function toastsAt(page: Page) {
  return page.evaluate(() =>
    [...document.querySelectorAll('.pk-toast')].map((el) => {
      const r = el.getBoundingClientRect()
      const cs = getComputedStyle(el)
      return {
        x: r.x,
        above: window.innerHeight - r.bottom,
        w: r.width,
        h: r.height,
        type: `${cs.fontSize} ${cs.fontWeight} ${cs.fontFamily}`,
        text: el.textContent.trim(),
      }
    }),
  )
}

test('E7 the status line and the toasts stand where the kit’s do', async ({
  page,
}) => {
  // the kit's held sentence, on a spread in Arrange (its line at the table's top, no rulers)
  await openKit(page, 'Status line')
  await page.getByRole('radio', { name: 'Arrange' }).click()
  await expect(page.locator('.pk-table-status')).toHaveText(GUIDE)
  const kitLine = await statusLine(page)
  // a toast on the whole book
  await openKit(page, 'Whole book')
  await page.evaluate(() => {
    window.dispatchEvent(
      new CustomEvent('pk-frame-toast', { detail: { text: 'Copied frame' } }),
    )
  })
  await expect(page.locator('.pk-toast')).toHaveCount(1)
  const kitToast = await toastsAt(page)

  await openProduct(page)
  await page.evaluate(() => {
    ;(window as unknown as FrameWindow).__polkaFrame?.toast(
      'one',
      'Copied frame',
    )
  })
  await expect(page.locator('.pk-toast')).toHaveCount(1)
  expectParity(await toastsAt(page), kitToast, 'toast')
  // a second replaces the first
  await page.evaluate(() => {
    ;(window as unknown as FrameWindow).__polkaFrame?.toast(
      'two',
      'Copied 2 frames',
    )
  })
  await expect(page.locator('.pk-toast')).toHaveCount(1)
  await expect(page.locator('.pk-toast')).toHaveText('Copied 2 frames')

  await openSpread(page)
  // an announcement only: no line
  await page.evaluate(() => {
    ;(window as unknown as FrameWindow).__polkaFrame?.status('Book saved')
  })
  await expect(page.locator('.pk-table-status')).toHaveCount(0)
  await page.evaluate((text) => {
    ;(window as unknown as FrameWindow).__polkaFrame?.status(text)
  }, GUIDE)
  await expect(page.locator('.pk-table-status')).toHaveText(GUIDE)
  expectParity(await statusLine(page), kitLine, 'status line')
  // the filmstrip reads the tray
  await page.evaluate(() => {
    ;(window as unknown as FrameWindow).__polkaFrame?.status(
      'Drag onto another frame to swap, or onto the filmstrip to take the photo back',
    )
  })
  await expect(page.locator('.pk-table-status')).toHaveText(
    'Drag onto another frame to swap, or onto the tray to take the photo back',
  )
})

/** The content's offset under the camera. */
function offset(page: Page) {
  return page.locator('.pk-table-content').evaluate((el) => {
    const m = new DOMMatrixReadOnly(getComputedStyle(el).transform)
    return { x: m.m41, y: m.m42, zoom: m.m11 }
  })
}

/** Zoom in by the keys, then drag with the hand (Space held, or H taken): how far the view moved, and the cursor
 *  the hand showed while held and while dragging. */
async function pan(page: Page, view: Locator, hand: 'Space' | 'h') {
  await page.evaluate(() => {
    if (document.activeElement instanceof HTMLElement)
      document.activeElement.blur()
  })
  for (let i = 0; i < 4; i++) await page.keyboard.press('Control+Equal')
  const box = await view.boundingBox()
  if (!box) throw new Error('no table')
  const cx = box.x + box.width / 2
  const cy = box.y + box.height / 2
  await page.mouse.move(cx, cy)
  const before = await offset(page)
  if (hand === 'Space') await page.keyboard.down('Space')
  else await page.keyboard.press('h')
  const held = await view.getAttribute('data-hand')
  await page.mouse.down()
  await page.mouse.move(cx - 120, cy - 60, { steps: 4 })
  const dragging = await view.getAttribute('data-hand')
  await page.mouse.up()
  if (hand === 'Space') await page.keyboard.up('Space')
  else await page.keyboard.press('Escape')
  const after = await offset(page)
  const free = await view.getAttribute('data-hand')
  return {
    dx: Math.round(after.x - before.x),
    dy: Math.round(after.y - before.y),
    // the drag pans, it does not zoom
    zoom: after.zoom === before.zoom,
    held,
    dragging,
    free,
  }
}

test('E8 Space + drag and H + drag pan; nothing named Pan or Zoom menu', async ({
  page,
}) => {
  await openKit(page, 'Design')
  const tableView = page.locator('.pk-table-view[data-camera]')
  const kitSpace = await pan(page, tableView, 'Space')

  await openProduct(page)
  await openSpread(page)
  await expect(tableView).toBeVisible()
  const space = await pan(page, tableView, 'Space')
  expect(space).toEqual({
    dx: -120,
    dy: -60,
    zoom: true,
    held: 'grab',
    dragging: 'grabbing',
    free: null,
  })
  // the kit's hand and cursor; its Design spread is shorter than its table, so only its sideways pan compares
  expect({ ...space, dy: kitSpace.dy }).toEqual(kitSpace)
  const h = await pan(page, tableView, 'h')
  expect(h).toEqual(space)

  const frame = page.locator('.pk-frame')
  await expect(frame.getByRole('button', { name: /^pan/i })).toHaveCount(0)
  await expect(frame.getByRole('button', { name: /zoom/i })).toHaveCount(0)
  await expect(page.getByRole('menu', { name: /zoom/i })).toHaveCount(0)
  await expect(frame.getByText(/zoom|\d+ ?%/i)).toHaveCount(0)
})

/** The bar's Tab stops from the window's start, by name, until the focus leaves the bar. */
async function tabStops(page: Page): Promise<string[]> {
  await page.evaluate(() => {
    if (document.activeElement instanceof HTMLElement)
      document.activeElement.blur()
  })
  const stops: string[] = []
  for (let i = 0; i < 20; i++) {
    await page.keyboard.press('Tab')
    const stop = await page.evaluate(() => {
      const el = document.activeElement
      if (!el?.closest('header.pk-topbar')) return null
      return (
        el.getAttribute('aria-label') ??
        el.textContent.replace(/\s+/g, ' ').trim()
      )
    })
    if (stop === null) {
      if (stops.length > 0) break
      continue
    }
    stops.push(stop)
  }
  return stops
}

test('E10 the bar’s Tab order is rd-frame’s, the off parts left out', async ({
  page,
}) => {
  await openKit(page, 'Whole book')
  const kit = await tabStops(page)
  expect(kit).toEqual([
    'Books',
    TITLE,
    '28 × 21 cm110 pages',
    'Arrange',
    'Undo',
    'Redo',
    'More',
    'Preview',
    'Finish',
  ])

  await openProduct(page)
  // Preview is off until P50: it leaves the order (rd-frame 4.10); the size button is on (P37c); Finish is P39's
  expect(await tabStops(page)).toEqual(kit.filter((s) => s !== 'Preview'))
})
