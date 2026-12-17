import { readFileSync } from 'node:fs'
import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import {
  ensurePhotoFixtures,
  photoFixturePaths,
} from './fixtures/ensurePhotoFixtures'
import { pixelsAt } from './fixtures/paintProbe'
import { waitForProjectApi } from './fixtures/projectApi'

// Start's books in the new tree (Designer Spec rd-prod-w1 §2, §6, Musts
// L1–L13): the library is seeded with the nine books of the kit's sample
// (`uikit/src/start/demo/library.ts`: titles, page sizes), so each case
// compares rects (relative to the `.pk-start` root, ≤ 0.5 px), type and words
// with `/uikit/#/full/recents-home?scenario=<name>&still=1`. Known
// differences: the line under a title (the product's own pages and dates),
// the covers' faces (the product's cloth and title). L14 is dropped by D8:
// the new tree has no interface size.

declare global {
  interface Window {
    __pickerCalls?: number
    __pickerAnswers?: string[]
    __holdBooks?: boolean
    __frames?: Frame[]
  }
}

const SAMPLE_HOST = 'https://polka-demo-photos.photobooks-bassov.workers.dev/'

/** The kit's nine books, newest edited first: title, page width × height mm. */
const NINE: readonly (readonly [string, number, number])[] = [
  ['Thailand, summer 2026', 280, 210],
  ['Japan, in the rain', 210, 280],
  ['Ruby', 210, 210],
  ['Utah, by Beetle', 280, 210],
  ['Tyrol, March', 210, 280],
  ['Iceland, ring road', 280, 210],
  ['The garden year', 210, 280],
  ['October', 210, 210],
  ['Dublin, on foot', 280, 210],
]
const TITLES = NINE.map(([title]) => title)

test.use({ viewport: { width: 1440, height: 900 } })

/** The folder dialog double: each call takes the next answer, an OPFS folder
 *  by name or `abort` (closed without a choice). */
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

/** Remote pictures never arrive: the checks do not wait on the network. */
async function noRemote(page: Page) {
  await page.route(`${SAMPLE_HOST}**`, (route) => route.abort())
}

const grid = (page: Page) => page.getByRole('list', { name: 'Your books' })
const tile = (page: Page, title: string) =>
  grid(page)
    .getByRole('listitem')
    .filter({
      has: page.getByRole('button', { name: `Open ${title}`, exact: true }),
    })
const more = (page: Page, title: string) =>
  tile(page, title).getByRole('button', { name: 'More' })
const shown = (page: Page) => page.locator('.pk-bookgrid .pk-book-title')
const toasts = (page: Page) => page.locator('.pk-toast:not([data-exiting])')

/** The books are drawn and have faded in. */
async function settled(page: Page) {
  await expect(grid(page)).not.toHaveAttribute('aria-busy')
  // reduced motion: no fade-in, so no `animationend` takes the flag off
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          document.querySelector('.pk-bookgrid[data-arriving]') === null ||
          matchMedia('(prefers-reduced-motion: reduce)').matches,
      ),
    )
    .toBe(true)
  await page.evaluate(() => document.fonts.ready)
}

/** `?ui=polka`, the library folder `Polka` chosen (A02), then `books` made in
 *  it, oldest first, and back to Start. */
async function libraryWith(
  page: Page,
  books: readonly (readonly [string, number, number])[],
  answers: string[] = ['Polka'],
) {
  await stubPicker(page, answers)
  await noRemote(page)
  await page.goto('/?ui=polka')
  await page.getByRole('button', { name: 'Choose the library folder…' }).click()
  await expect(
    page.getByRole('heading', { name: 'Books are kept in Polka' }),
  ).toBeVisible()
  await page.evaluate(async (list) => {
    const api = window.__photobooksProject
    if (!api) throw new Error('no test api')
    for (const [title, widthMm, heightMm] of [...list].reverse()) {
      const made = await api.createBookInLibrary(title, {
        trim: { widthMm, heightMm },
      })
      if (!made.ok) throw new Error(made.code)
    }
    await api.leaveEditorForLibrary()
  }, books)
  await expect(page.getByRole('heading', { name: 'Your books' })).toBeVisible()
  await settled(page)
}

type Part = Record<string, number | string>

const PARTS = {
  root: '.pk-start',
  bar: '.pk-startbar',
  head: '.pk-bookshead',
  h1: '.pk-bookshead h1',
  kept: '.pk-bookshead-t p',
  folder: '.pk-foldername',
  search: '.pk-bookshead-search',
  sort: '.pk-bookshead [aria-label^="Sort:"]',
  newBook: '.pk-bookshead-new',
  grid: '.pk-bookgrid',
  tiles: '.pk-bookgrid > .pk-booktile',
  covers: '.pk-bookgrid .pk-book-cover',
  titles: '.pk-bookgrid .pk-book-title',
  lines: '.pk-bookgrid .pk-book-line',
  more: '.pk-bookgrid .pk-iconbtn',
  places: '.pk-bookplace-block',
  nomatch: '.pk-nomatch',
  menu: '.pk-menu-pop',
  rows: '.pk-menu-pop [role^="menuitem"]',
  dialog: '[role="dialog"], [role="alertdialog"]',
  field: '.pk-book-title.is-edit input',
}

