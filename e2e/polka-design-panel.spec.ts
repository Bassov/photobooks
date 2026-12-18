import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import { pixelsAt } from './fixtures/paintProbe'

// Designer Spec rd-prod-w3 §6 P22b (polka-design-panel): Design's panel host, Musts S1–S9 at 1440 × 900, S6 and S7
// in their kit windows. Rects and type within 0.5 px of the kit's stills (`/uikit/#/full/<slug>?scenario=…&still=1`),
// measured in the same test against the editor frame's own corner; paint by `elementsFromPoint` and pixels.

const KIT = '/uikit/'

interface Box {
  x: number
  y: number
  width: number
  height: number
}

interface Frame {
  id: string
  kind?: string
}

interface TestWindow {
  __polkaFrame?: { open: (index?: number) => void }
  __photobooksProject?: {
    getSnapshot: () => unknown
    dispatchBookOpForTests?: (op: unknown) => void
    getBookStoreSnapshot: () => {
      book: { spreads: { id: string; frames: Frame[] }[] }
    }
  }
}

async function dispatch(page: Page, op: Record<string, unknown>) {
  await page.evaluate((bookOp) => {
    const api = (window as unknown as TestWindow).__photobooksProject
    if (!api?.dispatchBookOpForTests) throw new Error('no test api')
    api.dispatchBookOpForTests(bookOp)
  }, op)
}

/** `?ui=polka&testLibrary` at `size`: a 20-page book of 280 × 210 mm, e2e-a in the first frame of pages 2–3, that
 *  spread open in Design. Returns the photo frame's id. */
async function openDesign(
  page: Page,
  size: { width: number; height: number },
): Promise<string> {
  await page.setViewportSize(size)
  await page.goto('/?ui=polka&testLibrary')
  await expect(page.locator('main.po-root')).toHaveAttribute(
    'data-surface',
    'editor',
  )
  await expect
    .poll(() =>
      page.evaluate(() => {
        const w = window as unknown as TestWindow
        const s = w.__photobooksProject?.getSnapshot() as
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
          w.__polkaFrame !== undefined
        )
      }),
    )
    .toBe(true)
  await dispatch(page, { type: 'setTrim', widthMm: 280, heightMm: 210 })
  await dispatch(page, { type: 'setPageCount', pages: 20 })
  await dispatch(page, { type: 'addToGallery', assetIds: ['e2e-a'] })
  const spread = await page.evaluate(
    () =>
      (
        window as unknown as TestWindow
      ).__photobooksProject?.getBookStoreSnapshot().book.spreads[1],
  )
  const first = spread?.frames.find((f) => f.kind !== 'text')
  if (spread === undefined || first === undefined) throw new Error('no frame')
  await dispatch(page, {
    type: 'place',
    spreadId: spread.id,
    frameId: first.id,
    assetId: 'e2e-a',
  })
  await page.evaluate(() => {
    ;(window as unknown as TestWindow).__polkaFrame?.open(1)
  })
  await expect(page.locator('.pk-ontable .pk-spread')).toBeVisible()
  await modeSide(page, 'Design').click()
  await expect(designTable(page)).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  return first.id
}

