import { readFileSync } from 'node:fs'
import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import {
  ensurePhotoFixtures,
  photoFixturePaths,
} from './fixtures/ensurePhotoFixtures'
import { fillMadeBook } from './fixtures/madeBook'

// Designer Spec rd-prod-w8 §9 P50a `polka-preview`, Musts V1–V6: the live
// book's Preview over the new editor, opened through its test seam
// (`window.__polkaPreview`; the bar's button: B1 below), against the kit's
// `site-preview-mode` scenarios (rects within 0.5 px). V7 does not apply (D8:
// no interface size).

const SLUG = 'site-preview-mode'
const TITLE = 'Thailand, summer 2026'
/** The kit's book (`Thailand, summer 2026`): a landscape page of 28 × 21 cm. */
const TRIM = { widthMm: 280, heightMm: 210 }

test.use({ viewport: { width: 1440, height: 900 } })

interface Box {
  x: number
  y: number
  w: number
  h: number
}

interface PreviewWindow {
  __polkaPreview?: {
    open: () => void
    close: () => void
    isOpen: () => boolean
  }
  __polkaFrame?: { open: (index?: number) => void }
  __photobooksProject?: {
    getBookStoreSnapshot: () => { book: { assets: Record<string, unknown> } }
  }
}

const layer = (page: Page) => page.locator('.pk-preview')
const site = (page: Page) => layer(page).locator('.pk-site.ps-pv')
const front = (page: Page) => site(page).locator('.ps-reader-front')
const bar = (page: Page) => page.locator('header.pk-topbar')

/** The kit's scenario with its layer at `size` (the `#/full` bar stands above the frame). */
async function openKit(page: Page, scenario: string) {
  await page.goto(
    `/uikit/#/full/${SLUG}?scenario=${encodeURIComponent(scenario)}&still=1`,
  )
  await expect(site(page)).toHaveAttribute('data-state', /^(hand|reading)$/)
  await page.evaluate(() => document.fonts.ready)
  const box = await layer(page).boundingBox()
  if (box === null) throw new Error('no kit layer')
  return { width: Math.round(box.width), height: Math.round(box.height) }
}

async function dispatch(page: Page, op: Record<string, unknown>) {
  await page.evaluate((bookOp) => {
    const api = window.__photobooksProject
    if (!api?.dispatchBookOpForTests) throw new Error('no test api')
    api.dispatchBookOpForTests(bookOp)
  }, op)
}

/** `/?testLibrary`: the test library's book in the new editor, with the kit book's title and size. */
async function openEditor(page: Page, size = { width: 1440, height: 900 }) {
  await page.setViewportSize(size)
  await page.goto('/?testLibrary')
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
        const w = window as unknown as PreviewWindow
        return (
          s !== undefined &&
          !s.restorePending &&
          !s.actionBusy &&
          s.bookId !== null &&
          w.__polkaPreview !== undefined &&
          w.__polkaFrame !== undefined
        )
      }),
    )
    .toBe(true)
  await dispatch(page, { type: 'setTitle', title: TITLE })
  await dispatch(page, { type: 'setTrim', ...TRIM })
  await page.evaluate(() => document.fonts.ready)
}

async function openPreview(page: Page) {
  await page.evaluate(() => {
    ;(window as unknown as PreviewWindow).__polkaPreview?.open()
  })
  await expect(site(page)).toHaveAttribute('data-state', 'hand')
  await settled(page)
}

/** Fonts in, pictures decoded, no animation running and the book's boxes still for 600 ms and 12 frames. */
async function settled(page: Page) {
  await page.evaluate(() => document.fonts.ready)
  const still = await site(page).evaluate(
    (root) =>
      new Promise<boolean>((done) => {
        const read = () => {
          const at = (sel: string) => {
            const b = root.querySelector(sel)?.getBoundingClientRect()
            return b
              ? [b.x, b.y, b.width, b.height].map((v) => Math.round(v * 100))
              : null
          }
          const imgs = [...root.querySelectorAll<HTMLImageElement>('img')]
          return JSON.stringify([
            ['.ps-b3d-stage .ps-b3d', '.ps-rd-book'].map(at),
            imgs.every((im) => im.complete),
            document.getAnimations().filter((a) => a.playState === 'running')
              .length,
          ])
        }
        const t0 = performance.now()
        let prev = read()
        let since = t0
        let frames = 0
        const tick = (now: number) => {
          const cur = read()
          const calm = cur.endsWith(',true,0]')
          if (cur !== prev || !calm) {
            prev = cur
            since = now
            frames = 0
          } else frames++
          if (now - since >= 600 && frames >= 12) done(true)
          else if (now - t0 > 15000) done(false)
          else requestAnimationFrame(tick)
        }
        requestAnimationFrame(tick)
      }),
  )
  expect(still, 'the Preview came to rest').toBe(true)
}

