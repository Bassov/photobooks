import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import { openDemo } from './fixtures/demoWindow'

// A spread with an arrangement of its own in Arrange (redesign rd-book-1, item B22 rd-book-custom-bar; Designer
// spec rd-book-1 2.1–2.4, Studio `03h`, `03i`): the bar's pressed `Custom, N frames` tile, a layout taken with the
// toast that says the arrangement is gone, and Undo. Scenarios 9, 10, 12 on `#/full/layouts-shuffle`, and the
// hand-off's 4.6 walk on `#/demo` (frames drawn in Design).

const NEXT = '/uikit/'
const INK = 'rgb(18, 19, 17)'
const ON = `${INK} 0px 0px 0px 2px`
const GONE = (what: string) =>
  `Pages 7–8 use ${what}. The arrangement you made is gone`

test.use({ viewport: { width: 1440, height: 900 } })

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
const shuffle = (page: Page) =>
  bar(page).getByRole('button', { name: 'Shuffle' })
const paper = (page: Page) => page.getByRole('group', { name: 'Pages 7–8' })
const slots = (page: Page) => paper(page).locator('.pk-slot')
const tip = (page: Page) => page.locator('.pk-tip')
const toast = (page: Page) => page.locator('.pk-toast[data-key="layout-gone"]')
const names = (page: Page) =>
  thumbs(page).evaluateAll((ts) => ts.map((t) => t.getAttribute('aria-label')))

// the drawn frames hold two photos, 05 and 06 (rd-demo-book R2, round 89): the layouts beside the Custom tile are
// the first that suit two photos
const CUSTOM_ROW = ['Custom, 10 frames', 'One per page', 'Offset pair']
const TWO = ['One per page', 'Offset pair', 'Two portraits']
/** A layout taken that does not suit two photos: it, then the first two that do. */
const rowOf = (taken: string) => [taken, 'One per page', 'Offset pair']

/** The toast stands 12 px above the bar under the spread, its middle on the bar's. */
async function expectToast(page: Page, what: string) {
  await expect(toast(page)).toHaveText(`${GONE(what)}Undo`)
  await expect(toast(page)).not.toHaveAttribute('data-entering', /.*/)
  const [tb, bb] = [await box(toast(page)), await box(bar(page))]
  near(tb.height, 36, 'toast height')
  near(bb.y - (tb.y + tb.height), 12, 'toast gap above the bar')
  near(tb.x + tb.width / 2, bb.x + bb.width / 2, 'toast centre')
}

/** The spread's own ten frames and the Custom row, no toast. */
async function expectCustom(page: Page) {
  await expect(slots(page)).toHaveCount(10)
  await expect.poll(() => names(page)).toEqual(CUSTOM_ROW)
  await expect(thumbs(page).first()).toHaveAttribute('aria-checked', 'true')
  await expect(toast(page)).toHaveCount(0)
}