/** Rects relative to the root, type, words and paint of Start's parts. */
function measure(page: Page): Promise<Record<string, Part[]>> {
  return page.evaluate((parts) => {
    const root = document.querySelector('.pk-start')
    if (!root) throw new Error('no .pk-start')
    const o = root.getBoundingClientRect()
    const round = (v: number) => Math.round(v * 100) / 100
    return Object.fromEntries(
      Object.entries(parts).map(([name, sel]) => [
        name,
        [
          ...(root.matches(sel) ? [root] : []),
          ...document.querySelectorAll(sel),
        ].map((el) => {
          const r = el.getBoundingClientRect()
          const cs = getComputedStyle(el)
          return {
            x: round(r.x - o.x),
            y: round(r.y - o.y),
            w: round(r.width),
            h: round(r.height),
            font: cs.fontFamily,
            size: cs.fontSize,
            weight: cs.fontWeight,
            lh: cs.lineHeight,
            radius: cs.borderRadius,
            cols: cs.gridTemplateColumns.split(' ').length,
            gap: `${cs.rowGap} ${cs.columnGap}`,
            text: el.textContent.replace(/\s+/g, ' ').trim(),
          }
        }),
      ]),
    )
  }, PARTS)
}

/** The kit's scenario at the same root size as the product's window. */
async function measureKit(page: Page, scenario: string) {
  const size = page.viewportSize()
  if (size === null) throw new Error('no viewport')
  await noRemote(page)
  await page.goto(
    `/uikit/#/full/recents-home?scenario=${encodeURIComponent(scenario)}&still=1`,
  )
  const root = page.locator('.pk-start')
  await expect(root).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  // `#/full` stands a scenario bar above the root: the window grows by it.
  const top = await root.evaluate((el) => el.getBoundingClientRect().y)
  const sized = await root.evaluate((el) => el.hasAttribute('data-sized'))
  if (!sized) {
    await page.setViewportSize({ width: size.width, height: size.height + top })
  }
  const kit = await measure(page)
  await page.setViewportSize(size)
  return kit
}

/** What the product draws otherwise: its own lines under the titles, its own
 *  cover faces (the words inside them), and the root's toasts. */
const OWN: Partial<Record<string, readonly string[]>> = {
  root: ['text'],
  tiles: ['text'],
  covers: ['text'],
  grid: ['text'],
  lines: ['text', 'w'],
}

/** Every number within 0.5 px, every word the same. */
function expectParity(
  product: Record<string, Part[]>,
  kit: Record<string, Part[]>,
  skip: Partial<Record<string, readonly string[]>> = {},
) {
  for (const [name, kitParts] of Object.entries(kit)) {
    const ours = product[name] ?? []
    expect(ours.length, `${name} count`).toBe(kitParts.length)
    kitParts.forEach((k, i) => {
      for (const [key, want] of Object.entries(k)) {
        if (OWN[name]?.includes(key) || skip[name]?.includes(key)) continue
        const got = ours[i]?.[key]
        if (typeof want === 'number') {
          expect(
            Math.abs((got as number) - want),
            `${name}[${String(i)}].${key}: ${String(got)} vs ${String(want)}`,
          ).toBeLessThanOrEqual(0.5)
        } else {
          expect(got, `${name}[${String(i)}].${key}`).toBe(want)
        }
      }
    })
  }
}

/** The page is no wider than the window. */
const noSidewaysScroll = (page: Page) =>
  page.evaluate(
    () =>
      document.documentElement.scrollWidth <=
      document.documentElement.clientWidth,
  )

/** The stored titles, read back from the library. */
const storedTitles = (page: Page) =>
  page.evaluate(async () => {
    const listed = (await window.__photobooksProject?.listLibraryBooks()) as
      | { ok: true; value: readonly { title: string }[] }
      | { ok: false }
      | undefined
    return listed?.ok ? listed.value.map((b) => b.title).sort() : []
  })

/** The computed look of a cover, once its transition has ended. */
const looks = (cover: Locator) =>
  cover.evaluate(async (el) => {
    await Promise.all(el.getAnimations().map((a) => a.finished))
    const cs = getComputedStyle(el)
    return {
      translate: cs.translate,
      shadow: cs.boxShadow,
      outline: `${cs.outlineStyle} ${cs.outlineWidth} ${cs.outlineColor} ${cs.outlineOffset}`,
    }
  })

test('L1 B01: head, grid and tile parts equal the kit; covers 160 tall', async ({
  page,
}) => {
  await libraryWith(page, NINE)

  await expect(page).toHaveTitle('Polka')
  await expect(shown(page)).toHaveText(TITLES)
  await expect(page.locator('.pk-foldername')).toHaveText('Polka')
  await expect(page.getByRole('button', { name: 'New book…' })).toBeEnabled()
  await expect(page.locator('.pk-bookshead-search')).not.toHaveAttribute(
    'data-disabled',
  )
  const product = await measure(page)
  // 160 tall; a landscape cover kept inside its 220.8 column is 159.75.
  for (const cover of product.covers ?? []) {
    expect(Math.abs(Number(cover.h) - 160)).toBeLessThanOrEqual(0.5)
  }
  expect(product.grid?.[0]).toMatchObject({ gap: '46px 32px' })
  expectParity(product, await measureKit(page, 'Books'))
})