async function reading(page: Page) {
  await expect(site(page)).toHaveAttribute('data-state', 'reading')
  await expect(front(page)).toHaveClass(/\bis-revealed\b/)
  await settled(page)
}

async function boxIn(page: Page, loc: Locator): Promise<Box> {
  const s = await layer(page).boundingBox()
  const b = await loc.boundingBox()
  if (s === null || b === null) throw new Error(`no box: ${loc.toString()}`)
  return { x: b.x - s.x, y: b.y - s.y, w: b.width, h: b.height }
}

function near(got: Box, want: Box, what: string) {
  for (const k of ['x', 'y', 'w', 'h'] as const) {
    expect(
      Math.abs(got[k] - want[k]),
      `${what} ${k}: ${String(got[k])} vs ${String(want[k])}`,
    ).toBeLessThanOrEqual(0.5)
  }
}

/** The parts V1 holds: the strip, its words and buttons, the book's area and the hint. */
const HAND_PARTS = [
  '.pk-preview-top',
  '.pk-preview-title',
  '.pk-preview-word',
  '.pk-preview-top .pk-btn',
  '.ps-pv-hit',
  '.ps-pv-hint',
]

async function handBoxes(page: Page) {
  const out: Record<string, Box[]> = {}
  for (const sel of HAND_PARTS) {
    const all = layer(page).locator(sel)
    const n = await all.count()
    out[sel] = []
    for (let i = 0; i < n; i++) out[sel].push(await boxIn(page, all.nth(i)))
  }
  return out
}

function sameBoxes(
  product: Record<string, Box[]>,
  kit: Record<string, Box[]>,
  what: string,
) {
  for (const [sel, boxes] of Object.entries(kit)) {
    expect(product[sel]?.length, `${what} ${sel}: count`).toBe(boxes.length)
    boxes.forEach((b, i) => {
      near(product[sel]?.[i] ?? { x: NaN, y: NaN, w: NaN, h: NaN }, b, sel)
    })
  }
}

function need<T>(value: T | undefined, what: string): T {
  if (value === undefined) throw new Error(`no ${what}`)
  return value
}

/**
 * The editor as drawn, less what the pointer, focus and the save clock change on their own: the table's view and
 * scroll, the bar, every part's state.
 */
const editorAsLeft = (page: Page) =>
  page.locator('main.po-root').evaluate((el) => {
    const copy = el.cloneNode(true) as Element
    copy.querySelector('.pk-saved')?.remove()
    for (const node of copy.querySelectorAll('*')) {
      for (const name of [
        'data-hovered',
        'data-focused',
        'data-focus-visible',
        'aria-describedby',
      ]) {
        node.removeAttribute(name)
      }
    }
    return copy.outerHTML
  })

/** The book store's book, as JSON. */
const bookJson = (page: Page) =>
  page.evaluate(() =>
    JSON.stringify(
      (
        window as unknown as PreviewWindow
      ).__photobooksProject?.getBookStoreSnapshot().book,
    ),
  )

test('V1 PV01: the live book in the hand; the strip, the book and the hint where the kit has them', async ({
  page,
}) => {
  const size = await openKit(page, 'Preview')
  await settled(page)
  const kit = await handBoxes(page)

  await openEditor(page, size)
  await openPreview(page)
  await expect(layer(page)).toHaveAttribute('role', 'dialog')
  await expect(layer(page)).toHaveAccessibleName('Preview')
  await expect(page.locator('.pk-preview-title')).toHaveText(TITLE)
  await expect(site(page).locator('.ps-pv-hint')).toHaveText(
    'Move across the book to thumb through it. Click to open it.',
  )
  near(
    await boxIn(page, site(page)),
    { x: 0, y: 0, w: size.width, h: size.height },
    'site root',
  )
  sameBoxes(await handBoxes(page), kit, 'PV01')
  // the editor stays mounted under it, inert
  await expect(page.locator('main.po-root')).toHaveCount(1)
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          document.querySelector('main.po-root')?.closest('[inert]') !== null,
      ),
    )
    .toBe(true)
})

