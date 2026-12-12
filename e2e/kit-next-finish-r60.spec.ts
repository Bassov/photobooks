import type { Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'

// The new kit's Finish sheet, round 60 (redesign stage rd-finish, Designer parity p3): M196 the facts line under the
// book when it does not fit its side. The line keeps 16 clear to each edge of the side, the last fact (the shop's
// name) is cut with an ellipsis and carries the whole name as its tooltip only when cut, and the book never moves
// or changes size for the line. Boxes relative to the book's side (`.pk-finish-book`), ≤ 0.5 px.

const NEXT = '/uikit/next/'
const LONG = 'Lindqvist & Søderberg Fine Art Book Printers of Gothenburg'

test.use({ reducedMotion: 'reduce' })

async function open(page: Page, scenario: string) {
  await page.goto(
    `${NEXT}#/full/finish-sheet?scenario=${encodeURIComponent(scenario)}`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  await expect(page.locator('.pk-finish-book-facts')).toBeVisible()
}

const shop = (page: Page) => page.locator('.pk-finish-book-shop')

/** The side's size, the book's box, the facts line's box and its text (first span's left, last span's right),
 *  each relative to the side; and the shop's name: its overflow, whether it is cut, whether it takes focus. */
const measure = (page: Page) =>
  page.locator('.pk-finish-book').evaluate((side) => {
    const o = side.getBoundingClientRect()
    const at = (el: Element) => {
      const r = el.getBoundingClientRect()
      return { x: r.x - o.x, y: r.y - o.y, width: r.width, height: r.height }
    }
    const q = (sel: string) => {
      const el = side.querySelector(sel)
      if (el === null) throw new Error(`no ${sel}`)
      return el
    }
    const facts = q('.pk-finish-book-facts')
    const spans = [...facts.children]
    const first = spans.at(0)
    const last = spans.at(-1)
    if (!first || !last) throw new Error('no facts')
    const name = q('.pk-finish-book-shop') as HTMLElement
    return {
      side: { width: o.width, height: o.height },
      cover: at(q('.pk-finish-book-cover')),
      facts: at(facts),
      text: { left: at(first).x, right: at(last).x + at(last).width },
      name: {
        overflow: getComputedStyle(name).textOverflow,
        cut: name.scrollWidth > name.clientWidth,
        focusable: name.tabIndex >= 0,
        last: name === last,
      },
    }
  })

interface Box {
  x: number
  y: number
  width: number
  height: number
}
function expectNear(got: Partial<Box>, want: Partial<Box>, what: string) {
  for (const [k, v] of Object.entries(want) as [keyof Box, number][])
    expect(
      Math.abs((got[k] ?? NaN) - v),
      `${what} ${k} = ${String(got[k])}, want ${String(v)}`,
    ).toBeLessThanOrEqual(0.5)
}

/** The tooltip after the pointer rests on the shop's name (RAC needs a pointer move for hover modality). */
async function hoverName(page: Page) {
  await page.mouse.move(0, 0)
  await shop(page).hover()
}

/** What paints at a point of the side (x, y relative to it): the classes of the elements under it. */
const paintedAt = (page: Page, x: number, y: number) =>
  page.locator('.pk-finish-book').evaluate(
    (side, [px, py]) => {
      const o = side.getBoundingClientRect()
      return document
        .elementsFromPoint(o.x + px, o.y + py)
        .flatMap((el) => [...el.classList])
    },
    [x, y] as const,
  )

for (const [width, height] of [
  [1440, 900],
  [912, 768],
] as const)
  test.describe(`rd-finish r60 M196 at ${String(width)} × ${String(height)}`, () => {
    test.use({ viewport: { width, height } })

    test('Long shop name: the book stays, the line 16 clear, the name cut with its tooltip', async ({
      page,
    }) => {
      await open(page, 'At rest')
      const rest = await measure(page)
      await open(page, 'Long shop name')
      const long = await measure(page)

      // the book: x 50 in its side, the default scenario's size
      expectNear(long.cover, { ...rest.cover, x: 50 }, 'book')
      // the line: 16 clear to each edge of the side, on the default's line
      expectNear(
        long.facts,
        { x: 16, width: long.side.width - 32, y: rest.facts.y },
        'facts',
      )
      expect(long.name).toEqual({
        overflow: 'ellipsis',
        cut: true,
        focusable: true,
        last: true,
      })
      await expect(shop(page)).toHaveText(LONG)

      // paint: the book's both edges are the book (nothing clipped), the side's last 16 px are not the line
      const midY = long.cover.y + long.cover.height / 2
      for (const x of [long.cover.x + 2, long.cover.x + long.cover.width - 2])
        expect(await paintedAt(page, x, midY)).toContain('pk-finish-book-cover')
      const lineY = long.facts.y + long.facts.height / 2
      for (const x of [8, long.side.width - 8])
        expect(await paintedAt(page, x, lineY)).not.toContain(
          'pk-finish-book-shop',
        )
      expect(await paintedAt(page, long.side.width - 20, lineY)).toContain(
        'pk-finish-book-shop',
      )

      await hoverName(page)
      await expect(page.getByRole('tooltip')).toHaveText(LONG)
    })
  })

test.describe('rd-finish r60 M196: the default line', () => {
  // before round 60, measured on main: the book's box and the line's text (left / right) in the side
  const BEFORE = [
    {
      width: 1440,
      height: 900,
      cover: { x: 50, y: 174.75, width: 300, height: 225 },
      // `110 pages` (the sample, Designer Spec rd-demo-book 4) is 1 px wider than round 60's `26 pages`
      text: [79.5, 320.5],
      y: 433.75,
      cut: false,
    },
    {
      width: 1024,
      height: 768,
      cover: { x: 50, y: 192.75, width: 252, height: 189 },
      text: [55.5, 296.5],
      y: 415.75,
      cut: false,
    },
    {
      width: 944,
      height: 768,
      cover: { x: 50, y: 222.75, width: 172, height: 129 },
      text: [16, 256],
      y: 385.75,
      // the line is 241 wide in a side of 240 less 32: the shop's name gives way by 1 px, cut, with its tooltip
      cut: true,
    },
  ] as const

  for (const b of BEFORE)
    test(`at ${String(b.width)}: unchanged, the name whole and with no tooltip`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: b.width, height: b.height })
      await open(page, 'At rest')
      const m = await measure(page)
      expectNear(m.cover, b.cover, 'book')
      expectNear(
        {
          x: m.text.left,
          width: m.text.right - m.text.left,
          y: m.facts.y,
          height: m.facts.height,
        },
        { x: b.text[0], width: b.text[1] - b.text[0], y: b.y, height: 11.5 },
        'facts text',
      )
      expect(m.name).toEqual({
        overflow: 'ellipsis',
        cut: b.cut,
        focusable: b.cut,
        last: true,
      })
      await expect(shop(page)).toHaveText('Generic print shop')
      // a whole name is plain text (CutText): no tooltip trigger, so resting on it opens none; a cut one has it
      expect(
        b.cut || (await shop(page).getAttribute('aria-describedby')) === null,
      ).toBe(true)
      await hoverName(page)
      await expect(page.getByRole('tooltip')).toHaveCount(b.cut ? 1 : 0)
    })

  test('at 912: the line stands 16 / 16', async ({ page }) => {
    await page.setViewportSize({ width: 912, height: 768 })
    await open(page, 'At rest')
    const m = await measure(page)
    expectNear(m.facts, { x: 16, width: m.side.width - 32 }, 'facts')
    expectNear(m.cover, { x: 50, width: 140 }, 'book')
  })
})