test('L2 a cover: hover, pressed and keyboard focus look as the kit', async ({
  page,
}) => {
  const states = async () => {
    const cover = page.locator('.pk-bookgrid .pk-book-cover').nth(1)
    await page.mouse.move(1, 1)
    const rest = await looks(cover)
    await cover.hover()
    const hover = await looks(cover)
    await page.mouse.down()
    const pressed = await looks(cover)
    await page.mouse.move(1, 1)
    await page.mouse.up()
    await cover.evaluate((el) => {
      el.blur()
    })
    await page.locator('.pk-bookgrid .pk-iconbtn').first().focus()
    await page.keyboard.press('Tab')
    await expect(cover).toBeFocused()
    const focus = await looks(cover)
    return { rest, hover, pressed, focus }
  }
  await libraryWith(page, NINE)
  const product = await states()
  expect(product.hover.translate).toBe('0px -3px')
  await measureKit(page, 'Books')
  const kit = await states()
  expect(product).toEqual(kit)
})

test('L3 the "…" of a tile: Open, Rename, Duplicate, rule, Remove…; rect equals the kit', async ({
  page,
}) => {
  await libraryWith(page, NINE)
  await more(page, 'Tyrol, March').click()
  const menu = page.getByRole('menu')
  await expect(menu.getByRole('menuitem')).toHaveText([
    'Open',
    'Rename',
    'Duplicate',
    'Remove…',
  ])
  await expect(menu.getByRole('separator')).toHaveCount(1)
  const product = await measure(page)
  const kit = await measureKit(page, 'Tile menu')
  expectParity(
    { menu: product.menu ?? [], rows: product.rows ?? [] },
    { menu: kit.menu ?? [], rows: kit.rows ?? [] },
  )
})

test('L4 Rename: the field over the title, trimmed on Enter, Esc and empty keep; focus back on "…"', async ({
  page,
}) => {
  await libraryWith(page, NINE)

  const rename = async (title: string) => {
    await more(page, title).click()
    await page.getByRole('menuitem', { name: 'Rename' }).click()
    const field = page.locator('.pk-book-title.is-edit input')
    await expect(field).toBeFocused()
    await expect(field).toHaveValue(title)
    const selected = await field.evaluate(
      (el: HTMLInputElement) => [el.selectionStart, el.selectionEnd] as const,
    )
    expect(selected).toEqual([0, title.length])
    return field
  }

  await rename('Tyrol, March')
  const product = await measure(page)
  const kit = await measureKit(page, 'Rename')
  expectParity(
    { field: product.field ?? [] },
    { field: kit.field ?? [] },
    { field: ['text'] },
  )
  await page.goto('/?ui=polka')
  await settled(page)

  let field = await rename('Tyrol, March')
  await field.fill('  Tyrol in spring  ')
  await field.press('Enter')
  await expect(tile(page, 'Tyrol in spring')).toHaveCount(1)
  await expect(more(page, 'Tyrol in spring')).toBeFocused()
  expect(await storedTitles(page)).toContain('Tyrol in spring')

  field = await rename('Ruby')
  await field.fill('Rex')
  await field.press('Escape')
  await expect(tile(page, 'Ruby')).toHaveCount(1)
  await expect(more(page, 'Ruby')).toBeFocused()

  field = await rename('Ruby')
  await field.fill('   ')
  await field.press('Enter')
  await expect(tile(page, 'Ruby')).toHaveCount(1)
  const titles = await storedTitles(page)
  expect(titles).toContain('Ruby')
  expect(titles).not.toContain('Rex')
})

test('L5 Duplicate twice: (copy), then (copy 2), the newest first under Last edited', async ({
  page,
}) => {
  await libraryWith(page, NINE)

  await more(page, 'Tyrol, March').click()
  await page.getByRole('menuitem', { name: 'Duplicate' }).click()
  await expect(shown(page).first()).toHaveText('Tyrol, March (copy)')
  await more(page, 'Tyrol, March').click()
  await page.getByRole('menuitem', { name: 'Duplicate' }).click()
  await expect(shown(page).first()).toHaveText('Tyrol, March (copy 2)')
  await expect(shown(page)).toHaveCount(11)
  await expect(toasts(page)).toHaveCount(0)
})

test('L6 Remove: the question, Cancel first; the toast; the next cover takes the focus; the last one → A02', async ({
  page,
}) => {
  await libraryWith(page, NINE)

  await more(page, 'Tyrol, March').click()
  await page.getByRole('menuitem', { name: 'Remove…' }).click()
  const dialog = page.getByRole('alertdialog')
  await expect(
    dialog.getByRole('heading', { name: 'Remove “Tyrol, March”?' }),
  ).toBeVisible()
  await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeFocused()
  // the "…" menu's popover leaves after the question opens
  await expect(page.locator('.pk-menu-pop')).toHaveCount(0)
  await page.evaluate(() =>
    Promise.all(
      document.getAnimations().map((a) => a.finished.catch(() => undefined)),
    ),
  )
  const product = await measure(page)
  const kit = await measureKit(page, 'Remove')
  expectParity({ dialog: product.dialog ?? [] }, { dialog: kit.dialog ?? [] })

  await page.goto('/?ui=polka')
  await settled(page)
  // Cancel: back to the "…" that asked.
  await more(page, 'Tyrol, March').click()
  await page.getByRole('menuitem', { name: 'Remove…' }).click()
  await page.getByRole('button', { name: 'Cancel' }).click()
  await expect(more(page, 'Tyrol, March')).toBeFocused()

  await more(page, 'Tyrol, March').click()
  await page.getByRole('menuitem', { name: 'Remove…' }).click()
  await page.getByRole('button', { name: 'Remove book' }).click()
  await expect(toasts(page)).toHaveText('“Tyrol, March” removed')
  await expect(shown(page)).toHaveText(
    TITLES.filter((t) => t !== 'Tyrol, March'),
  )
  // The cover that took its place (the fifth) has the focus.
  await expect(
    page.getByRole('button', { name: 'Open Iceland, ring road' }),
  ).toBeFocused()
  expect(await storedTitles(page)).not.toContain('Tyrol, March')
})