test('V2 PV03: the reader in the Preview form: Close the book, no Copy link; its bar as the kit draws it', async ({
  page,
}) => {
  const size = await openKit(page, 'Spread 2')
  await reading(page)
  const tools = async () => {
    const all = front(page).locator('.ps-rd-tools > button')
    const n = await all.count()
    const out: Box[] = []
    for (let i = 0; i < n; i++) out.push(await boxIn(page, all.nth(i)))
    return out
  }
  const kitTools = await tools()
  const kitBack = await boxIn(
    page,
    front(page).getByRole('button', { name: 'Close the book' }).first(),
  )

  await openEditor(page, size)
  await openPreview(page)
  await layer(page).getByRole('button', { name: 'Open the book' }).click()
  await reading(page)
  const back = front(page).getByRole('button', { name: 'Close the book' })
  await expect(back.first()).toBeVisible()
  await expect(
    site(page).getByRole('button', { name: 'Copy link' }),
  ).toHaveCount(0)
  near(await boxIn(page, back.first()), kitBack, 'Close the book')
  const got = await tools()
  expect(got).toHaveLength(kitTools.length)
  kitTools.forEach((b, i) => {
    near(got[i] ?? { x: NaN, y: NaN, w: NaN, h: NaN }, b, `tool ${String(i)}`)
  })
  // the end card has no next book
  await page.keyboard.press('End')
  await expect(site(page).locator('.ps-rd-end-close')).toHaveText(
    'Close the book',
  )
  await expect(site(page).locator('.ps-rd-end-next')).toHaveCount(0)
})

test('V3 a change made in the editor shows in the Preview with no save', async ({
  page,
}) => {
  await openEditor(page)
  await expect(bar(page).locator('.pk-saved')).toHaveAttribute(
    'data-state',
    'saved',
  )
  // the autosave's clock held: the edits below stay unsaved
  await page.evaluate(() => {
    window.__photobooksProject?.configureProjectSession({
      timers: {
        setTimeout: (() => 0) as unknown as typeof setTimeout,
        clearTimeout: (() => undefined) as typeof clearTimeout,
      },
    })
  })
  await dispatch(page, { type: 'setTitle', title: 'Lake trip' })
  await dispatch(page, { type: 'setPageColor', color: '#203040' })
  await expect(bar(page).locator('.pk-saved')).not.toHaveAttribute(
    'data-state',
    'saved',
  )
  await openPreview(page)
  await expect(page.locator('.pk-preview-title')).toHaveText('Lake trip')
  await layer(page).getByRole('button', { name: 'Open the book' }).click()
  await reading(page)
  await page.keyboard.press('ArrowRight')
  const face = site(page).locator('.po-preview-face .spread-view').first()
  await expect(face).toBeVisible()
  await expect(face).toHaveCSS('background-color', 'rgb(32, 48, 64)')
  await expect(bar(page).locator('.pk-saved')).not.toHaveAttribute(
    'data-state',
    'saved',
  )
})

test('V4 Esc from a zoomed spread: zoom, the reader, the Preview; the editor as it was left', async ({
  page,
}) => {
  await openEditor(page)
  await page.evaluate(() => {
    ;(window as unknown as PreviewWindow).__polkaFrame?.open(0)
  })
  await expect(
    bar(page).getByRole('button', { name: 'Whole book', exact: true }),
  ).toBeVisible()
  const left = await editorAsLeft(page)
  const book = await bookJson(page)

  await openPreview(page)
  await layer(page).getByRole('button', { name: 'Open the book' }).click()
  await reading(page)
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('+')
  await expect(front(page)).toHaveClass(/\bis-zoomed\b/)

  await page.keyboard.press('Escape')
  await expect(front(page)).not.toHaveClass(/\bis-zoomed\b/)
  await expect(site(page)).toHaveAttribute('data-state', 'reading')
  await page.keyboard.press('Escape')
  await expect(site(page)).toHaveAttribute('data-state', 'hand')
  await expect(layer(page)).toHaveCount(1)
  await page.keyboard.press('Escape')
  await expect(layer(page)).toHaveCount(0)

  // focus back on the bar's Preview (opened with no opener: P50b's button), the editor as it was left
  await expect(
    bar(page).getByRole('button', { name: 'Preview', exact: true }),
  ).toBeFocused()
  await expect(page.locator('[inert]')).toHaveCount(0)
  expect(await editorAsLeft(page)).toBe(left)
  expect(await bookJson(page)).toBe(book)
})