test.describe('Custom arrangement', () => {
  test('the Custom tile is first and pressed, named above, and does not lift', async ({
    page,
  }) => {
    await open(page, 'Custom arrangement')
    await expect(thumbs(page)).toHaveCount(3)
    expect(await names(page)).toEqual(CUSTOM_ROW)
    const own = thumbs(page).first()
    await expect(own).toHaveAttribute('aria-checked', 'true')
    await expect(own).toHaveAttribute('data-selected', /.*/)
    await expect(own).not.toHaveAttribute('title', /.*/)
    const blocks = own.locator('i')
    await expect(blocks).toHaveCount(10)
    expect(
      await blocks.evaluateAll((bs) =>
        bs.map((b) => getComputedStyle(b).backgroundColor),
      ),
    ).toEqual(Array(10).fill(INK))
    // under the pointer (the scenario's): no lift, its 2 px line, the tooltip 14 px above
    await expect.poll(() => css(own, 'transform')).toBe('none')
    expect(await css(own, 'box-shadow')).toBe(ON)
    await expect(tip(page)).toHaveText('Custom, 10 frames')
    await expect(tip(page)).not.toHaveAttribute('data-entering', /.*/)
    const [ob, pb] = [await box(own), await box(tip(page))]
    near(ob.width, 85, 'tile width')
    near(ob.height, 32, 'tile height')
    near(pb.width, 129, 'tooltip width')
    near(pb.height, 28, 'tooltip height')
    near(ob.y - (pb.y + pb.height), 14, 'tooltip gap')
    near(pb.x + pb.width / 2, ob.x + ob.width / 2, 'tooltip centre')
    await expect(shuffle(page)).not.toHaveAttribute('aria-disabled', 'true')

    // the spread shows its own ten frames; the pointer on One per page shows two, leaving shows ten again
    await expect(slots(page)).toHaveCount(10)
    await thumbs(page).nth(1).hover()
    await expect(slots(page)).toHaveCount(2)
    await page.mouse.move(720, 60)
    await expect(slots(page)).toHaveCount(10)
  })

  test('One per page taken: two frames, the title, the toast; Undo brings the ten back', async ({
    page,
  }) => {
    await open(page, 'Custom arrangement')
    await thumbs(page).nth(1).click()
    // the row is the two photos' layouts now: the pointer leaves it so it shows no other layout
    await page.mouse.move(720, 60)
    await expect(slots(page)).toHaveCount(2)
    await expect(paper(page).locator('.pk-text-frame')).toHaveCount(1)
    await expectToast(page, 'One per page')
    await expect.poll(() => names(page)).toEqual(TWO)
    await expect(thumbs(page).first()).toHaveAttribute('aria-checked', 'true')
    await toast(page).getByRole('button', { name: 'Undo' }).click()
    await expectCustom(page)

    // the same by S, then Ctrl Z
    await page.mouse.move(720, 60)
    await page.keyboard.press('s')
    await expect(slots(page)).toHaveCount(2)
    await expectToast(page, 'One per page')
    await page.keyboard.press('Control+z')
    await expectCustom(page)
  })

  test('a second layout change closes the standing toast', async ({ page }) => {
    await open(page, 'Custom, a layout taken')
    await expect(slots(page)).toHaveCount(2)
    await expectToast(page, 'One per page')
    await thumbs(page).nth(1).click()
    await page.mouse.move(720, 60)
    await expect(thumbs(page).nth(1)).toHaveAttribute('aria-checked', 'true')
    await expect(slots(page)).toHaveCount(2)
    await expect(toast(page)).toHaveCount(0)
  })

  test('Layouts sheet, custom: no tile pressed, the Custom line, Save as template ties the spread', async ({
    page,
  }) => {
    await open(page, 'Layouts sheet, custom')
    const sheet = page.getByRole('complementary', { name: 'Layouts' })
    const tab = (name: RegExp) =>
      sheet
        .getByRole('radiogroup', { name: 'Layouts or my templates' })
        .getByRole('radio', { name })
    const tiles = sheet.locator('.pk-lsheet-tile')
    const line = sheet.locator('.pk-lsheet-acts').first()
    const own = line.locator('.pk-lsheet-own')
    const save = sheet.getByRole('button', { name: 'Save as template' })

    // no tile pressed on either tab
    await expect(tiles.first()).toBeVisible()
    await expect(sheet.locator('.pk-lsheet-tile[data-selected]')).toHaveCount(0)
    await tab(/^My templates/).click()
    await expect(tiles).toHaveCount(2)
    await expect(sheet.locator('.pk-lsheet-tile[data-selected]')).toHaveCount(0)

    // the line: the Custom picture, its name 10 px after it, the button at the line's right
    await expect(line).toHaveAttribute('data-own', '')
    expect(await css(line, 'column-gap')).toBe('10px')
    await expect(own).toHaveAttribute('role', 'img')
    await expect(own).toHaveAttribute('aria-label', 'Custom, 10 frames')
    await expect(sheet.getByRole('button', { name: /Custom/ })).toHaveCount(0)
    await expect(own.locator('i')).toHaveCount(10)
    expect(await css(own, 'box-shadow')).toBe(ON)
    expect(await css(own, 'border-top-left-radius')).toBe('3px')
    expect(await css(own.locator('i').first(), 'background-color')).toBe(INK)
    const [lb, ob, sb] = [await box(line), await box(own), await box(save)]
    near(ob.width, 75, 'tile width')
    near(ob.height, 28, 'tile height')
    near(ob.x, lb.x + 18, 'tile x')
    near(ob.y, lb.y, 'tile top')
    near(sb.x + sb.width, lb.x + lb.width - 18, 'button right edge')
    near(sb.width, 125, 'button width')
    near(sb.height, 28, 'button height')
    const word = line.locator('.pk-lsheet-ownname b')
    const count = line.locator('.pk-lsheet-ownname span')
    await expect(word).toHaveText('Custom')
    await expect(count).toHaveText('10 frames')
    const nb = await box(line.locator('.pk-lsheet-ownname'))
    near(nb.x, ob.x + ob.width + 10, 'name x')
    expect(await css(word, 'font-weight')).toBe('600')
    expect(await css(word, 'font-size')).toBe('12.5px')
    expect(await css(word, 'color')).toBe(INK)
    expect(await css(count, 'font-weight')).toBe('400')
    expect(await css(count, 'font-size')).toBe('11px')
    expect(await css(count, 'color')).toBe('rgb(91, 95, 89)')
    // var(--font-mono), as the Contact sheet line's `×`
    expect(await css(count, 'font-family')).toBe(
      await css(sheet.locator('.pk-lsheet-times'), 'font-family'),
    )
    const [wb, cb] = [await box(word), await box(count)]
    near(cb.y - (wb.y + wb.height), 4, 'gap between the lines')

    // Save as template: Template 3 pressed on My templates, the line holds the button alone
    await save.click()
    await expect(tab(/^My templates/)).toHaveText('My templates3')
    const field = sheet.getByRole('textbox', { name: 'Template name' })
    await expect(field).toHaveValue('Template 3')
    const t3 = sheet.locator('.pk-tcell').nth(2).locator('.pk-lsheet-tile')
    await expect(t3.locator('i')).toHaveCount(10)
    await expect(t3).toHaveAttribute('data-selected', /.*/)
    await expect(line).not.toHaveAttribute('data-own', /.*/)
    await expect(own).toHaveCount(0)
    near((await box(save)).x, lb.x + 18, 'button alone at the left')
    await expect(thumbs(page).first()).toHaveAttribute(
      'aria-label',
      'Template 3',
    )
    await expect(slots(page)).toHaveCount(10)
    await expect(page.locator('.pk-toast')).toHaveCount(0)

    // a rename renames the bar's tile
    await page.keyboard.type('Waimea')
    await page.keyboard.press('Enter')
    await expect(thumbs(page).first()).toHaveAttribute('aria-label', 'Waimea')
    await expect(page.locator('.pk-toast')).toHaveCount(0)
  })

  // M350 (round 131; rd-prod-w2 P16b, prod `useSheet` FLASH_MS): the same arrangement saved again adds no tile;
  // My templates shows, the tile it already is flashes (lifted 2 px, the hover edge, 15–85 % of 1200 ms; reduced
  // motion: the edge only) and the status line names it. Another arrangement still adds `Template N`.
  test('Save as template again on the same arrangement: no new tile, that tile flashes, the status names it', async ({
    page,
  }) => {
    await open(page, 'Layouts sheet, custom')
    const sheet = page.getByRole('complementary', { name: 'Layouts' })
    const tab = (name: RegExp) =>
      sheet
        .getByRole('radiogroup', { name: 'Layouts or my templates' })
        .getByRole('radio', { name })
    const tiles = sheet.locator('.pk-lsheet-tile')
    const save = sheet.getByRole('button', { name: 'Save as template' })
    const status = page.locator('.pk-table-status')
    const naming = sheet.getByRole('textbox', { name: 'Template name' })
    const t3 = sheet.locator('.pk-tcell').nth(2).locator('.pk-lsheet-tile')

    await save.click()
    await expect(tab(/^My templates/)).toHaveText('My templates3')
    await page.keyboard.press('Enter')
    await expect(naming).toHaveCount(0)
    await tab(/^All/).click()
    await expect(status).toHaveCount(0)
    // animations 20× slower: the 1200 ms flash still runs while the checks below read it
    const cdp = await page.context().newCDPSession(page)
    await cdp.send('Animation.enable')
    await cdp.send('Animation.setPlaybackRate', { playbackRate: 0.05 })
    // the e2e lane runs with reduced motion: the lift needs motion on
    await page.emulateMedia({ reducedMotion: 'no-preference' })

    // the same arrangement again: My templates, still three, Template 3 flashes
    await save.click()
    await expect(tab(/^My templates/)).toHaveAttribute('aria-checked', 'true')
    await expect(tab(/^My templates/)).toHaveText('My templates3')
    await expect(tiles).toHaveCount(3)
    await expect(naming).toHaveCount(0)
    await expect(status).toHaveText('Already in My templates as “Template 3”')
    // the flash held at 600 ms (inside 15–85 %): lifted, the hover edge over the contact shadow
    const flash = () =>
      t3.evaluate((el) => {
        // the flash: the tile's script animation (not a CSS transition of its pressed state)
        const a = el
          .getAnimations()
          .filter((x) => !(x instanceof CSSTransition))
          .at(-1)
        if (!a) return null
        const timing = a.effect?.getTiming()
        const frames = (a.effect as KeyframeEffect).getKeyframes()
        a.pause()
        a.currentTime = 600
        const cs = getComputedStyle(el)
        const edge = getComputedStyle(document.documentElement)
          .getPropertyValue('--edge-hover')
          .trim()
        const at600 = { transform: cs.transform, shadow: cs.boxShadow }
        a.cancel()
        return {
          duration: timing?.duration,
          offsets: frames.map((f) => f.computedOffset),
          lifted: frames.map((f) => f.transform ?? null),
          at600,
          edge,
        }
      })
    const f = await flash()
    expect(f?.duration).toBe(1200)
    expect(f?.offsets).toEqual([0, 0.15, 0.85, 1])
    expect(f?.lifted).toEqual([
      null,
      'translateY(-2px)',
      'translateY(-2px)',
      null,
    ])
    expect(f?.at600.transform).toBe('matrix(1, 0, 0, 1, 0, -2)')
    expect(f?.edge).toBe('rgba(18, 19, 17, 0.3)')
    expect(f?.at600.shadow).toMatch(
      /^rgba\(18, 19, 17, 0\.3\) 0px 0px 0px 1px, /,
    )

    // reduced motion: the edge only
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await save.click()
    await expect(tiles).toHaveCount(3)
    const r = await flash()
    expect(r?.lifted).toEqual([null, null, null, null])
    expect(r?.at600.transform).toBe('none')
    expect(r?.at600.shadow).toMatch(
      /^rgba\(18, 19, 17, 0\.3\) 0px 0px 0px 1px, /,
    )

    // another arrangement still adds Template 4
    await tab(/^All/).click()
    await tiles.nth(1).click()
    await save.click()
    await expect(tab(/^My templates/)).toHaveText('My templates4')
    await expect(
      sheet.getByRole('textbox', { name: 'Template name' }),
    ).toHaveValue('Template 4')
    await expect(status).toHaveCount(0)
  })

  test('no layout suits: the Custom tile alone, Shuffle off', async ({
    page,
  }) => {
    await open(page, 'Custom, no layout suits')
    await expect(thumbs(page)).toHaveCount(1)
    await expect(thumbs(page)).toHaveAttribute(
      'aria-label',
      'Custom, 10 frames',
    )
    await expect(shuffle(page)).toHaveAttribute('aria-disabled', 'true')
  })
})