test('L6 the last book removed: A02 with the toast', async ({ page }) => {
  await libraryWith(page, [['Ruby', 210, 210]])

  await more(page, 'Ruby').click()
  await page.getByRole('menuitem', { name: 'Remove…' }).click()
  await page.getByRole('button', { name: 'Remove book' }).click()
  await expect(
    page.getByRole('heading', { name: 'Books are kept in Polka' }),
  ).toBeVisible()
  await expect(toasts(page)).toHaveText('“Ruby” removed')
})

// M283, M284 (Round 95): the books move as the kit's do on Remove and
// Duplicate (rd-start 4.2: fade `--t-state`, close-up `--t-move` `--ease-out`,
// Duplicate `--t-move` `--ease-spring`; reduced motion at once), and the last
// removal hands the focus to A02's yellow button. Rects are sampled on every
// animation frame for a second from just before the click.

/** One animation frame: ms since the sampling began, the x of the live tile
 *  followed, the fading copy, A02's yellow button and whether it has focus. */
interface Frame {
  t: number
  x: number | null
  ghost: { x: number; y: number; width: number; opacity: number } | null
  main: boolean
  focused: boolean
}

const SAMPLE_MS = 1000

async function sampleFrames(page: Page, title: string) {
  await page.evaluate(
    ([followed, ms]) => {
      const frames: Frame[] = []
      window.__frames = frames
      const t0 = performance.now()
      const step = () => {
        const t = performance.now() - t0
        const live = [
          ...document.querySelectorAll('.pk-bookgrid > .pk-booktile'),
        ].find(
          (el) => el.querySelector('.pk-book-title')?.textContent === followed,
        )
        const ghost = document.querySelector<HTMLElement>(
          '.pk-booktile.is-leaving',
        )
        const g = ghost?.getBoundingClientRect()
        const main = [
          ...document.querySelectorAll('.pk-btn[data-form="main"]'),
        ].find((el) => el.textContent === 'Choose a photo folder…')
        frames.push({
          t,
          x: live ? live.getBoundingClientRect().x : null,
          ghost:
            ghost && g
              ? {
                  x: g.x,
                  y: g.y,
                  width: g.width,
                  opacity: Number(getComputedStyle(ghost).opacity),
                }
              : null,
          main: main !== undefined,
          focused: main !== undefined && document.activeElement === main,
        })
        if (t < ms) requestAnimationFrame(step)
      }
      requestAnimationFrame(step)
    },
    [title, SAMPLE_MS] as const,
  )
}

async function framesSampled(page: Page): Promise<Frame[]> {
  await page.waitForFunction(
    (ms) => (window.__frames?.at(-1)?.t ?? 0) >= ms,
    SAMPLE_MS,
  )
  return page.evaluate(() => window.__frames ?? [])
}

/** The x values strictly between `from` and `to` (by more than 1 px). */
const between = (frames: Frame[], from: number, to: number) =>
  frames.filter(
    (f) =>
      f.x !== null &&
      f.x > Math.min(from, to) + 1 &&
      f.x < Math.max(from, to) - 1,
  )

const xOf = async (page: Page, title: string) => {
  const box = await tile(page, title).boundingBox()
  if (box === null) throw new Error(`no tile ${title}`)
  return box
}

/** Remove the book `title` through its "…" and the question, sampling `next`. */
async function removeSampled(page: Page, title: string, next: string) {
  await more(page, title).click()
  await page.getByRole('menuitem', { name: 'Remove…' }).click()
  const button = page
    .getByRole('alertdialog')
    .getByRole('button', { name: 'Remove book', exact: true })
  await expect(button).toBeVisible()
  await sampleFrames(page, next)
  await button.click()
  return framesSampled(page)
}

/** Duplicate the book `title`, sampling `followed`. */
async function duplicateSampled(page: Page, title: string, followed: string) {
  await more(page, title).click()
  const item = page.getByRole('menuitem', { name: 'Duplicate' })
  await expect(item).toBeVisible()
  await sampleFrames(page, followed)
  await item.click()
  return framesSampled(page)
}

/** The kit's `recents-home`, live (no `still`): its nine books, settled. */
async function kitBooks(page: Page) {
  await noRemote(page)
  await page.goto('/uikit/#/full/recents-home')
  await settled(page)
}