/** The kit's still of `scenario` on `slug`'s page at `size`. */
async function openKit(
  page: Page,
  slug: string,
  scenario: string,
  size = { width: 1440, height: 900 },
) {
  await page.setViewportSize(size)
  await page.goto(
    `${KIT}#/full/${slug}?scenario=${encodeURIComponent(scenario)}&still=1`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await expect(page.locator('.pk-frame')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

async function rect(locator: Locator): Promise<Box> {
  const b = await locator.boundingBox()
  if (b === null) throw new Error(`${locator.toString()} not drawn`)
  return b
}

/** A box against the editor frame's corner (the kit stands its windows somewhere on its stage). */
async function inFrame(page: Page, locator: Locator): Promise<Box> {
  const f = await rect(page.locator('.pk-frame'))
  const b = await rect(locator)
  return { x: b.x - f.x, y: b.y - f.y, width: b.width, height: b.height }
}

function expectNear(got: Partial<Box>, want: Partial<Box>, what: string) {
  for (const k of Object.keys(want) as (keyof Box)[]) {
    expect(
      Math.abs((got[k] ?? Number.NaN) - (want[k] ?? 0)),
      `${what} ${k}: ${String(got[k])} vs kit ${String(want[k])}`,
    ).toBeLessThanOrEqual(0.5)
  }
}

const TYPE = [
  'font-family',
  'font-size',
  'font-weight',
  'line-height',
  'letter-spacing',
  'color',
] as const

function typeOf(locator: Locator) {
  return locator.evaluate(
    (el, keys) => {
      const s = getComputedStyle(el)
      return keys.map((k) => s.getPropertyValue(k))
    },
    [...TYPE],
  )
}

/** The panel's header as the kit draws it: the header's, title's and line's boxes against the slot, their type. */
async function headerLook(page: Page) {
  const slot = await rect(inspector(page))
  const at = async (loc: Locator) => {
    const b = await rect(loc)
    return { x: b.x - slot.x, y: b.y - slot.y, height: b.height }
  }
  const h = inspector(page).locator('.pk-insp-h')
  return {
    header: { ...(await at(h)), width: (await rect(h)).width },
    icon: await at(h.locator('svg').first()),
    title: await at(h.locator('h2')),
    sub: await at(h.locator('.pk-insp-sub')),
    titleType: await typeOf(h.locator('h2')),
    subType: await typeOf(h.locator('.pk-insp-sub')),
    iconColor: (await typeOf(h.locator('svg').first()))[5],
  }
}

async function expectHeaderLike(
  page: Page,
  kit: Awaited<ReturnType<typeof headerLook>>,
) {
  const got = await headerLook(page)
  expectNear(got.header, kit.header, 'header')
  expectNear(got.icon, kit.icon, 'icon')
  expectNear(got.title, kit.title, 'title')
  expectNear(got.sub, kit.sub, 'sub')
  expect(got.titleType).toEqual(kit.titleType)
  expect(got.subType).toEqual(kit.subType)
  expect(got.iconColor).toBe(kit.iconColor)
}

const modeSide = (page: Page, name: 'Arrange' | 'Design') =>
  page.locator('.pk-mode').getByRole('radio', { name, exact: true })
const designTable = (page: Page) => page.locator('.pk-design-table')
const frameTable = (page: Page) => page.locator('main.pk-frame-table')
const inspector = (page: Page) =>
  page.getByRole('complementary', { name: 'Inspector' })
const spreadBar = (page: Page) => page.locator('.pk-spreadbar')
const tool = (page: Page, name: string) =>
  spreadBar(page)
    .getByRole('radiogroup', { name: 'Tools' })
    .getByRole('radio', { name })
const viewSwitch = (page: Page, name: string) =>
  spreadBar(page).getByRole('button', { name, exact: true })

/** No sideways or downward scroll of the page. */
async function expectNoPageScroll(page: Page) {
  const over = await page.evaluate(() => {
    const el = document.scrollingElement ?? document.documentElement
    return {
      x: el.scrollWidth - el.clientWidth,
      y: el.scrollHeight - el.clientHeight,
    }
  })
  expect(over.x).toBeLessThanOrEqual(0)
  expect(over.y).toBeLessThanOrEqual(0)
}

/** The topmost element at a point is inside `selector`. */
function topAt(page: Page, x: number, y: number, selector: string) {
  return page.evaluate(
    ([px, py, sel]) => document.elementFromPoint(px, py)?.closest(sel) !== null,
    [x, y, selector] as const,
  )
}

/** The bar's controls in order: each one's name, digits read as `#` (the kit's book has other pages and zoom). */
function barParts(page: Page) {
  return spreadBar(page).evaluate((bar) =>
    [...bar.querySelectorAll('button, [role="radio"]')].map((el) =>
      (el.getAttribute('aria-label') ?? el.textContent)
        .trim()
        .replace(/\d+/g, '#'),
    ),
  )
}

/** The largest difference of two colours' R, G, B. */
const apart = (a: readonly number[], b: readonly number[]) =>
  Math.max(...[0, 1, 2].map((i) => Math.abs((a[i] ?? 0) - (b[i] ?? 0))))

/** The page's pixel at a point (the whole editor frame's screenshot). */
async function pixelAt(page: Page, p: { x: number; y: number }) {
  const f = await rect(page.locator('.pk-frame'))
  const [px] = await pixelsAt(page.locator('.pk-frame'), [
    { x: p.x - f.x, y: p.y - f.y },
  ])
  return px
}

/** The panel slot's ground (`--surface`) as R, G, B. */
function surfaceOf(page: Page): Promise<number[]> {
  return inspector(page).evaluate((el) =>
    (getComputedStyle(el).backgroundColor.match(/\d+/g) ?? [])
      .slice(0, 3)
      .map(Number),
  )
}

/** The content's offset under the camera. */
function offset(page: Page) {
  return page.locator('.pk-table-content').evaluate((el) => {
    const m = new DOMMatrixReadOnly(getComputedStyle(el).transform)
    return { x: m.m41, y: m.m42 }
  })
}

/** A view switch's button flips its flag, its chord flips it back. */
async function flipBoth(page: Page, name: string, chord: string) {
  const button = viewSwitch(page, name)
  const before = (await button.getAttribute('aria-pressed')) === 'true'
  await button.click()
  await expect(button).toHaveAttribute('aria-pressed', String(!before))
  await designTable(page).focus()
  await page.keyboard.press(chord)
  await expect(button).toHaveAttribute('aria-pressed', String(before))
}

/** Where Tab takes the focus from the current element, region by region (`bar`, `table`, `panel`), up to the
 *  tray. */
async function tabRegions(page: Page): Promise<string[]> {
  const seen: string[] = []
  for (let i = 0; i < 40; i++) {
    await page.keyboard.press('Tab')
    const where = await page.evaluate(() => {
      const el = document.activeElement
      if (el === null || el === document.body) return 'none'
      if (el.closest('.pk-spreadbar')) return 'bar'
      if (el.closest('aside.pk-frame-insp')) return 'panel'
      if (el.closest('main.pk-frame-table')) return 'table'
      if (el.closest('footer.pk-frame-tray')) return 'tray'
      return 'top'
    })
    // the tray, or past the window's last stop
    if (where === 'tray' || where === 'none') break
    if (seen.at(-1) !== where) seen.push(where)
  }
  return seen.filter((w) => w !== 'top' && w !== 'none')
}

/** The top bar's Finish and Preview: each one's name, whether it is off, whether it is drawn. */
function finishAndPreview(page: Page) {
  return page.evaluate(() =>
    [...document.querySelectorAll('header button')]
      .filter(
        (b) =>
          /^(Finish|Preview)/.test(b.textContent.trim()) ||
          /^(Finish|Preview)/.test(b.getAttribute('aria-label') ?? ''),
      )
      .map((b) =>
        [
          b.getAttribute('aria-label') ?? b.textContent.trim(),
          b.hasAttribute('disabled') ||
            b.getAttribute('aria-disabled') === 'true',
          b.getBoundingClientRect().width > 0,
        ].join(' '),
      ),
  )
}

const TOOLTIPPED = [
  ['radio', 'Select'],
  ['radio', 'Frame'],
  ['radio', 'Text'],
  ['button', 'Grid'],
  ['button', 'Guides'],
  ['button', 'Snap'],
  ['button', 'Rulers'],
] as const

/** Each tool's and view switch's tooltip, the words and keys it shows. */
async function tooltips(page: Page): Promise<string[]> {
  const out: string[] = []
  for (const [role, name] of TOOLTIPPED) {
    const control = spreadBar(page).getByRole(role, { name, exact: true })
    const b = await rect(control)
    // React Aria opens a tooltip on hover once a pointer move has set the pointer modality
    await page.mouse.move(1, 1)
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 4 })
    const tip = page.getByRole('tooltip')
    await expect(tip).toBeVisible()
    out.push((await tip.innerText()).replace(/\s+/g, ' ').trim())
    await page.mouse.move(b.x + b.width / 2, b.y - 120)
    await expect(tip).toHaveCount(0)
  }
  return out
}

test.describe('Design panel (rd-prod-w3 P22b) at 1440 × 900', () => {
  test("S1 the bar: parts, order, tooltips with keys equal the kit's \"Frame selected\"; the panel's header as the kit's", async ({
    page,
  }) => {
    test.setTimeout(120_000)
    await openKit(page, 'frame-selection-handles', 'Frame selected')
    const kitParts = await barParts(page)
    const kitTips = await tooltips(page)
    const kitHeader = await headerLook(page)
    const kitSlot = await inFrame(page, inspector(page))

    const photo = await openDesign(page, { width: 1440, height: 900 })
    expect(await barParts(page)).toEqual(kitParts)
    expect(await tooltips(page)).toEqual(kitTips)
    // pick the photo's frame (the view's pick, as Arrange left it): the Photo panel's header
    await modeSide(page, 'Arrange').click()
    const paper = await rect(page.locator('.pk-ontable .pk-spread'))
    await page.mouse.click(
      paper.x + paper.width / 8,
      paper.y + paper.height / 2,
    )
    await expect(page.locator('.po-spread')).toHaveAttribute(
      'data-picked',
      photo,
    )
    await modeSide(page, 'Design').click()
    await expect(inspector(page).locator('h2')).toHaveText('Photo')
    expectNear(await inFrame(page, inspector(page)), kitSlot, 'slot')
    await expectHeaderLike(page, kitHeader)
  })

  test('S2 each of Grid, Guides, Snap, Rulers and its chord flip the same flag', async ({
    page,
  }) => {
    await openDesign(page, { width: 1440, height: 900 })
    const chords = [
      ['Grid', "Control+'"],
      ['Guides', 'Control+;'],
      ['Snap', 'Shift+S'],
      ['Rulers', 'Shift+R'],
    ] as const
    for (const [name, chord] of chords) await flipBoth(page, name, chord)
  })

  test('S3 V F T pick the tool and the button shows it; H held pans and picks no tool', async ({
    page,
  }) => {
    await openDesign(page, { width: 1440, height: 900 })
    await designTable(page).focus()
    for (const [key, name] of [
      ['f', 'Frame'],
      ['t', 'Text'],
      ['v', 'Select'],
    ] as const) {
      await page.keyboard.press(key)
      await expect(tool(page, name)).toBeChecked()
    }
    // zoomed in, H held and a drag pan the camera by the drag
    await page.evaluate(() => {
      ;(document.activeElement as HTMLElement | null)?.blur()
    })
    for (let i = 0; i < 4; i++) await page.keyboard.press('Control+Equal')
    const t = await rect(frameTable(page))
    const cx = t.x + t.width / 2
    const cy = t.y + t.height / 2
    await page.mouse.move(cx, cy)
    const before = await offset(page)
    await page.keyboard.down('h')
    await page.mouse.down()
    // down, not up: at the kit's Fit (M285) four steps leave the spread's foot at the table's, and a pan never
    // takes it further off the table than it stood
    await page.mouse.move(cx - 120, cy + 60, { steps: 4 })
    await page.mouse.up()
    await page.keyboard.up('h')
    const after = await offset(page)
    expect(Math.round(after.x - before.x)).toBe(-120)
    expect(Math.round(after.y - before.y)).toBe(60)
    await expect(tool(page, 'Select')).toBeChecked()
    await expect(designTable(page)).not.toHaveAttribute('data-tool', /./)
  })

  test('S4 Arrange ↔ Design keeps the spread and the picked photo; the panel names it', async ({
    page,
  }) => {
    const photo = await openDesign(page, { width: 1440, height: 900 })
    await expect(inspector(page).locator('h2')).toHaveText('Spread')
    // the layout's second frame stands empty
    await expect(inspector(page).locator('.pk-insp-sub')).toHaveText(
      'Pages 2–3, 1 empty frame',
    )
    await modeSide(page, 'Arrange').click()
    const paper = await rect(page.locator('.pk-ontable .pk-spread'))
    await page.mouse.click(
      paper.x + paper.width / 8,
      paper.y + paper.height / 2,
    )
    await expect(page.locator('.po-spread')).toHaveAttribute(
      'data-picked',
      photo,
    )
    await modeSide(page, 'Design').click()
    await expect(designTable(page)).toHaveAttribute(
      'aria-label',
      'Spread, pages 2–3',
    )
    await expect(
      page.locator(`.pk-design-frame[data-frame="${photo}"]`),
    ).toHaveAttribute('data-selected', '')
    await expect(inspector(page).locator('h2')).toHaveText('Photo')
    await expect(inspector(page).locator('.pk-insp-sub')).toHaveText('Page 2')
    await modeSide(page, 'Arrange').click()
    await expect(page.locator('.po-spread')).toHaveAttribute(
      'data-picked',
      photo,
    )
    await expect(spreadBar(page)).toContainText('2–3 / 20')
  })

  test('S5 "Hidden with I": I closes the panel, the table takes the room, no button brings it back; I opens it', async ({
    page,
  }) => {
    await openKit(page, 'inspector', 'Hidden with I')
    await expect(inspector(page)).toBeHidden()
    const kitTable = await inFrame(page, frameTable(page))
    const kitBar = await inFrame(page, spreadBar(page))

    await openDesign(page, { width: 1440, height: 900 })
    const slot = await rect(inspector(page))
    expect(slot.width).toBe(300)
    // the panel is painted at its slot: the surface, not the table
    const probe = { x: slot.x + 150, y: slot.y + slot.height / 2 }
    expect(await topAt(page, probe.x, probe.y, 'aside.pk-frame-insp')).toBe(
      true,
    )
    const surface = await surfaceOf(page)
    expect(
      apart((await pixelAt(page, probe)) ?? [], surface),
    ).toBeLessThanOrEqual(2)
    await designTable(page).focus()
    await page.keyboard.press('i')
    await expect(inspector(page)).toBeHidden()
    expectNear(await inFrame(page, frameTable(page)), kitTable, 'table')
    expectNear(
      { x: (await inFrame(page, spreadBar(page))).x },
      // the bar centred on the table: its width is the pager's, so its middle
      {
        x: kitBar.x + (kitBar.width - (await rect(spreadBar(page))).width) / 2,
      },
      'bar',
    )
    // the table is painted where the panel was
    expect(await topAt(page, probe.x, probe.y, 'main.pk-frame-table')).toBe(
      true,
    )
    // and its pixels: the table's ground, not the panel's surface
    expect(apart((await pixelAt(page, probe)) ?? [], surface)).toBeGreaterThan(
      2,
    )
    // no button of the bar or the top bar brings it back
    await expect(page.getByRole('button', { name: /inspector/i })).toHaveCount(
      0,
    )
    await page.keyboard.press('i')
    await expect(inspector(page)).toBeVisible()
    expect((await rect(frameTable(page))).width).toBe(1140)
    expect(await topAt(page, probe.x, probe.y, 'aside.pk-frame-insp')).toBe(
      true,
    )
  })

  test('S5 I typed in a field leaves the panel; held across Arrange and back', async ({
    page,
  }) => {
    await openDesign(page, { width: 1440, height: 900 })
    // a field takes the key
    await page.evaluate(() => {
      const field = document.createElement('input')
      field.id = 'probe-field'
      document.body.append(field)
      field.focus()
    })
    await page.keyboard.press('i')
    await expect(page.locator('#probe-field')).toHaveValue('i')
    await expect(inspector(page)).toBeVisible()
    await page.evaluate(() => document.getElementById('probe-field')?.remove())
    await designTable(page).focus()
    await page.keyboard.press('i')
    await expect(inspector(page)).toBeHidden()
    await modeSide(page, 'Arrange').click()
    await modeSide(page, 'Design').click()
    await expect(designTable(page)).toBeVisible()
    await expect(inspector(page)).toBeHidden()
    await designTable(page).focus()
    await page.keyboard.press('i')
    await expect(inspector(page)).toBeVisible()
  })

  test('S8 Tab order of the bar, the table and the panel as the kit\'s "Frame selected"', async ({
    page,
  }) => {
    await openKit(page, 'frame-selection-handles', 'Frame selected')
    await modeSide(page, 'Design').focus()
    const kit = await tabRegions(page)
    // the kit's: the table (its frames by arrows), the bar (one stop, a toolbar), the panel
    expect(kit).toEqual(['table', 'bar', 'panel'])

    await openDesign(page, { width: 1440, height: 900 })
    await modeSide(page, 'Design').focus()
    // with nothing picked the panel is the Spread panel (P24a): its Grid and Background take the last stops
    expect(await tabRegions(page)).toEqual(kit)
    // in the document the slot follows the table, so its stops come after the table's
    expect(
      await page.evaluate(() => {
        const t = document.querySelector('main.pk-frame-table')
        const a = document.querySelector('aside.pk-frame-insp')
        return (
          t !== null &&
          a !== null &&
          (t.compareDocumentPosition(a) & Node.DOCUMENT_POSITION_FOLLOWING) !==
            0
        )
      }),
    ).toBe(true)
  })

  test('S9 Design in the top bar is on; Finish and Preview as in Arrange', async ({
    page,
  }) => {
    await openDesign(page, { width: 1440, height: 900 })
    await expect(modeSide(page, 'Design')).toBeChecked()
    const design = await finishAndPreview(page)
    await modeSide(page, 'Arrange').click()
    await expect(modeSide(page, 'Arrange')).toBeChecked()
    expect(await finishAndPreview(page)).toEqual(design)
  })
})

test('S6 "A short window": the header stays, the sections scroll inside the slot', async ({
  page,
}) => {
  const size = { width: 1024, height: 768 }
  await openKit(page, 'inspector', 'A short window')
  const kitSlot = await inFrame(page, inspector(page))
  const kitHeader = await headerLook(page)
  const kitTray = await inFrame(page, page.locator('footer.pk-frame-tray'))

  await openDesign(page, size)
  await designTable(page).focus()
  expectNear(await inFrame(page, inspector(page)), kitSlot, 'slot')
  // the frame's own header words differ (`Spread` here): the header's box and type are the kit's
  const got = await headerLook(page)
  expectNear(got.header, kitHeader.header, 'header')
  expectNear(got.title, kitHeader.title, 'title')
  expect(got.titleType).toEqual(kitHeader.titleType)
  expect(got.subType).toEqual(kitHeader.subType)
  const body = inspector(page).locator('.pk-insp-body')
  const head = inspector(page).locator('.pk-insp-h')
  // the body is the slot's one scrollport, under the header down to the tray
  expect(await body.evaluate((el) => getComputedStyle(el).overflowY)).toBe(
    'auto',
  )
  expect(await head.evaluate((el) => getComputedStyle(el).flexShrink)).toBe('0')
  const h = await rect(head)
  const b = await rect(body)
  expect(Math.abs(b.y - (h.y + h.height))).toBeLessThanOrEqual(0.5)
  const tray = await inFrame(page, page.locator('footer.pk-frame-tray'))
  expectNear({ y: tray.y }, { y: kitTray.y }, 'tray')
  const slot = await inFrame(page, inspector(page))
  expect(Math.abs(slot.y + slot.height - tray.y)).toBeLessThanOrEqual(0.5)
  // sections taller than the slot scroll under a header that stays
  await body.evaluate((el) => {
    const tall = document.createElement('div')
    tall.style.height = '2000px'
    el.append(tall)
  })
  await body.hover()
  await page.mouse.wheel(0, 300)
  await expect
    .poll(() => body.evaluate((el) => el.scrollTop))
    .toBeGreaterThan(100)
  expectNear(await rect(head), h, 'header after scroll')
  await expectNoPageScroll(page)
})

for (const [name, width] of [
  ['1024 wide', 1024],
  ['880 wide', 880],
] as const) {
  test(`S7 "${name}": the panel 300, the spread fitted, the bar inside the table, no sideways scroll`, async ({
    page,
  }) => {
    const size = { width, height: 768 }
    await openKit(page, 'design-cover-narrow', name)
    const kitSlot = await inFrame(page, inspector(page))
    const kitTable = await inFrame(page, frameTable(page))

    await openDesign(page, size)
    const slot = await inFrame(page, inspector(page))
    expectNear(slot, kitSlot, 'slot')
    expectNear(await inFrame(page, frameTable(page)), kitTable, 'table')
    const t = await rect(frameTable(page))
    const bar = await rect(spreadBar(page))
    expect(bar.x).toBeGreaterThanOrEqual(t.x)
    expect(bar.x + bar.width).toBeLessThanOrEqual(t.x + t.width)
    expect(
      Math.abs(bar.x + bar.width / 2 - (t.x + t.width / 2)),
    ).toBeLessThanOrEqual(0.5)
    const paper = await rect(page.locator('.pk-design-paper'))
    expect(paper.x).toBeGreaterThanOrEqual(t.x)
    expect(paper.x + paper.width).toBeLessThanOrEqual(t.x + t.width)
    // the panel is painted at the right edge, over nothing of the table
    const s = await rect(inspector(page))
    expect(await topAt(page, s.x + 150, s.y + 30, 'aside.pk-frame-insp')).toBe(
      true,
    )
    await expectNoPageScroll(page)
  })
}
