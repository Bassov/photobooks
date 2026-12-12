import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'

// Designer spec rd-design 4.5 on `#/demo` of the new kit: a frame moved up or down catches the margins, the rows and
// the other frames' edges within 6 px, as moving sideways catches the columns (roadmap demo-snap-axis).

const NEXT = '/uikit/next/'
const SPREAD_MM = { w: 560, h: 210 }
/** Pages 7–8: 18 mm top margin. */
const TOP_MM = 18

test.use({ viewport: { width: 1440, height: 900 } })

const frame = (page: Page, id: string) =>
  page.locator(`.pk-design-over [data-frame="${id}"]`)
const paper = (page: Page) => page.locator('.pk-design-paper')
const label = (page: Page) => page.locator('.pk-snap-label')
const line = (page: Page) => page.locator('.pk-snap-line')

async function boxOf(loc: Locator) {
  const b = await loc.boundingBox()
  expect(b).not.toBeNull()
  return b ?? { x: 0, y: 0, width: 0, height: 0 }
}

/** The lying snap lines' tops, in client px. */
const lyingAt = (page: Page) =>
  line(page).evaluateAll((ls) =>
    ls
      .map((l) => l.getBoundingClientRect())
      .filter((r) => r.width > r.height)
      .map((r) => r.y),
  )

let errors: string[] = []

test.beforeEach(({ page }) => {
  errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    errors.push(...(m.type() === 'error' ? [m.text()] : []))
  })
})

test.afterEach(() => {
  expect(errors).toEqual([])
})

test('Design: a frame moved back up to 2 px under the top margin lands on it, its x kept, the lying snap line on the margin', async ({
  page,
}) => {
  await page.goto(`${NEXT}#/demo?scenario=Design&still=1`)
  await expect(paper(page)).toHaveAttribute('aria-label', 'Pages 7–8')
  const sheet = await boxOf(paper(page))
  const margin = sheet.y + (TOP_MM / SPREAD_MM.h) * sheet.height
  // the grid draws its margin box there
  expect(
    Math.abs((await boxOf(page.locator('.pk-grid-margin').first())).y - margin),
  ).toBeLessThanOrEqual(0.5)

  // R2 (Spec rd-demo-book §4): the Thailand book has no Title on 7–8, so the spec draws one as the earlier book had
  // it: the Text tool dragged from page 7's margin box corner to row 1's end, 200 px wide (one row tall, on the top
  // margin and page 7's outside margin). A word in it, then Esc: the frame stays selected, the caret out.
  // Page 8's photo (s1) and the lying guide on its top stand 0.9 mm (1.7 px) under the margin and would catch the
  // frame first: the spec turns Guides off and moves s1 down with the arrow keys until its top is over 8 px off.
  // The hero's edges are the paper's, 34 px off.
  const guides = page
    .getByRole('toolbar', { name: 'Spread' })
    .getByRole('button', { name: 'Guides', exact: true })
  await expect(guides).toHaveAttribute('aria-pressed', 'true')
  await guides.click()
  await expect(guides).toHaveAttribute('aria-pressed', 'false')
  const s1 = frame(page, 's1')
  await s1.click()
  for (let i = 0; i < 6; i += 1) await page.keyboard.press('ArrowDown')
  await expect.poll(async () => (await boxOf(s1)).y - margin).toBeGreaterThan(8)
  const m7 = await boxOf(page.locator('.pk-grid-margin').first())
  const rowEnd = await page.locator('.pk-grid-row').evaluateAll(
    (ls, x) =>
      Math.min(
        ...ls
          .map((l) => l.getBoundingClientRect())
          .filter((r) => Math.abs(r.x - x) < 1)
          .map((r) => r.y),
      ),
    m7.x,
  )
  expect(rowEnd - m7.y).toBeGreaterThan(20)
  await page.locator('body').press('t')
  await page.mouse.move(m7.x, m7.y)
  await page.mouse.down()
  await page.mouse.move(m7.x + 100, (m7.y + rowEnd) / 2, { steps: 4 })
  await page.mouse.move(m7.x + 200, rowEnd, { steps: 4 })
  await page.mouse.up()
  await page.keyboard.type('Thailand')
  await page.keyboard.press('Escape')
  // that frame stands on the margin: held, moved 40 px down and back up to 2 px under the margin
  // (within the 6 px reach; no lying guide is near its edges, so only the margin and the rows can catch it)
  const f = frame(page, 'text-1')
  await expect(f).toHaveAttribute('data-selected', '')
  const was = await boxOf(f)
  expect(Math.abs(was.y - margin)).toBeLessThanOrEqual(0.5)
  const cx = was.x + was.width / 2
  const cy = was.y + was.height / 2
  await page.mouse.move(cx, cy)
  await page.mouse.down()
  await page.mouse.move(cx, cy + 40, { steps: 6 })
  await expect.poll(async () => (await boxOf(f)).y - margin).toBeGreaterThan(30)
  await page.mouse.move(cx, cy + 2, { steps: 6 })

  // held: on the margin, its bottom on row 1's end (the same distance); one lying line, at its top or its bottom
  const held = await boxOf(f)
  expect(Math.abs(held.y - margin)).toBeLessThanOrEqual(0.5)
  // across it still stands on page 7's outside margin (the upright line comes first)
  await expect(label(page)).toHaveText(['margin', /^(margin|row 1)$/])
  const lying = await lyingAt(page)
  expect(lying).toHaveLength(1)
  const at = lying[0] ?? 0
  expect(
    Math.min(Math.abs(at - margin), Math.abs(at - margin - held.height)),
  ).toBeLessThanOrEqual(1.5)
  await page.mouse.up()

  // let go: it stays there, the same size, not moved sideways
  const now = await boxOf(f)
  expect(Math.abs(now.y - margin)).toBeLessThanOrEqual(0.5)
  expect(Math.abs(now.x - was.x)).toBeLessThanOrEqual(0.5)
  expect(Math.abs(now.height - was.height)).toBeLessThanOrEqual(0.5)
  await expect(label(page)).toHaveCount(0)
})