test.describe('M283 Remove and Duplicate move', () => {
  test.use({ reducedMotion: 'no-preference' })

  test('Remove: the copy fades where the tile stood, the next one closes up over ~240 ms', async ({
    page,
  }) => {
    await libraryWith(page, NINE)
    const old = await xOf(page, 'Tyrol, March')
    const from = (await xOf(page, 'Iceland, ring road')).x

    const frames = await removeSampled(
      page,
      'Tyrol, March',
      'Iceland, ring road',
    )
    const fading = frames.filter((f) => f.ghost !== null)
    expect(fading.length).toBeGreaterThan(1)
    const first = fading[0]
    expect(first?.ghost?.x).toBeCloseTo(old.x, 0)
    expect(first?.ghost?.y).toBeCloseTo(old.y, 0)
    expect(first?.ghost?.width).toBeCloseTo(old.width, 0)
    // it fades over `--t-state` (120 ms) and leaves
    const start = first?.t ?? 0
    const span = (fading.at(-1)?.t ?? 0) - start
    expect(span).toBeGreaterThan(60)
    expect(span).toBeLessThan(500)
    expect(Math.min(...fading.map((f) => f.ghost?.opacity ?? 1))).toBeLessThan(
      0.9,
    )
    expect(frames.at(-1)?.ghost).toBeNull()
    // Iceland passes through the x between (not one frame's jump), at ~120 ms too
    const to = frames.at(-1)?.x ?? NaN
    expect(Math.abs(to - from)).toBeGreaterThan(100)
    const moving = between(frames, from, to)
    expect(moving.length).toBeGreaterThan(0)
    expect(
      moving.some((f) => f.t >= start + 60 && f.t <= start + 200),
    ).toBeTruthy()
  })

  test('Duplicate: the next tile springs past its new place and back, as the kit’s', async ({
    page,
  }) => {
    const overshoot = async () => {
      const from = (await xOf(page, 'Thailand, summer 2026')).x
      const frames = await duplicateSampled(
        page,
        'Japan, in the rain',
        'Thailand, summer 2026',
      )
      const to = frames.at(-1)?.x ?? NaN
      const xs = frames.flatMap((f) => (f.x === null ? [] : [f.x]))
      return {
        from,
        to,
        peak: Math.max(...xs),
        // on the way and past the end: neither where it was nor where it ends
        moving: frames.filter(
          (f) =>
            f.x !== null && Math.abs(f.x - from) > 1 && Math.abs(f.x - to) > 1,
        ),
      }
    }
    await kitBooks(page)
    const kit = await overshoot()
    await libraryWith(page, NINE)
    const product = await overshoot()
    expect(product.from).toBeCloseTo(kit.from, 0)
    expect(product.to).toBeCloseTo(kit.to, 0)
    expect(kit.to - kit.from).toBeGreaterThan(100)
    for (const run of [kit, product]) {
      expect(run.moving.length).toBeGreaterThan(1)
      // `--ease-spring` overshoots the end
      expect(run.peak).toBeGreaterThan(run.to + 1)
    }
  })
})

test.describe('M283 reduced motion: at once', () => {
  test.use({ reducedMotion: 'reduce' })

  test('Remove and Duplicate: no copy, no x between', async ({ page }) => {
    await libraryWith(page, NINE)
    const from = (await xOf(page, 'Iceland, ring road')).x
    const removed = await removeSampled(
      page,
      'Tyrol, March',
      'Iceland, ring road',
    )
    expect(removed.filter((f) => f.ghost !== null)).toHaveLength(0)
    expect(removed.at(-1)?.x).not.toBeCloseTo(from, 0)
    expect(between(removed, from, removed.at(-1)?.x ?? NaN)).toHaveLength(0)

    const was = (await xOf(page, 'Thailand, summer 2026')).x
    const copied = await duplicateSampled(
      page,
      'Japan, in the rain',
      'Thailand, summer 2026',
    )
    expect(copied.at(-1)?.x).not.toBeCloseTo(was, 0)
    expect(between(copied, was, copied.at(-1)?.x ?? NaN)).toHaveLength(0)
  })
})

test('M284 the last book removed: the yellow button has the focus in the frame A02 appears; Tab goes as in the kit', async ({
  page,
}) => {
  // the kit: its nine books removed, the focus on the yellow button, then Tab
  await kitBooks(page)
  for (let left = 9; left > 0; left--) {
    await grid(page)
      .getByRole('listitem')
      .first()
      .getByRole('button', { name: 'More' })
      .click()
    await page.getByRole('menuitem', { name: 'Remove…' }).click()
    await page
      .getByRole('alertdialog')
      .getByRole('button', { name: 'Remove book', exact: true })
      .click()
    await expect(page.getByRole('alertdialog')).toHaveCount(0)
  }
  const kitMain = page.getByRole('button', { name: 'Choose a photo folder…' })
  await expect(kitMain).toBeFocused()
  await page.keyboard.press('Tab')
  const kitNext = await page.evaluate(() =>
    document.activeElement?.textContent.trim(),
  )

  await libraryWith(page, [['Ruby', 210, 210]])
  const frames = await removeSampled(page, 'Ruby', 'Ruby')
  const shownAt = frames.findIndex((f) => f.main)
  expect(shownAt).toBeGreaterThan(-1)
  // focused in the frame it appears (or, at most, the next one)
  expect(frames.slice(shownAt, shownAt + 2).some((f) => f.focused)).toBeTruthy()
  const main = page.getByRole('button', { name: 'Choose a photo folder…' })
  await expect(main).toBeFocused()
  await page.keyboard.press('Tab')
  const next = await page.evaluate(() =>
    document.activeElement?.textContent.trim(),
  )
  expect(kitNext).toBeTruthy()
  expect(next).toBe(kitNext)
})