// M259 (round 85): on the scenario `Layouts sheet, custom` a layout taken from the sheet works as on `#/demo`
// (hand-off rd-book-1 4.3, 4.4): the tile pressed, the Save line the button alone, the bar on the layout, the
// toast with Undo; Undo brings the ten frames, the bar's Custom tile and the sheet's Custom line back.
test.describe('M259 Layouts sheet, custom: a layout taken from the sheet', () => {
  const sheetOf = (page: Page) =>
    page.getByRole('complementary', { name: 'Layouts' })
  const tile = (page: Page, name: string) =>
    sheetOf(page).locator(`.pk-lsheet-tile[aria-label="${name}"]`)

  async function expectOwn(page: Page) {
    const sheet = sheetOf(page)
    await expect(slots(page)).toHaveCount(10)
    await expect(thumbs(page).first()).toHaveAttribute(
      'aria-label',
      'Custom, 10 frames',
    )
    await expect(thumbs(page).first()).toHaveAttribute('aria-checked', 'true')
    await expect(sheet.locator('.pk-lsheet-acts[data-own]')).toHaveCount(1)
    await expect(sheet.locator('.pk-lsheet-own')).toHaveAttribute(
      'aria-label',
      'Custom, 10 frames',
    )
    await expect(sheet.locator('.pk-lsheet-tile[data-selected]')).toHaveCount(0)
    await expect(toast(page)).toHaveCount(0)
  }

  /** Taken: `pressed` the sheet's tile pressed (none for `Contact sheet`), `frames` on the paper, the words. */
  async function expectTaken(
    page: Page,
    pressed: string | null,
    frames: number,
    what: string,
  ) {
    const sheet = sheetOf(page)
    const line = sheet.locator('.pk-lsheet-acts').first()
    const save = sheet.getByRole('button', { name: 'Save as template' })
    await page.mouse.move(720, 60)
    await expect(slots(page)).toHaveCount(frames)
    const on = sheet.locator('.pk-lsheet-tile[data-selected]')
    if (pressed === null) await expect(on).toHaveCount(0)
    else await expect(on).toHaveAttribute('aria-label', pressed)
    // the Save line: the button alone at the line's left
    await expect(line).not.toHaveAttribute('data-own', /.*/)
    await expect(sheet.locator('.pk-lsheet-own')).toHaveCount(0)
    await expect(line.locator('.pk-lsheet-ownname')).toHaveCount(0)
    near((await box(save)).x, (await box(line)).x + 18, 'Save x')
    // the bar: no Custom tile, the layout's tile pressed (none for `Contact sheet`, M260: as on `#/demo`)
    await expect.poll(() => names(page)).not.toContain('Custom, 10 frames')
    await expect(thumbs(page).first()).toHaveAttribute(
      'aria-checked',
      String(pressed !== null),
    )
    // the toast 12 px above the bar; its region is the window's, as on `#/demo` (the sheet narrows the table)
    await expect(toast(page)).toHaveText(`${GONE(what)}Undo`)
    await expect(toast(page)).not.toHaveAttribute('data-entering', /.*/)
    const [gb, bb] = [await box(toast(page)), await box(bar(page))]
    near(gb.height, 36, 'toast height')
    near(bb.y - (gb.y + gb.height), 12, 'toast gap above the bar')
    // the toast is painted: its middle is the toast's, not something over it
    const tb = await box(toast(page))
    const hit = await page.evaluate(
      ([x, y]) =>
        document
          .elementFromPoint(x, y)
          ?.closest('.pk-toast')
          ?.getAttribute('data-key') ?? null,
      [tb.x + tb.width / 2, tb.y + tb.height / 2] as const,
    )
    expect(hit).toBe('layout-gone')
  }

  async function undo(page: Page) {
    await toast(page).getByRole('button', { name: 'Undo' }).click()
    await expectOwn(page)
  }

  test('Hero + grid: pressed in the sheet and the bar, the toast, Undo', async ({
    page,
  }) => {
    await open(page, 'Layouts sheet, custom')
    await expectOwn(page)
    await tile(page, 'Hero + grid').click()
    await expectTaken(page, 'Hero + grid', 5, 'Hero + grid')
    await expect.poll(() => names(page)).toEqual(rowOf('Hero + grid'))
    await expect(thumbs(page).first()).toHaveAttribute(
      'aria-label',
      'Hero + grid',
    )
    await undo(page)

    // a second layout closes the standing toast and says nothing more
    await tile(page, 'Hero + grid').click()
    await expectTaken(page, 'Hero + grid', 5, 'Hero + grid')
    await tile(page, 'Three across').click()
    await page.mouse.move(720, 60)
    await expect(tile(page, 'Three across')).toHaveAttribute(
      'data-selected',
      /.*/,
    )
    await expect(slots(page)).toHaveCount(3)
    await expect(toast(page)).toHaveCount(0)
  })

  test('a template: pressed on My templates, its name in the toast, Undo', async ({
    page,
  }) => {
    await open(page, 'Layouts sheet, custom')
    const sheet = sheetOf(page)
    await sheet
      .getByRole('radiogroup', { name: 'Layouts or my templates' })
      .getByRole('radio', { name: /^My templates/ })
      .click()
    await tile(page, 'Wave and two').click()
    await expectTaken(page, 'Wave and two', 4, 'Wave and two')
    await undo(page)
  })

  test('Contact sheet: no tile pressed, a contact sheet in the toast, Undo', async ({
    page,
  }) => {
    await open(page, 'Layouts sheet, custom')
    await sheetOf(page).getByRole('button', { name: 'Contact sheet' }).click()
    await expectTaken(page, null, 6, 'a contact sheet')
    await undo(page)
  })
})

