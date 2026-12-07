import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'

// The new kit's cut shop names (redesign stage rd-settings, round 58, Must M194): Designer spec `rd-settings` 4.1
// "long values". A name cut at its end has the whole name in the kit `Tooltip` (placement bottom, offset 8) once
// the pointer rests on it, and no native `title`; a name that fits has none. The card head and the rows of the
// shop lists.

const NEXT = '/uikit/next/'
// longer than the card head (322 at 16 px) and the list row (394 at 14 px)
const LONG =
  'Generic copy for the large square books on matte paper, printed and bound in Leipzig'

test.use({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' })

async function open(page: Page, scenario: string) {
  await page.goto(
    `${NEXT}#/full/settings-print-shops?scenario=${encodeURIComponent(scenario)}`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  await expect(page.locator('.pk-set')).toBeVisible()
}

const card = (page: Page) => page.locator('.pk-set-sheet')
const cardName = (page: Page) => card(page).locator('.pk-shop-name')
const rowName = (page: Page, list: string, name: string) =>
  page
    .getByRole('grid', { name: list })
    .getByRole('row', { name })
    .locator('.pk-li-name')
const tip = (page: Page) => page.getByRole('tooltip')

const isCut = (loc: Locator) =>
  loc.evaluate((el) => el.scrollWidth > el.clientWidth)

/** No tooltip opens after the kit's delay (300 ms) and more. */
async function expectNoTip(page: Page, words: Locator) {
  await page.mouse.move(0, 0)
  await expect(tip(page)).toHaveCount(0)
  await words.hover()
  // past the tooltip's 300 ms delay
  await page.evaluate(() => new Promise((r) => setTimeout(r, 700)))
  await expect(tip(page)).toHaveCount(0)
}

/** One tooltip with the whole name, 8 px (±1) under the words, painted on top at its centre. */
async function expectTip(page: Page, words: Locator, name: string) {
  await page.mouse.move(0, 0)
  await expect(tip(page)).toHaveCount(0)
  await words.hover()
  await expect(tip(page)).toHaveCount(1)
  await expect(tip(page)).toHaveText(name)
  const w = await words.boundingBox()
  const t = await tip(page).boundingBox()
  if (w === null || t === null) throw new Error('no box')
  expect(Math.abs(t.y - (w.y + w.height) - 8)).toBeLessThanOrEqual(1)
  // paint: the tooltip is the top layer at its own centre (hit-tested as paintProbe's topAt does: the tooltip takes
  // no pointer)
  expect(
    await tip(page).evaluate((el) => {
      const r = el.getBoundingClientRect()
      const css = document.head.appendChild(document.createElement('style'))
      css.textContent = '* { pointer-events: auto !important }'
      const top = document.elementsFromPoint(
        r.x + r.width / 2,
        r.y + r.height / 2,
      )[0]
      css.remove()
      return top !== undefined && el.contains(top)
        ? 'tooltip'
        : (top?.outerHTML.slice(0, 120) ?? 'nothing')
    }),
  ).toBe('tooltip')
}

/** The ring's corners, left out of the paint check: the outline rounds at radius 2 + offset 2 + width 2. */
const C = 6

/** The ring of a focused CutText: its box (the words grown by offset 2 + width 2) and, from one clipped screenshot,
 *  the share of ink pixels along the middle of each side (corners left out). */
async function ring(words: Locator) {
  const page = words.page()
  const b = await words.boundingBox()
  if (b === null) throw new Error('no box')
  const r = { x: b.x - 4, y: b.y - 4, w: b.width + 8, h: b.height + 8 }
  const clip = {
    x: Math.floor(r.x) - 2,
    y: Math.floor(r.y) - 2,
    width: Math.ceil(r.w) + 4,
    height: Math.ceil(r.h) + 4,
  }
  // the middle of the 2 px line on each side, page px
  const mid = { l: r.x + 1, t: r.y + 1, r: r.x + r.w - 1, b: r.y + r.h - 1 }
  const along = (from: number, to: number) =>
    Array.from(
      { length: Math.max(0, Math.floor(to - from)) },
      (_, i) => from + i + 0.5,
    )
  const sides = {
    top: along(r.x + C, r.x + r.w - C).map((x) => ({ x, y: mid.t })),
    bottom: along(r.x + C, r.x + r.w - C).map((x) => ({ x, y: mid.b })),
    left: along(r.y + C, r.y + r.h - C).map((y) => ({ x: mid.l, y })),
    right: along(r.y + C, r.y + r.h - C).map((y) => ({ x: mid.r, y })),
  }
  const png = (await page.screenshot({ clip, scale: 'css' })).toString('base64')
  const ink = await page.evaluate(
    async ({ png, sides, ox, oy }) => {
      const bytes = Uint8Array.from(atob(png), (c) => c.charCodeAt(0))
      const img = await createImageBitmap(new Blob([bytes]))
      const ctx = new OffscreenCanvas(img.width, img.height).getContext('2d')
      if (ctx === null) throw new Error('no 2d context')
      ctx.drawImage(img, 0, 0)
      const { data, width } = ctx.getImageData(0, 0, img.width, img.height)
      const rgb = ({ x, y }: { x: number; y: number }) => {
        const i = (Math.floor(y - oy) * width + Math.floor(x - ox)) * 4
        return [...data.subarray(i, i + 3)]
      }
      // --ink is rgb(18, 19, 17)
      const isInk = (p: { x: number; y: number }) =>
        rgb(p).every((v, k) => Math.abs(v - ([18, 19, 17][k] ?? 0)) <= 24)
      return Object.fromEntries(
        Object.entries(sides).map(([k, pts]) => [
          k,
          {
            share: pts.length === 0 ? 0 : pts.filter(isInk).length / pts.length,
            // the first few pixels off ink, for the message
            off: pts
              .filter((p) => !isInk(p))
              .slice(0, 5)
              .map((p) => `${String(p.x)},${String(p.y)}=${rgb(p).join(' ')}`),
          },
        ]),
      )
    },
    { png, sides, ox: clip.x, oy: clip.y },
  )
  return { box: r, ink }
}

async function expectRing(words: Locator) {
  await expect(words).toBeFocused()
  expect(await words.evaluate((el) => el.matches(':focus-visible'))).toBe(true)
  const { box, ink } = await ring(words)
  for (const side of ['top', 'right', 'bottom', 'left'])
    expect(
      ink[side]?.share,
      `ink on the ring's ${side}; off: ${ink[side]?.off.join(', ') ?? ''}`,
    ).toBeGreaterThanOrEqual(0.9)
  return box
}

test('M198 a cut name focused from the keyboard shows the whole 2 px ink ring: the card head and a setup step', async ({
  page,
}) => {
  await open(page, 'A shop of your own')
  const head = cardName(page)
  await card(page)
    .getByRole('button', { name: 'Rename, Duplicate, Delete…' })
    .click()
  await page.getByRole('menuitem', { name: 'Rename' }).click()
  const field = card(page).getByRole('textbox', { name: 'Name', exact: true })
  await field.fill(LONG)
  await field.press('Enter')
  await expect(head).toHaveText(LONG)

  // Enter left focus on the "…"; the cut words are the stop before it
  const words = head.locator('.pk-shop-name-text')
  await expect(words).toHaveAttribute('tabindex', '0')
  await page.keyboard.press('Shift+Tab')
  const box = await expectRing(words)
  // the folder name's ring here: 864,146 → 1194,173.19, 4 px before the "…" at 1198
  expect(Math.abs(box.x - 864)).toBeLessThanOrEqual(1)
  expect(Math.abs(box.y - 146)).toBeLessThanOrEqual(1)
  expect(Math.abs(box.x + box.w - 1194)).toBeLessThanOrEqual(1)
  expect(Math.abs(box.y + box.h - 173.19)).toBeLessThanOrEqual(1)
  const dots = await card(page)
    .getByRole('button', { name: 'Rename, Duplicate, Delete…' })
    .boundingBox()
  expect(dots?.x).toBeCloseTo(1198, 0)
  // M194 stays: the focus opens the whole name under it, no title
  await expect(tip(page)).toHaveText(LONG)
  await expect(head.locator('[title]')).toHaveCount(0)

  // a setup step's result, cut in a narrow window: the same ring
  await page.setViewportSize({ width: 360, height: 900 })
  await page.goto(
    `${NEXT}#/full/settings-hosting-setup?scenario=${encodeURIComponent('Choose the address')}`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  const result = page.locator('.pk-set-step-r').first()
  await expect(result).toHaveAttribute('tabindex', '0')
  expect(await isCut(result)).toBe(true)
  // a key first, so the focus that follows is a keyboard one (:focus-visible)
  await page.keyboard.press('Shift')
  await result.focus()
  await expectRing(result)
})

test('M194 a cut shop name has the whole name in the kit tooltip under it, no title; a name that fits has none', async ({
  page,
}) => {
  await open(page, 'A shop of your own')
  const head = cardName(page)
  const own = rowName(page, 'Your print shops', 'Generic copy')
  const lulu = rowName(page, 'Built-in print shops', 'Lulu Photo book')

  // names that fit: no tooltip, no title
  await expect(head).toHaveText('Generic copy')
  expect(await isCut(head.locator('.pk-shop-name-text'))).toBe(false)
  await expectNoTip(page, head)
  await expectNoTip(page, own)
  await expectNoTip(page, lulu)

  // a long name, kept from the card's Rename
  await card(page)
    .getByRole('button', { name: 'Rename, Duplicate, Delete…' })
    .click()
  await page.getByRole('menuitem', { name: 'Rename' }).click()
  const field = card(page).getByRole('textbox', { name: 'Name', exact: true })
  await field.fill(LONG)
  await field.press('Enter')
  await expect(head).toHaveText(LONG)
  // Enter hands focus back to the "…", whose own tooltip opens on focus: leave it
  await page.evaluate(() => {
    if (document.activeElement instanceof HTMLElement)
      document.activeElement.blur()
  })

  // the card head: cut with an ellipsis, the whole name in the tooltip
  const headWords = head.locator('.pk-shop-name-text')
  expect(
    await headWords.evaluate((el) => [
      el.scrollWidth > el.clientWidth,
      getComputedStyle(el).textOverflow,
    ]),
  ).toEqual([true, 'ellipsis'])
  await expectTip(page, headWords, LONG)

  // the row of `Your print shops`: the same
  const longRow = rowName(page, 'Your print shops', LONG)
  expect(await isCut(longRow)).toBe(true)
  await expectTip(page, longRow, LONG)

  // the built-in row still fits
  await expectNoTip(page, lulu)

  // no native title on any shop name
  await expect(
    page.locator(
      '.pk-shop-name[title], .pk-shop-name [title], .pk-shops-list .pk-li-name[title]',
    ),
  ).toHaveCount(0)
})