test('L7 Search: in, norway (NoMatch with the count), Esc clears', async ({
  page,
}) => {
  await libraryWith(page, NINE)
  const search = page.getByRole('searchbox', { name: 'Search books' })

  await search.fill('in')
  await page.mouse.move(1, 1)
  let product = await measure(page)
  const kitIn = await measureKit(page, 'Search')
  expect(product.titles?.map((t) => t.text)).toEqual(
    kitIn.titles?.map((t) => t.text),
  )
  expectParity(
    { titles: product.titles ?? [], covers: product.covers ?? [] },
    { titles: kitIn.titles ?? [], covers: kitIn.covers ?? [] },
  )

  await page.goto('/?ui=polka')
  await settled(page)
  await search.fill('norway')
  await expect(page.locator('.pk-nomatch')).toBeVisible()
  product = await measure(page)
  const kitNone = await measureKit(page, 'Search: no match')
  expect(product.nomatch?.[0]?.text).toContain('9 books')
  expectParity(
    { nomatch: product.nomatch ?? [], grid: product.grid ?? [] },
    { nomatch: kitNone.nomatch ?? [], grid: kitNone.grid ?? [] },
  )

  await page.goto('/?ui=polka')
  await settled(page)
  await search.fill('norway')
  await search.press('Escape')
  await expect(search).toHaveValue('')
  await expect(shown(page)).toHaveCount(9)
})

test('L8 Sort: three rows with a tick; Title puts Book 2 before Book 10', async ({
  page,
}) => {
  await libraryWith(page, NINE)
  await page.getByRole('button', { name: 'Sort: Last edited' }).click()
  const rows = page.getByRole('menuitemradio')
  await expect(rows).toHaveText(['Last edited', 'Title', 'Created'])
  await expect(rows.first()).toHaveAttribute('aria-checked', 'true')
  const product = await measure(page)
  const kit = await measureKit(page, 'Sort')
  expectParity(
    { menu: product.menu ?? [], rows: product.rows ?? [] },
    { menu: kit.menu ?? [], rows: kit.rows ?? [] },
  )

  await page.goto('/?ui=polka')
  await settled(page)
  await page.getByRole('button', { name: 'Sort: Last edited' }).click()
  await page.getByRole('menuitemradio', { name: 'Created' }).click()
  // `Created` keeps the product's key: the listing's order, reversed.
  const listed = await page.evaluate(async () => {
    const got = (await window.__photobooksProject?.listLibraryBooks()) as
      | { ok: true; value: readonly { title: string }[] }
      | { ok: false }
      | undefined
    return got?.ok ? got.value.map((b) => b.title) : []
  })
  await expect(shown(page)).toHaveText([...listed].reverse())

  await page.evaluate(async () => {
    await window.__photobooksProject?.seedHomeRecentsForTests(10)
  })
  await page.getByRole('button', { name: /^Sort: / }).click()
  await page.getByRole('menuitemradio', { name: 'Title' }).click()
  await expect(page.getByRole('button', { name: 'Sort: Title' })).toBeVisible()
  const titles = await shown(page).allTextContents()
  expect(titles.indexOf('Book 2')).toBeLessThan(titles.indexOf('Book 10'))
  expect(titles[0]).toBe('Book 1')
})

test('L9 Change folder → A02 with the toast and Switch back; pressed, the toast goes', async ({
  page,
}) => {
  await libraryWith(page, NINE, ['Polka', 'Albums'])

  await page.locator('.pk-foldername').click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toContainText(
    'Your 9 books stay in Polka, and nothing is moved or deleted.',
  )
  await dialog.getByRole('button', { name: 'Choose a folder…' }).click()
  await expect(
    page.getByRole('heading', { name: 'Books are kept in Albums' }),
  ).toBeVisible()
  const toast = toasts(page)
  await expect(toast).toContainText('Books are now kept in Albums')

  await toast.getByRole('button', { name: 'Switch back' }).click()
  await expect(page.getByRole('heading', { name: 'Your books' })).toBeVisible()
  await expect(shown(page)).toHaveCount(9)
  await expect(shown(page)).toHaveText(TITLES)
  await expect(toasts(page)).toHaveCount(0)
})

test('L10 Reading: a held listing draws the places, search, sort and New book off, aria-busy', async ({
  page,
}) => {
  await libraryWith(page, NINE)
  // The next read of a book's file never answers.
  await page.addInitScript(() => {
    window.__holdBooks = true
    const proto = FileSystemFileHandle.prototype
    const real = Object.getOwnPropertyDescriptor(proto, 'getFile')?.value as (
      this: FileSystemFileHandle,
    ) => Promise<File>
    Object.defineProperty(proto, 'getFile', {
      configurable: true,
      value(this: FileSystemFileHandle) {
        return window.__holdBooks && this.name === 'book.json'
          ? new Promise<File>(() => undefined)
          : real.call(this)
      },
    })
  })
  await page.reload()

  await expect(grid(page)).toHaveAttribute('aria-busy', 'true')
  // The first listing of this tab: five places 213 wide.
  await expect(page.locator('.pk-bookplace')).toHaveCount(5)
  await expect(
    page.getByRole('searchbox', { name: 'Search books' }),
  ).toBeDisabled()
  await expect(page.getByRole('button', { name: /^Sort: / })).toBeDisabled()
  await expect(page.getByRole('button', { name: 'New book…' })).toBeDisabled()
  await expect(page.locator('.pk-foldername')).toBeEnabled()
  const product = await measure(page)
  const kit = await measureKit(page, 'Reading')
  expectParity(
    { head: product.head ?? [], places: (product.places ?? []).slice(0, 5) },
    { head: kit.head ?? [], places: (kit.places ?? []).slice(0, 5) },
    { places: ['w'] },
  )
  for (const place of product.places ?? []) expect(place.w).toBe(213)
})