// M260 + M261 (round 86): the sheet's layout is a step of the frame's history, as on `#/demo` (hand-off
// rd-book-1 4.3): the bar shows the taken layout pressed and two more, Shuffle on; the toast's Undo, the top
// bar's Undo and Ctrl Z each take one step back to the Custom row and the sheet's Custom line (`04c`), also once
// the toast is gone.
test.describe('M260/M261 Layouts sheet, custom: the bar and Undo after a take', () => {
  const sheetOf = (page: Page) =>
    page.getByRole('complementary', { name: 'Layouts' })
  const tile = (page: Page, name: string) =>
    sheetOf(page).locator(`.pk-lsheet-tile[aria-label="${name}"]`)
  const topUndo = (page: Page) =>
    page.locator('.pk-topbar button[aria-label="Undo"]')
  // 650.38 on the book of 26 pages; the pager's "7–8 / 110" is one digit (0.995) wider (rd-demo-book 4)
  const BAR_W = 651.375

  /** The ten frames, the Custom row pressed, the sheet's Custom line at `04c`'s x, no toast. */
  async function expectBack(page: Page) {
    const sheet = sheetOf(page)
    await page.mouse.move(720, 60)
    await expect(slots(page)).toHaveCount(10)
    await expect.poll(() => names(page)).toEqual(CUSTOM_ROW)
    await expect(thumbs(page).first()).toHaveAttribute('aria-checked', 'true')
    await expect(toast(page)).toHaveCount(0)
    await expect(sheet.locator('.pk-lsheet-acts[data-own]')).toHaveCount(1)
    await expect(sheet.locator('.pk-lsheet-tile[data-selected]')).toHaveCount(0)
    near((await box(sheet.locator('.pk-lsheet-own'))).x, 1102, 'Custom tile x')
    near(
      (await box(sheet.locator('.pk-lsheet-ownname'))).x,
      1187,
      'Custom name x',
    )
    const save = await box(
      sheet.getByRole('button', { name: 'Save as template' }),
    )
    near(save.x, 1297, 'Save left')
    near(save.x + save.width, 1422, 'Save right')
  }

  /** The bar after a take: `row` its tiles, `pressed` the one pressed (or none), Shuffle on, 650.38 wide. */
  async function expectBar(page: Page, row: string[], pressed: string | null) {
    await page.mouse.move(720, 60)
    await expect.poll(() => names(page)).toEqual(row)
    const on = thumbs(page).and(page.locator('[aria-checked="true"]'))
    if (pressed === null) await expect(on).toHaveCount(0)
    else await expect(on).toHaveAttribute('aria-label', pressed)
    await expect(shuffle(page)).not.toHaveAttribute('aria-disabled', 'true')
    near((await box(bar(page))).width, BAR_W, 'bar width')
  }

  const takes: [
    string,
    (page: Page) => Promise<void>,
    string[],
    string | null,
  ][] = [
    [
      'Hero + grid',
      (page) => tile(page, 'Hero + grid').click(),
      rowOf('Hero + grid'),
      'Hero + grid',
    ],
    [
      'a template',
      async (page) => {
        await sheetOf(page)
          .getByRole('radiogroup', { name: 'Layouts or my templates' })
          .getByRole('radio', { name: /^My templates/ })
          .click()
        await tile(page, 'Wave and two').click()
      },
      rowOf('Wave and two'),
      'Wave and two',
    ],
    [
      'Contact sheet',
      (page) =>
        sheetOf(page).getByRole('button', { name: 'Contact sheet' }).click(),
      TWO,
      null,
    ],
    [
      'Panorama',
      (page) => tile(page, 'Panorama').click(),
      rowOf('Panorama'),
      'Panorama',
    ],
  ]

  for (const [what, take, row, pressed] of takes) {
    test(`${what}: the bar, then Ctrl Z, the top bar's Undo and the toast's Undo`, async ({
      page,
    }) => {
      await open(page, 'Layouts sheet, custom')
      await expectBack(page)
      await take(page)
      await expectBar(page, row, pressed)
      await expect(toast(page)).toHaveCount(1)
      await page.keyboard.press('ControlOrMeta+z')
      await expectBack(page)

      await take(page)
      await expectBar(page, row, pressed)
      await topUndo(page).click()
      await expectBack(page)

      await take(page)
      await expectBar(page, row, pressed)
      await toast(page).getByRole('button', { name: 'Undo' }).click()
      await expectBack(page)
    })
  }

  test('once a second layout took the toast away, each Undo is one step back to the ten frames', async ({
    page,
  }) => {
    await open(page, 'Layouts sheet, custom')
    await tile(page, 'Hero + grid').click()
    await tile(page, 'Three across').click()
    await page.mouse.move(720, 60)
    await expect(slots(page)).toHaveCount(3)
    await expect(toast(page)).toHaveCount(0)
    await page.keyboard.press('ControlOrMeta+z')
    await expect(slots(page)).toHaveCount(5)
    await expect(tile(page, 'Hero + grid')).toHaveAttribute(
      'data-selected',
      /.*/,
    )
    await page.keyboard.press('ControlOrMeta+z')
    await expectBack(page)

    await tile(page, 'Hero + grid').click()
    await tile(page, 'Three across').click()
    await topUndo(page).click()
    await topUndo(page).click()
    await expectBack(page)
  })
})

