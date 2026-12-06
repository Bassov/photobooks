import type { Locator, Page } from '@playwright/test'
import { pixelsAt } from './fixtures/paintProbe'
import { expect, test } from './fixtures/coverage'

// The new kit's layouts in the bar under the spread, live (redesign stage rd-book, item B10; Designer spec
// rd-book §3 LayoutThumb, §6 B10; Studio hand-off 4.6, `33` row 3): scenarios LS01, LS02 on
// `#/full/layouts-shuffle`.

const NEXT = '/uikit/next/'
const INK = 'rgb(18, 19, 17)'
const CONTACT = 'rgba(18, 19, 17, 0.18) 0px 1px 1px 0px'
const REST = `rgba(18, 19, 17, 0.1) 0px 0px 0px 1px, ${CONTACT}`
const HOVER = `rgba(18, 19, 17, 0.3) 0px 0px 0px 1px, ${CONTACT}`
const ON = `${INK} 0px 0px 0px 2px`
const INK_3 = 'rgb(142, 146, 139)'
const LIFTED = 'matrix(1, 0, 0, 1, 0, -2)'
const PAPER = { x: 28, y: 133, width: 1384, height: 519 }
/* The one-layout bar is 462.38 in the Studio (`33` row 3.2). Its pager label "1–2 / 26" is set by the Studio's
   Google build of the mono face: Shuffle starts 137.38 from the bar's left there, 132 here with the same pieces,
   so the label is 56.38 there and 51 here (the font gap kit-next-frame-shell pins for "7–8 / 26" as LABEL_GAP). */
const LABEL_1_2 = 51
const LABEL_GAP_1_2 = 137.38 - 132
const BAR_ONE = 462.38 - LABEL_GAP_1_2

test.use({ viewport: { width: 1440, height: 900 } })