test('L11 widths 1280 … 390: the kit form, breaks at 1000/999 and 760/759, no sideways scroll', async ({
  page,
}) => {
  await libraryWith(page, NINE)
  const forms: Record<number, string> = {}
  for (const width of [1280, 1024, 1000, 999, 760, 759, 600, 390]) {
    await page.goto('/?ui=polka')
    await page.setViewportSize({ width, height: 900 })
    await settled(page)
    expect(await noSidewaysScroll(page), `${String(width)} sideways`).toBe(true)
    const product = await measure(page)
    const { head, search, sort, newBook, grid: g } = product
    forms[width] = JSON.stringify({ head, search, sort, newBook, g })
    const kit = await measureKit(page, 'Books')
    expectParity(product, kit, { root: ['x', 'y'] })
  }
  expect(forms[1000]).not.toBe(forms[999])
  expect(forms[760]).not.toBe(forms[759])
})

test('L12 23 books: the part under the bar scrolls, the bar stays, 48 px under the last row', async ({
  page,
}) => {
  await libraryWith(page, NINE)
  await page.evaluate(async () => {
    await window.__photobooksProject?.seedHomeRecentsForTests(23)
  })
  await expect(shown(page)).toHaveCount(23)
  await settled(page)

  const scroller = page.locator('.po-books-scroll')
  const bar = await page.locator('.pk-startbar').boundingBox()
  await scroller.evaluate((el) => {
    el.scrollTop = el.scrollHeight
  })
  const after = await page.locator('.pk-startbar').boundingBox()
  expect(after).toEqual(bar)
  const gap = await scroller.evaluate((el) => {
    const tiles = [...el.querySelectorAll('.pk-booktile')]
    const last = Math.max(...tiles.map((t) => t.getBoundingClientRect().bottom))
    return {
      scrolled: el.scrollTop,
      under: el.getBoundingClientRect().bottom - last,
    }
  })
  expect(gap.scrolled).toBeGreaterThan(0)
  expect(Math.abs(gap.under - 48)).toBeLessThanOrEqual(0.5)
  expect(
    await page.evaluate(() => [
      document.documentElement.scrollHeight <=
        document.documentElement.clientHeight,
      document.documentElement.scrollWidth <=
        document.documentElement.clientWidth,
    ]),
  ).toEqual([true, true])
})