// Spec rd-prod-w8 §9 P50b `polka-preview-button`, Must B1: the bar's button opens it (no test seam);
// `Close the book` then Esc returns with focus on the button.
test('B1 the bar’s Preview opens the Preview; Close the book, Esc: focus back on Preview', async ({
  page,
}) => {
  await openEditor(page)
  const button = bar(page).getByRole('button', { name: 'Preview', exact: true })
  await expect(button).toBeEnabled()
  await button.click()
  await expect(site(page)).toHaveAttribute('data-state', 'hand')
  await settled(page)
  // painted over the editor: the topmost element at the window's middle is the Preview's
  expect(
    await page.evaluate(() =>
      document
        .elementFromPoint(window.innerWidth / 2, window.innerHeight / 2)
        ?.closest('.pk-preview')
        ? 'preview'
        : 'editor',
    ),
  ).toBe('preview')

  await layer(page).getByRole('button', { name: 'Open the book' }).click()
  await reading(page)
  await front(page)
    .getByRole('button', { name: 'Close the book' })
    .first()
    .click()
  await expect(site(page)).toHaveAttribute('data-state', 'hand')
  await page.keyboard.press('Escape')
  await expect(layer(page)).toHaveCount(0)
  await expect(button).toBeFocused()
  await expect(page.locator('[inert]')).toHaveCount(0)
})

test('V5 a key pressed in the Preview changes nothing in the book', async ({
  page,
}) => {
  await openEditor(page)
  await page.evaluate(() => {
    ;(window as unknown as PreviewWindow).__polkaFrame?.open(0)
  })
  await expect(
    bar(page).getByRole('button', { name: 'Whole book', exact: true }),
  ).toBeVisible()
  const book = await bookJson(page)
  await openPreview(page)
  for (const key of ['Delete', 'Backspace', 'Control+z', 'Control+a']) {
    await page.keyboard.press(key)
  }
  await layer(page).getByRole('button', { name: 'Open the book' }).click()
  await reading(page)
  for (const key of ['Delete', 'Backspace', 'Control+z', 'Control+d']) {
    await page.keyboard.press(key)
  }
  expect(await bookJson(page)).toBe(book)
  await expect(site(page)).toHaveAttribute('data-state', 'reading')
})

/** The folder dialog answers the OPFS folders `Polka` (the library), then `Trip`. */
async function bookFromFolder(page: Page) {
  await page.addInitScript(() => {
    let calls = 0
    Object.defineProperty(window, 'showDirectoryPicker', {
      configurable: true,
      value: async () => {
        const name = calls === 0 ? 'Polka' : 'Trip'
        calls += 1
        const root = await navigator.storage.getDirectory()
        return root.getDirectoryHandle(name, { create: true })
      },
    })
  })
  await page.route(
    'https://polka-demo-photos.photobooks-bassov.workers.dev/**',
    (route) => route.abort(),
  )
  await page.goto('/')
  await page.getByRole('button', { name: 'Choose the library folder…' }).click()
  await expect(
    page.getByRole('heading', { name: 'Books are kept in Polka' }),
  ).toBeVisible()
  const files = [
    ['lake.jpg', [...readFileSync(photoFixturePaths.metaLake)]],
    ['hill.jpg', [...readFileSync(photoFixturePaths.metaHill)]],
    ['street.jpg', [...readFileSync(photoFixturePaths.sampleOrient1Landscape)]],
  ] as const
  await page.evaluate(async (given) => {
    const root = await navigator.storage.getDirectory()
    const dir = await root.getDirectoryHandle('Trip', { create: true })
    for (const [file, bytes] of given) {
      const handle = await dir.getFileHandle(file, { create: true })
      const writable = await handle.createWritable()
      await writable.write(new Uint8Array(bytes))
      await writable.close()
    }
  }, files)
  await page.getByRole('button', { name: 'Choose a photo folder…' }).click()
  await expect(page.locator('main.po-root')).toHaveAttribute(
    'data-surface',
    'editor',
    { timeout: 30_000 },
  )
  await expect
    .poll(
      () =>
        page.evaluate(() => {
          const w = window as unknown as PreviewWindow
          const book = w.__photobooksProject?.getBookStoreSnapshot().book
          return (
            w.__polkaPreview !== undefined &&
            Object.keys(book?.assets ?? {}).length === 3
          )
        }),
      { timeout: 30_000 },
    )
    .toBe(true)
}

