import type { Locator, Page } from '@playwright/test'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'

// The new kit's masters, Designer parity round 82 (stage rd-masters; M254–M256; Spec rd-masters 134–138).
// M254: the tag's menu (and a carried master, the same `choose`) takes the spread's standing master toast away at
// once on the next master change of the spread, its `Undo` with it (M253's rule, as the inspector's select does).
// M255: a kept guide stands for no master's guide: back on A, A's guide is drawn at 14 mm, locked, beside the kept
// one, which still moves. M256: the kept head `Master changed from the inspector` opens with is built as one kept
// live: 166.58 wide, W 88.3 (the Thailand book's title in the head).

const NEXT = '/uikit/next/'
const KEPT = 'Pages 7–8 use master B. 2 changed items stay as the spread’s own'
const LIST = 'The list, a row under the pointer'
const ON_B = 'Master changed from the inspector'
const MOVED = "A master's guide moved"
const GUIDE = 'master-across'

test.use({ viewport: { width: 1440, height: 900 } })

async function open(page: Page, feature: string, scenario: string) {
  await page.goto(
    `${NEXT}#/full/${feature}?scenario=${encodeURIComponent(scenario)}`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

async function box(el: Locator) {
  const b = await el.boundingBox()
  expect(b).not.toBeNull()
  return b ?? { x: 0, y: 0, width: 0, height: 0 }
}

const near = (got: number, want: number, by = 0.5) => {
  expect(
    Math.abs(got - want),
    `${String(got)} vs ${String(want)}`,
  ).toBeLessThanOrEqual(by)
}

const toasts = (page: Page) => page.locator('.pk-toast:not([data-exiting])')

// ---- M254: the tag's menu

const tag = (page: Page, pages: string) =>
  page.locator(`.pk-fp-grid .pk-mtag[aria-label^="Master of pages ${pages}:"]`)

/** Picks a master from the spread's tag menu, then counts frames until no toast says `words` (0: the frame of the
 *  click already shows none). */
async function pickAndCountFrames(page: Page, name: string, words: string) {
  const item = page.getByRole('menu').getByRole('menuitem', { name })
  await expect(item).toBeVisible()
  const counter = page.evaluate(
    (w) =>
      new Promise<number>((done) => {
        let frames = 0
        const gone = () =>
          ![...document.querySelectorAll('.pk-toast:not([data-exiting])')].some(
            (t) => t.textContent.includes(w),
          )
        const tick = () => {
          if (gone() || frames > 30) {
            done(frames)
            return
          }
          frames++
          requestAnimationFrame(tick)
        }
        // starts on the click: the menu item's press commits the pick
        document.addEventListener('click', () => requestAnimationFrame(tick), {
          once: true,
          capture: true,
        })
      }),
    words,
  )
  await item.click()
  return counter
}

test('M254 Tag menu: B then A from the same tag takes B’s toast and its Undo away at once', async ({
  page,
}) => {
  await open(page, 'master-tag', 'Tag menu')
  const t = tag(page, '7–8')
  await expect(page.getByRole('menu')).toBeVisible()
  await page
    .getByRole('menu')
    .getByRole('menuitem', { name: 'B Chapter opener' })
    .click()
  await expect(t).toHaveText('B')
  await expect(toasts(page)).toContainText(KEPT)

  await t.click()
  const frames = await pickAndCountFrames(page, 'A Default', 'use master B')
  expect(frames).toBeLessThanOrEqual(1)
  await expect(t).toHaveAttribute(
    'aria-label',
    'Master of pages 7–8: A Default',
  )
  await expect(toasts(page).filter({ hasText: 'use master B' })).toHaveCount(0)
  await expect(
    page.locator('.pk-toast').getByRole('button', { name: 'Undo' }),
  ).toHaveCount(0)
  // 1.5 s later (the parity walk's second look): still none
  await page.evaluate(() => new Promise((done) => setTimeout(done, 1500)))
  await expect(toasts(page)).toHaveCount(0)
  await expect(t).toHaveText('A')
})

test('M254 Another master, changed items kept: A from the tag takes the standing B toast away at once', async ({
  page,
}) => {
  await open(page, 'master-tag', 'Another master, changed items kept')
  const t = tag(page, '7–8')
  await expect(t).toHaveText('B')
  await expect(toasts(page)).toContainText(KEPT)

  await t.click()
  const frames = await pickAndCountFrames(page, 'A Default', 'use master B')
  expect(frames).toBeLessThanOrEqual(1)
  await expect(t).toHaveText('A')
  await expect(
    page.locator('.pk-toast').getByRole('button', { name: 'Undo' }),
  ).toHaveCount(0)
  // 1.5 s later (the parity walk's second look): still none
  await page.evaluate(() => new Promise((done) => setTimeout(done, 1500)))
  await expect(toasts(page)).toHaveCount(0)
})

// ---- M255: the kept guide

const panel = (page: Page) =>
  page.getByRole('complementary', { name: 'Inspector' })
const paper = (page: Page) => page.locator('.pk-design-paper')
const select = (page: Page) => panel(page).locator('.pk-select-btn')
async function take(page: Page, name: RegExp | string) {
  await select(page).click()
  await page.getByRole('option', { name }).click()
}
const masterGuide = (page: Page) =>
  page.locator(`.pk-guide[data-guide="${GUIDE}"]`)
const keptGuide = (page: Page) =>
  page.locator(`.pk-guide[data-guide^="${GUIDE}-kept-"]`)

/** The guide's 1 px line from the paper's top (its 7 px strip, the line 3 px in). */
async function lineY(page: Page, g: Locator) {
  const p = await box(paper(page))
  const b = await box(g)
  return b.y + 3.5 - p.y
}

/** What the page shows topmost on the guide's line in the left page's outer margin, 6 mm in (white paper). */
async function topGuideAt(page: Page, g: Locator) {
  const p = await box(paper(page))
  const b = await box(g)
  const at = { x: Math.round(p.x + (6 / 560) * p.width), y: b.y + 3.5 }
  const top = await page.evaluate(
    ([x, y]) =>
      document
        .elementFromPoint(x, y)
        ?.closest('.pk-guide')
        ?.getAttribute('data-guide') ?? null,
    [at.x, at.y] as const,
  )
  return { at, top }
}

test('M255 B then A again: A’s guide is drawn at 14 mm, locked, beside the kept guide, which still moves', async ({
  page,
}) => {
  await open(page, 'master-items', MOVED)
  const was = await lineY(page, masterGuide(page))
  near(was, 45.76, 1)
  await take(page, 'B Chapter opener')
  await expect(select(page)).toContainText('B Chapter opener')
  await take(page, /^A\s/)
  await expect(select(page)).toContainText('A Default')

  // the kept guide where the spread put it, the spread's own (it moves); A's at 14 mm, locked
  await expect(keptGuide(page)).toHaveCount(1)
  await expect(keptGuide(page)).not.toHaveAttribute('data-locked', '')
  near(await lineY(page, keptGuide(page)), was)
  await expect(masterGuide(page)).toHaveCount(1)
  await expect(masterGuide(page)).toHaveAttribute('data-locked', '')
  const a = await lineY(page, masterGuide(page))
  near(a, 26.9, 1)

  // painted: A's guide is hit on its line and its cyan reaches the paper there
  const { at, top } = await topGuideAt(page, masterGuide(page))
  expect(top).toBe(GUIDE)
  const p = await box(paper(page))
  const rows = await pixelsAt(
    paper(page),
    [-2, -1, 0, 1, 2].map((dy) => ({ x: at.x - p.x, y: at.y - p.y + dy })),
  )
  // some row carries the cyan line (blue well over red), white paper otherwise
  expect(rows.some(([r = 0, , b = 0]) => b - r > 60)).toBe(true)

  // A's guide does not move on a drag (rd-frame's `Guide locked`)
  await page.mouse.move(at.x, at.y)
  await page.mouse.down()
  await page.mouse.move(at.x, at.y + 10, { steps: 2 })
  await page.mouse.move(at.x, at.y + 30, { steps: 4 })
  await page.mouse.up()
  near(await lineY(page, masterGuide(page)), a)
  await expect(page.locator('.pk-table-status')).toContainText('Guide locked')

  // the kept guide moves by a drag
  const k = await topGuideAt(page, keptGuide(page))
  expect(k.top).toMatch(/^master-across-kept-/)
  await page.mouse.move(k.at.x, k.at.y)
  await page.mouse.down()
  await page.mouse.move(k.at.x, k.at.y + 10, { steps: 2 })
  await page.mouse.move(k.at.x, k.at.y + 30, { steps: 4 })
  await page.mouse.up()
  near(await lineY(page, keptGuide(page)), was + 30, 1)
  near(await lineY(page, masterGuide(page)), a)
})

// ---- M256: the scenario's kept head

const keptHead = (page: Page) =>
  paper(page)
    .locator('.pk-master-text[data-kept]')
    .filter({ hasText: 'Thailand' })
const field = (page: Page, name: string) =>
  panel(page).getByRole('textbox', { name, exact: true })

async function keptHeadOnPaper(page: Page) {
  const p = await box(paper(page))
  const b = await box(keptHead(page))
  await keptHead(page).click()
  await expect(keptHead(page)).toHaveAttribute('data-picked', '')
  return {
    x: b.x - p.x,
    y: b.y - p.y,
    width: b.width,
    height: b.height,
    w: await field(page, 'W').inputValue(),
  }
}

test('M256 the scenario’s kept head is built as one kept live: 166.58 × 16.24 at 188.55, 9.52, W 88.3', async ({
  page,
}) => {
  await open(page, 'master-items', ON_B)
  await expect(keptHead(page)).toHaveCount(1)
  const seeded = await keptHeadOnPaper(page)
  near(seeded.x, 188.55)
  near(seeded.y, 9.52)
  // the book's title `Thailand, summer 2026` in the head's type (the run's own measure)
  near(seeded.width, 166.58)
  near(seeded.height, 16.24)
  expect(seeded.w).toBe('88.3')

  await open(page, 'master-items', LIST)
  await take(page, 'B Chapter opener')
  await expect(keptHead(page)).toHaveCount(1)
  const live = await keptHeadOnPaper(page)
  near(live.width, seeded.width, 0.05)
  near(live.x, seeded.x, 0.05)
  expect(live.w).toBe(seeded.w)
})