test.describe('L13 covers', () => {
  test.beforeAll(() => {
    ensurePhotoFixtures()
  })

  /** A book from one photo with it on the front, the cloth `fill`. */
  async function photoBook(
    page: Page,
    name: string,
    path: string,
    leave = true,
  ) {
    const bytes = [...readFileSync(path)]
    await page.evaluate(
      async ({ name, bytes, leave }) => {
        // The session's test API (projectSession.ts); e2e's Window type
        // names only part of it.
        const api = window.__photobooksProject as unknown as
          | {
              makeBookFromFiles: (
                name: string,
                files: File[],
              ) => Promise<{ ok: boolean }>
              getBookStoreSnapshot: () => { book: { gallery: string[] } }
              dispatchBookOpForTests: (op: Record<string, unknown>) => void
              leaveEditorForLibrary: () => Promise<void>
            }
          | undefined
        if (!api) throw new Error('no test api')
        const file = new File([new Uint8Array(bytes)], `${name}.jpg`, {
          type: 'image/jpeg',
        })
        const made = await api.makeBookFromFiles(name, [file])
        if (!made.ok) throw new Error(JSON.stringify(made))
        const [assetId] = api.getBookStoreSnapshot().book.gallery
        if (assetId === undefined) throw new Error('no photo')
        api.dispatchBookOpForTests({ type: 'setCoverPhoto', assetId })
        api.dispatchBookOpForTests({
          type: 'setCoverStyle',
          patch: { backFill: '#2f4a3a' },
        })
        if (leave) await api.leaveEditorForLibrary()
      },
      { name, bytes, leave },
    )
  }

  /** Pictures in the derived cache (OPFS `photobooks-derived`). */
  const cachedPictures = (page: Page) =>
    page.evaluate(async () => {
      const root = await navigator.storage.getDirectory()
      const dir = await root.getDirectoryHandle('photobooks-derived', {
        create: true,
      })
      const names: string[] = []
      for await (const name of dir.keys()) names.push(name)
      return names.length
    })

  /** Removes the derived-cache pictures of `title`'s cover; how many it found
   *  (0 once none are there). */
  const dropPictures = (page: Page, title: string) =>
    page.evaluate(async (title) => {
      const api = window.__photobooksProject as unknown as
        | {
            listLibraryBooks: () => Promise<
              | { ok: true; value: { title: string; coverCacheKey?: string }[] }
              | { ok: false }
            >
          }
        | undefined
      const listed = await api?.listLibraryBooks()
      if (!listed?.ok) throw new Error('no listing')
      const key = listed.value.find((b) => b.title === title)?.coverCacheKey
      if (key === undefined) throw new Error(`no cover key for ${title}`)
      const root = await navigator.storage.getDirectory()
      const dir = await root.getDirectoryHandle('photobooks-derived', {
        create: true,
      })
      const names: string[] = []
      for await (const name of dir.keys()) {
        if (name.startsWith(`${key}_`)) names.push(name)
      }
      for (const name of names) await dir.removeEntry(name)
      return names.length
    }, title)

  const cover = (page: Page, title: string) =>
    page.getByRole('button', { name: `Open ${title}` })
  /** The paint of a cover's lower half (under the title). */
  const lower = async (page: Page, title: string) => {
    const box = await cover(page, title).boundingBox()
    const [rgba] = await pixelsAt(cover(page, title), [
      { x: (box?.width ?? 0) / 2, y: (box?.height ?? 0) * 0.75 },
    ])
    return rgba?.slice(0, 3)
  }

  test('L13 a photo, none, and a file gone; a Cyrillic title in Inter Variable', async ({
    page,
  }) => {
    test.setTimeout(180_000)
    // A photo: the old editor (the only painter of cached covers until the
    // editor is rebuilt) draws `Lake` once into the derived cache.
    await stubPicker(page, ['Polka'])
    await noRemote(page)
    await page.goto('/')
    await waitForProjectApi(page, 'chooseLibraryFolder')
    // the start's own restore is over before the folder is chosen
    await expect
      .poll(() =>
        page.evaluate(() => {
          const api = window.__photobooksProject as
            { getSnapshot?: () => unknown } | undefined
          const s = api?.getSnapshot?.() as
            { restorePending?: boolean; actionBusy?: boolean } | undefined
          return s !== undefined && s.restorePending !== true && !s.actionBusy
        }),
      )
      .toBe(true)
    await page.evaluate(async () => {
      const chosen = await window.__photobooksProject?.chooseLibraryFolder()
      if (!chosen?.ok) throw new Error(`no library: ${JSON.stringify(chosen)}`)
    })
    await photoBook(page, 'Lake', photoFixturePaths.metaLake, false)
    await expect
      .poll(() => cachedPictures(page), { timeout: 60_000 })
      .toBeGreaterThan(0)
    await page.evaluate(async () => {
      await window.__photobooksProject?.leaveEditorForLibrary()
    })

    await page.goto('/?ui=polka')
    await expect(cover(page, 'Lake')).toBeVisible()
    // A picture that cannot be made (no file cached for its photo).
    await photoBook(page, 'Hill', photoFixturePaths.metaHill)
    await page.evaluate(async () => {
      const api = window.__photobooksProject
      if (!api) throw new Error('no test api')
      const made = await api.createBookInLibrary('Без фото', {
        trim: { widthMm: 210, heightMm: 280 },
      })
      if (!made.ok) throw new Error(made.code)
      api.dispatchBookOpForTests({
        type: 'setCoverStyle',
        patch: { titleFont: 'sans', backFill: '#e8e2d6' },
      })
      await api.leaveEditorForLibrary()
    })
    // The file gone for certain: Hill's pictures leave the derived cache
    // (`<key>_<preset>`), until none come back, then Start reads it again.
    let quiet = 0
    await expect
      .poll(
        async () => {
          quiet = (await dropPictures(page, 'Hill')) === 0 ? quiet + 1 : 0
          return quiet
        },
        { intervals: [500], timeout: 30_000 },
      )
      .toBeGreaterThanOrEqual(4)
    await page.goto('/?ui=polka')
    await settled(page)

    // The tile is the cover's kit face (P35c): Photo all over with a photo.
    const lake = cover(page, 'Lake').locator('.pk-cover')
    await expect(lake).toHaveAttribute('data-design', 'A')
    await expect(lake.locator('img')).toHaveAttribute('data-pic', 'there', {
      timeout: 30_000,
    })
    expect(await lower(page, 'Lake')).not.toEqual([0x2f, 0x4a, 0x3a])

    // Gone: the photo's place shows its ground under the title, no toast.
    const hill = cover(page, 'Hill').locator('.pk-cover')
    await expect(hill).toHaveAttribute('data-design', 'A')
    await expect(hill.locator('img')).toHaveCount(0)
    await expect(hill.locator('.pk-cover-title')).toHaveText('Hill')
    await expect(toasts(page)).toHaveCount(0)

    // None: Type only on the cloth; the title in the book's sans with Cyrillic.
    await expect(cover(page, 'Без фото').locator('.pk-cover')).toHaveAttribute(
      'data-design',
      'C',
    )
    const cloth = await lower(page, 'Без фото')
    // the kit's weave lies over the cloth: within a few levels of it
    ;[0xe8, 0xe2, 0xd6].forEach((v, i) => {
      expect(Math.abs((cloth?.[i] ?? 0) - v)).toBeLessThanOrEqual(6)
    })
    const title = cover(page, 'Без фото').locator('.pk-cover-title')
    // Type only sets the title one line per span
    await expect(title).toHaveText(/^Без\s*фото$/)
    const face = await title.evaluate(async (el) => {
      const cs = getComputedStyle(el)
      await document.fonts.load(`${cs.fontSize} "Inter Variable"`, 'Без фото')
      return {
        family: cs.fontFamily,
        ready: document.fonts.check(
          `${cs.fontSize} "Inter Variable"`,
          'Без фото',
        ),
      }
    })
    expect(face.family.startsWith('"Inter Variable"')).toBe(true)
    expect(face.ready).toBe(true)
    // Square-ish proportions from the page: 210 × 280 is 120 wide at 160.
    const box = await cover(page, 'Без фото').boundingBox()
    expect(box?.width).toBe(120)
    expect(box?.height).toBe(160)
  })
})