test.describe('#/demo (hand-off rd-book-1 4.6)', () => {
  const topbar = (page: Page) => page.locator('.pk-demo-part header.pk-topbar')
  const mode = (page: Page, name: 'Design' | 'Arrange') =>
    topbar(page)
      .getByRole('radiogroup', { name: 'Mode' })
      .getByRole('radio', { name })
  const onTable = (page: Page) =>
    page.locator('.pk-demo-part .pk-ontable-paper .pk-slot')
  const designPaper = (page: Page) => page.locator('.pk-design-paper')
  const over = (page: Page) => page.locator('.pk-design-over [data-frame]')

  /** A frame drawn with the Frame tool from `(fx, fy)` of the paper, 6 % wide and 8 % tall. */
  async function draw(page: Page, fx: number, fy: number) {
    const b = await box(designPaper(page))
    await page.locator('.pk-spreadbar .pk-tool[aria-label="Frame"]').click()
    const x = b.x + b.width * fx
    const y = b.y + b.height * fy
    await page.mouse.move(x, y)
    await page.mouse.down()
    await page.mouse.move(x + b.width * 0.03, y + b.height * 0.04, { steps: 4 })
    await page.mouse.move(x + b.width * 0.06, y + b.height * 0.08, { steps: 4 })
    await page.mouse.up()
  }

  test('frames drawn in Design: the Custom tile, a layout taken with the toast, Undo', async ({
    page,
  }) => {
    await openDemo(page, 'Spread')
    await expect(onTable(page).first()).toBeVisible()
    const before = await onTable(page).count()

    await mode(page, 'Design').click()
    await expect(designPaper(page)).toBeVisible()
    // Design's frames: the photo frames and the title
    await expect(over(page).first()).toBeVisible()
    const all = await over(page).count()
    await draw(page, 0.08, 0.84)
    await expect(over(page)).toHaveCount(all + 1)
    await draw(page, 0.58, 0.84)
    await expect(over(page)).toHaveCount(all + 2)
    await page.keyboard.press('Escape')

    await mode(page, 'Arrange').click()
    const n = before + 2
    const own = `Custom, ${String(n)} frames`
    await expect(onTable(page)).toHaveCount(n)
    await expect(thumbs(page).first()).toHaveAttribute('aria-label', own)
    await expect(thumbs(page).first()).toHaveAttribute('aria-checked', 'true')
    await expect(thumbs(page).first().locator('i')).toHaveCount(n)
    await expect(shuffle(page)).not.toHaveAttribute('aria-disabled', 'true')

    const second = thumbs(page).nth(1)
    const name = (await second.getAttribute('aria-label')) ?? ''
    await second.click()
    await expect(toast(page)).toHaveText(`${GONE(name)}Undo`)
    await page.mouse.move(720, 60)
    await expect(onTable(page)).not.toHaveCount(n)
    await toast(page).getByRole('button', { name: 'Undo' }).click()
    await expect(onTable(page)).toHaveCount(n)
    await expect(thumbs(page).first()).toHaveAttribute('aria-label', own)
    await expect(toast(page)).toHaveCount(0)

    // the sheet (rd-book-1 2.5): no tile pressed, the Custom line; Save as template ties the spread, no toast
    await bar(page).getByRole('button', { name: 'All layouts' }).click()
    const sheet = page.getByRole('complementary', { name: 'Layouts' })
    await expect(sheet.locator('.pk-lsheet-tile').first()).toBeVisible()
    await expect(sheet.locator('.pk-lsheet-tile[data-selected]')).toHaveCount(0)
    const line = sheet.locator('.pk-lsheet-acts[data-own]')
    await expect(line.locator('.pk-lsheet-own')).toHaveAttribute(
      'aria-label',
      own,
    )
    await line.getByRole('button', { name: 'Save as template' }).click()
    await expect(sheet.locator('.pk-lsheet-own')).toHaveCount(0)
    await expect(
      sheet.locator('.pk-tcell .pk-lsheet-tile[data-selected] i'),
    ).toHaveCount(n)
    await expect(thumbs(page).first()).toHaveAttribute(
      'aria-label',
      'Template 3',
    )
    await expect(onTable(page)).toHaveCount(n)
    await expect(page.locator('.pk-toast')).toHaveCount(0)
  })
})