async function open(page: Page, scenario: string) {
  await page.goto(
    `${NEXT}#/full/layouts-shuffle?scenario=${encodeURIComponent(scenario)}`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await expect(page.locator('.pk-ontable-paper')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

async function box(loc: Locator) {
  const b = await loc.boundingBox()
  if (b === null) throw new Error(`no box: ${loc.toString()}`)
  return b
}

function near(got: number, want: number, what: string) {
  expect(
    Math.abs(got - want),
    `${what} = ${String(got)}, want ${String(want)}`,
  ).toBeLessThanOrEqual(0.5)
}

const css = (loc: Locator, prop: string) =>
  loc.evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), prop)

const bar = (page: Page) => page.getByRole('toolbar', { name: 'Spread' })
const thumbs = (page: Page) =>
  bar(page)
    .getByRole('radiogroup', { name: 'Layouts for this spread' })
    .getByRole('radio')
const thumb = (page: Page, name: string) =>
  bar(page).getByRole('radio', { name, exact: true })
const shuffle = (page: Page) =>
  bar(page).getByRole('button', { name: 'Shuffle' })
const paper = (page: Page, pages = '7–8') =>
  page.getByRole('group', { name: `Pages ${pages}` })
const tip = (page: Page) => page.locator('.pk-tip')

const centre = (b: {
  x: number
  y: number
  width: number
  height: number
}) => ({
  x: b.x + b.width / 2,
  y: b.y + b.height / 2,
})

/** A point of the paper, as fractions of the spread. */
const at = (fx: number, fy: number) => ({
  x: PAPER.x + fx * PAPER.width,
  y: PAPER.y + fy * PAPER.height,
})

/** Thumb box, shadow, transform; the tooltip names it 14 px above its lifted top, centred, plain. */
async function expectHovered(page: Page, name: string) {
  const t = thumb(page, name)
  await expect.poll(() => css(t, 'transform')).toBe(LIFTED)
  await expect.poll(() => css(t, 'box-shadow')).toBe(HOVER)
  await expect(tip(page)).toHaveText(name)
  await expect(tip(page)).toHaveAttribute('data-plain', '')
  await expect(tip(page)).not.toHaveAttribute('data-entering', /.*/)
  const [tb, pb] = [await box(t), await box(tip(page))]
  near(tb.width, 85, 'thumb width')
  near(tb.height, 32, 'thumb height')
  near(pb.height, 28, 'tooltip height')
  near(tb.y - (pb.y + pb.height), 14, 'tooltip gap')
  near(pb.x + pb.width / 2, tb.x + tb.width / 2, 'tooltip centre')
}

test.describe('LS01 Layout under the pointer', () => {
  test('the bar: three layouts that suit pages 7–8, Hero + grid on, Three and one drawn under the pointer', async ({
    page,
  }) => {
    await open(page, 'Layout under the pointer')
    await expect(thumbs(page)).toHaveCount(3)
    const names = await thumbs(page).evaluateAll((els) =>
      els.map((e) => e.getAttribute('aria-label')),
    )
    expect(names).toEqual(['Hero + grid', 'Three and one', 'Four on a line'])
    await expect(thumb(page, 'Hero + grid')).toHaveAttribute(
      'aria-checked',
      'true',
    )
    await expect(shuffle(page)).not.toHaveAttribute('aria-disabled', /.*/)

    // states: on 2 px ink; under the pointer lifted with --edge-hover; at rest 1 px ink 10 %
    expect(await css(thumb(page, 'Hero + grid'), 'box-shadow')).toBe(ON)
    expect(await css(thumb(page, 'Four on a line'), 'box-shadow')).toBe(REST)
    for (const t of await thumbs(page).all()) {
      expect(await css(t, 'border-radius')).toBe('3px')
      const b = await box(t)
      near(b.width, 85, 'thumb width')
      near(b.height, 32, 'thumb height')
    }
    await expectHovered(page, 'Three and one')
    await expect(paper(page)).toHaveAttribute('data-layout', 'three-and-one')
    await expect(paper(page).locator('.pk-slot')).toHaveCount(4)
    await expect(
      paper(page).locator('.pk-slot[data-kind="photo"]'),
    ).toHaveCount(4)

    // the bar: centred under the paper, its thumbs 8 px apart
    const bb = await box(bar(page))
    near(bb.x + bb.width / 2, 720, 'bar centre')
    near(bb.height, 48, 'bar height')
    const [a, b] = [
      await box(thumbs(page).nth(0)),
      await box(thumbs(page).nth(2)),
    ]
    near(b.x - a.x, 2 * (85 + 8), 'thumb pitch')
  })

  test('hover shows the layout at once, leaving restores, a click keeps it', async ({
    page,
  }) => {
    await open(page, 'Layout under the pointer')
    const four = thumb(page, 'Four on a line')
    await page.mouse.move(
      centre(await box(four)).x,
      centre(await box(four)).y + 2,
      {
        steps: 3,
      },
    )
    await expect(paper(page)).toHaveAttribute('data-layout', 'four-on-a-line')
    await expectHovered(page, 'Four on a line')
    // the drawn hover went with the first move
    await expect
      .poll(() => css(thumb(page, 'Three and one'), 'box-shadow'))
      .toBe(REST)
    // four photos on four frames in order, the empty fifth frame gone
    await expect(
      paper(page).locator('.pk-slot[data-kind="photo"]'),
    ).toHaveCount(4)
    await expect(
      paper(page).locator('.pk-slot[data-kind="empty"]'),
    ).toHaveCount(0)
    const second = await box(paper(page).locator('.pk-slot[data-slot="1"]'))
    near(second.x, at(0.275, 0).x, 'frame 2 x')
    near(second.width, 0.205 * PAPER.width, 'frame 2 width')
    near(second.y, at(0, 0.3).y, 'frame 2 y')

    // paint: a photo where Four on a line has a frame, the page where Hero + grid's hero was
    const page0 = await css(paper(page), 'background-color')
    const [onFrame, offFrame] = await pixelsAt(
      page.locator('.pk-ontable-paper'),
      [
        { x: centre(second).x - PAPER.x, y: centre(second).y - PAPER.y },
        { x: at(0.3, 0.15).x - PAPER.x, y: at(0.3, 0.15).y - PAPER.y },
      ],
    )
    expect(`rgb(${(offFrame ?? []).slice(0, 3).join(', ')})`).toBe(page0)
    expect(`rgb(${(onFrame ?? []).slice(0, 3).join(', ')})`).not.toBe(page0)

    // leaving restores the kept layout
    await page.mouse.move(720, 400, { steps: 3 })
    await expect(paper(page)).toHaveAttribute('data-layout', 'hero-grid')
    await expect(paper(page).locator('.pk-slot')).toHaveCount(5)
    await expect(tip(page)).toHaveCount(0)
    await expect.poll(() => css(four, 'box-shadow')).toBe(REST)

    // a click keeps it
    await four.click()
    await expect(four).toHaveAttribute('aria-checked', 'true')
    await expect(thumb(page, 'Hero + grid')).toHaveAttribute(
      'aria-checked',
      'false',
    )
    await page.mouse.move(720, 400, { steps: 3 })
    await expect(paper(page)).toHaveAttribute('data-layout', 'four-on-a-line')
    await expect.poll(() => css(four, 'box-shadow')).toBe(ON)
  })

  test('Shuffle, S, Shift ] and Shift [ step through the layouts that suit; the photos move in 240 ms', async ({
    page,
  }) => {
    await open(page, 'Layout under the pointer')
    await page.mouse.move(720, 400)
    await expect(paper(page)).toHaveAttribute('data-layout', 'hero-grid')

    // Shuffle: the next, the frames moving on the spring over 240 ms
    const tall = paper(page).locator('.pk-slot[data-slot="3"]')
    const from = await box(tall)
    const samples = await page.evaluate(async () => {
      const bar = document.querySelector(
        '[aria-label="Spread"][role="toolbar"]',
      )
      const btn = [...(bar?.querySelectorAll('button') ?? [])].find(
        (b) => b.textContent === 'Shuffle',
      )
      btn?.click()
      const xs: number[] = []
      const t0 = performance.now()
      while (performance.now() - t0 < 400) {
        await new Promise((r) => requestAnimationFrame(r))
        const el = document.querySelector('.pk-spread .pk-slot[data-slot="3"]')
        xs.push(el?.getBoundingClientRect().x ?? Number.NaN)
      }
      return xs
    })
    await expect(paper(page)).toHaveAttribute('data-layout', 'three-and-one')
    await expect(thumb(page, 'Three and one')).toHaveAttribute(
      'aria-checked',
      'true',
    )
    const to = await box(tall)
    const between = samples.filter(
      (x) => Math.abs(x - from.x) > 1 && Math.abs(x - to.x) > 1,
    )
    expect(
      between.length,
      `frames between ${String(from.x)} and ${String(to.x)}: ${samples.join(' ')}`,
    ).toBeGreaterThan(2)
    expect(await css(tall, 'transition-duration')).toBe('0s')

    // the keys, on the spread in Arrange: S and Shift ] on, Shift [ back, round the three
    await page.keyboard.press('s')
    await expect(paper(page)).toHaveAttribute('data-layout', 'four-on-a-line')
    await page.keyboard.press('Shift+BracketRight')
    await expect(paper(page)).toHaveAttribute('data-layout', 'hero-grid')
    await page.keyboard.press('Shift+BracketLeft')
    await expect(paper(page)).toHaveAttribute('data-layout', 'four-on-a-line')
    await page.keyboard.press('Shift+BracketLeft')
    await expect(paper(page)).toHaveAttribute('data-layout', 'three-and-one')
    await expect(thumb(page, 'Three and one')).toHaveAttribute(
      'aria-checked',
      'true',
    )
    // back on its own layout every photo is in its own frame again
    await page.keyboard.press('Shift+BracketLeft')
    await expect(paper(page)).toHaveAttribute('data-layout', 'hero-grid')
    await expect(
      paper(page).locator('.pk-slot[data-slot="4"]'),
    ).toHaveAttribute('data-kind', 'empty')
  })
})

test.describe('LS02 One fitting layout', () => {
  test('Shuffle off (--ink-3, aria-disabled), the bar holds that one layout and All layouts, 462.38 wide', async ({
    page,
  }) => {
    await open(page, 'One fitting layout')
    await expect(bar(page).locator('.pk-pager-label')).toHaveText('1–2 / 26')
    await expect(thumbs(page)).toHaveCount(1)
    await expect(thumbs(page)).toHaveAttribute('aria-label', 'Full page + one')
    await expect(thumbs(page)).toHaveAttribute('aria-checked', 'true')
    expect(await css(thumbs(page), 'box-shadow')).toBe(ON)
    await expect(
      bar(page).getByRole('button', { name: 'All layouts' }),
    ).toBeVisible()
    await expect(shuffle(page)).toHaveAttribute('aria-disabled', 'true')
    expect(await css(shuffle(page), 'color')).toBe(INK_3)
    const bb = await box(bar(page))
    near(bb.width, BAR_ONE, 'bar width')
    near(
      (await box(bar(page).locator('.pk-pager-label'))).width,
      LABEL_1_2,
      'pager label width',
    )
    near((await box(shuffle(page))).width, 88, 'Shuffle width')
    near(
      (await box(bar(page).getByRole('radiogroup'))).width,
      97,
      'layouts group width',
    )
    near(bb.x + bb.width / 2, 720, 'bar centre')

    // nothing moves: Shuffle pressed, S, Shift ]
    const p = paper(page, '1–2')
    await expect(p).toHaveAttribute('data-layout', 'full-page-one')
    // the real pointer (Playwright's click waits for an aria-disabled button to come on)
    const sb = centre(await box(shuffle(page)))
    await page.mouse.click(sb.x, sb.y)
    expect(await css(shuffle(page), 'background-color')).toBe(
      'rgba(0, 0, 0, 0)',
    )
    await page.keyboard.press('s')
    await page.keyboard.press('Shift+BracketRight')
    await expect(p).toHaveAttribute('data-layout', 'full-page-one')
    await expect(p.locator('.pk-slot[data-kind="photo"]')).toHaveCount(2)
    // still in the Tab order
    await expect(shuffle(page)).toBeFocused()
  })
})