test('V6 the cover wears its Front photo; no handle, guide or badge on a face', async ({
  page,
}) => {
  ensurePhotoFixtures()
  await bookFromFolder(page)
  // a folder's book starts empty: the tray's fill puts the photos on the faces the preview opens
  await fillMadeBook(page, 3)
  const assetId = need(
    await page.evaluate(() => {
      const w = window as unknown as PreviewWindow
      const book = w.__photobooksProject?.getBookStoreSnapshot().book
      return Object.keys(book?.assets ?? {})[0]
    }),
    'a photo in the book',
  )
  await dispatch(page, { type: 'setCoverPhoto', assetId })
  await openPreview(page)
  const cover = site(page).locator('.ps-b3d-stage .ps-b3d-front img').first()
  await expect(cover).toHaveAttribute('src', /^blob:/)
  // painted: the picture decoded in the cover's place
  await expect
    .poll(() =>
      cover.evaluate(
        (img) =>
          img instanceof HTMLImageElement &&
          img.complete &&
          img.naturalWidth > 0,
      ),
    )
    .toBe(true)

  await layer(page).getByRole('button', { name: 'Open the book' }).click()
  await reading(page)
  await page.keyboard.press('ArrowRight')
  const face = site(page).locator('.po-preview-face .spread-view').first()
  await expect(face).toBeVisible()
  await expect(face.locator('img').first()).toHaveAttribute('src', /^blob:/)
  for (const sel of [
    '[data-testid="sel-handle"]',
    '[data-testid="spread-frame-handles"]',
    '[data-testid="frame-size-tag"]',
    '[data-testid="rotate-handle"]',
    '[data-testid="crop-overlay-tag"]',
    '[data-testid="guide-line"]',
    '[data-testid="grid-overlay"]',
    '[data-testid="snap-line"]',
    '.spread-frame[aria-pressed="true"]',
    '.spread-frame-override',
    '[data-testid="dpi-badge"]',
  ]) {
    await expect(site(page).locator(sel), sel).toHaveCount(0)
  }
})

// e2e-motion-default: e2e runs under reduced motion; PreviewOpen branches on it in JS (the leave fade),
// so this one walk keeps the motion path: open, flip by key and by click, leave with the fade.
test.describe('with motion', () => {
  test.use({ reducedMotion: 'no-preference' })

  /** The strip's current view, once the leaf is down (the reader's own rAF spring). */
  const view = (page: Page) =>
    site(page).evaluate((root) => {
      const on = root.querySelector<HTMLElement>('.ps-rd-tab.on')?.dataset.v
      const leaf = root.querySelector<HTMLElement>('.ps-rd-leaf')
      return leaf?.hidden === true ? on : undefined
    })

  test('M1 the Preview flips by key and by click and leaves through its fade', async ({
    page,
  }) => {
    await openEditor(page)
    const button = bar(page).getByRole('button', {
      name: 'Preview',
      exact: true,
    })
    await button.click()
    await expect(site(page)).toHaveAttribute('data-state', 'hand')
    await settled(page)
    await layer(page).getByRole('button', { name: 'Open the book' }).click()
    await reading(page)
    await expect.poll(() => view(page)).toBeDefined()
    const first = Number(await view(page))
    const tabs = site(page).locator('.ps-rd-tab')
    expect(await tabs.count()).toBeGreaterThan(first + 2)
    const shot = () => front(page).screenshot({ animations: 'allow' })
    const before = await shot()

    // by key: the next spread lands and the book on screen is another picture
    await page.keyboard.press('ArrowRight')
    await expect.poll(() => view(page)).toBe(String(first + 1))
    await settled(page)
    expect((await shot()).equals(before)).toBe(false)

    // by click: a spread two further on in the strip
    await site(page)
      .locator(`.ps-rd-tab[data-v="${String(first + 2)}"]`)
      .click()
    await expect.poll(() => view(page)).toBe(String(first + 2))

    // out: the reader, then the Preview's own fade; the layer goes and the focus is back on Preview
    await page.keyboard.press('Escape')
    await expect(site(page)).toHaveAttribute('data-state', 'hand')
    await page.keyboard.press('Escape')
    await expect(layer(page)).toHaveCount(0)
    await expect(button).toBeFocused()
  })
})
