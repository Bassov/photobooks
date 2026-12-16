import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import { pixelsAt } from './fixtures/paintProbe'

// Designer Spec rd-prod-w5 §7 P36a (polka-endpapers), Musts N1–N3, N5: the new
// editor's Endpaper screen against the kit's `endpapers` scenarios at
// 1440 × 900, rects and type within 0.5 px, the same words; N1 and N2's
// visible states read paint. N4 (the whole book's endpaper cells) and the
// `plan/PlanHost.tsx` line that opens the screen from them are P36b's: until it
// lands no product path reaches the screen, so every case here is
// `test.fixme('needs P36b PlanHost line')` and the screen's unit tests
// (`EndpaperScreen.test.tsx`, `useEndpaperPhoto.test.ts`) stand in.

const NEEDS = 'needs P36b PlanHost line'
const SLUG = 'endpapers'
const SIZE = { width: 1440, height: 900 }

interface Box {
  [key: string]: number | string
  x: number
  y: number
  w: number
  h: number
  size: string
  weight: string
  text: string
}

interface Api {
  getBookStoreSnapshot: () => {
    book: {
      gallery: string[]
      spreads: { id: string; frames: { id: string; assetId?: string }[] }[]
      endpapers: Record<'front' | 'back', { assetId?: string }>
      settings: { endpapers: { same: boolean } }
    }
  }
  dispatchBookOpForTests: (op: Record<string, unknown>) => void
}

const paper = (page: Page) => page.locator('.pk-endsheet-paper')
const words = (page: Page) => page.locator('.pk-endsheet-words')
const ring = (page: Page) => page.locator('.pk-endphoto-ring')
const sameSwitch = (page: Page) => page.getByRole('switch')
const tray = (page: Page) => page.locator('.pk-frame-tray > .pk-tray')
const tile = (page: Page, id: string) =>
  tray(page).locator(`[data-photo="${id}"]`)
/** The whole book's endpaper cells: the front's first, the back's last (P36b opens them). */
const endpaperCell = (page: Page, side: 'front' | 'back') =>
  side === 'front'
    ? page.locator('.pk-fp-endpaper').first()
    : page.locator('.pk-fp-endpaper').last()

/** `value`, or a failed run naming `what`. */
function need<T>(value: T | null | undefined, what: string): T {
  if (value === null || value === undefined) throw new Error(`no ${what}`)
  return value
}

async function boxOf(locator: Locator) {
  return need(await locator.boundingBox(), 'box')
}

const SHEET_PARTS = [
  '.pk-endsheet',
  '.pk-endsheet-words',
  '.pk-endsheet .pk-tnote',
  '.pk-endbar',
] as const

/** Rects of the parts under `sels`, relative to the frame, with their type and words. */
function measure(page: Page, sels: readonly string[]): Promise<Box[]> {
  return page.evaluate((sels) => {
    const frame = document.querySelector('.pk-frame')
    if (!frame) throw new Error('no frame')
    const o = frame.getBoundingClientRect()
    const round = (v: number) => Math.round(v * 100) / 100
    return sels.flatMap((sel) =>
      [...document.querySelectorAll(sel)].map((el) => {
        const r = el.getBoundingClientRect()
        const cs = getComputedStyle(el)
        return {
          sel,
          x: round(r.x - o.x),
          y: round(r.y - o.y),
          w: round(r.width),
          h: round(r.height),
          size: cs.fontSize,
          weight: cs.fontWeight,
          text: el.children.length === 0 ? el.textContent : '',
        }
      }),
    )
  }, sels)
}

/** Every number within 0.5 px, every word the same. */
function expectParity(product: Box[], kit: Box[]) {
  expect(product.length, 'part count').toBe(kit.length)
  kit.forEach((k, i) => {
    for (const [key, want] of Object.entries(k)) {
      const got = product[i]?.[key]
      if (typeof want === 'number') {
        expect(
          Math.abs((got as number) - want),
          `${String(k.sel)} ${String(i)}.${key}: ${String(got)} vs ${String(want)}`,
        ).toBeLessThanOrEqual(0.5)
      } else {
        expect(got, `${String(k.sel)} ${String(i)}.${key}`).toBe(want)
      }
    }
  })
}

/** The kit's scenario at the window's size (`#/full` stands a bar above the frame); its book colour. */
async function openKit(page: Page, scenario: string) {
  await page.setViewportSize(SIZE)
  await page.goto(
    `/uikit/#/full/${SLUG}?scenario=${encodeURIComponent(scenario)}&still=1`,
  )
  await expect(paper(page)).toBeVisible()
  const top = await page
    .locator('.pk-frame')
    .evaluate((el) => el.getBoundingClientRect().y)
  await page.setViewportSize({ ...SIZE, height: SIZE.height + top })
  await page.evaluate(() => document.fonts.ready)
  return paper(page).evaluate((el) =>
    (el as HTMLElement).style.getPropertyValue('--pk-book').trim(),
  )
}

async function dispatch(page: Page, op: Record<string, unknown>) {
  await page.evaluate((bookOp) => {
    const a = window.__photobooksProject as unknown as Api | undefined
    if (!a) throw new Error('no test api')
    a.dispatchBookOpForTests(bookOp)
  }, op)
}

const book = (page: Page) =>
  page.evaluate(() => {
    const a = window.__photobooksProject as unknown as Api | undefined
    if (!a) throw new Error('no test api')
    const b = a.getBookStoreSnapshot().book
    return {
      gallery: b.gallery,
      free: b.gallery.filter(
        (id) => !b.spreads.some((s) => s.frames.some((f) => f.assetId === id)),
      ),
      endpapers: b.endpapers,
      same: b.settings.endpapers.same,
    }
  })

/** The painter fixture's book in `colour`, 280 × 210, endpapers on, its Endpaper screen of `side`. */
async function openProduct(page: Page, side: 'front' | 'back', colour: string) {
  await page.setViewportSize(SIZE)
  await page.goto('/?ui=polka&fixture=painter&spreads=13')
  await expect(page.locator('header.pk-topbar')).toBeVisible()
  await expect
    .poll(async () => (await book(page)).gallery.length)
    .toBeGreaterThan(1)
  await dispatch(page, { type: 'setTrim', widthMm: 280, heightMm: 210 })
  await dispatch(page, { type: 'setEndpapersEnabled', enabled: true })
  await dispatch(page, { type: 'setCoverStyle', patch: { backFill: colour } })
  await endpaperCell(page, side).click()
  await expect(paper(page)).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  await page.mouse.move(2, 2)
}

/** The sheet's colour at its left half's middle, under no words and no photo. */
async function tintAt(page: Page) {
  const s = await boxOf(paper(page))
  const [px] = await pixelsAt(paper(page), [
    { x: Math.floor(s.width * 0.2), y: Math.floor(s.height * 0.3) },
  ])
  return need(px, 'pixel').slice(0, 3)
}

test.describe('N1 a plain sheet: rect, tint, the words', () => {
  for (const [scenario, side] of [
    ['Plain', 'front'],
    ['Back endpaper', 'back'],
    ['Plain, dark book', 'front'],
    ['Plain, the blue book', 'front'],
  ] as const) {
    test(scenario, async ({ page }) => {
      test.fixme(true, NEEDS)
      const colour = await openKit(page, scenario)
      const kit = await measure(page, SHEET_PARTS)
      const kitTint = await tintAt(page)
      const kitTone = await words(page).getAttribute('data-tone')
      await openProduct(page, side, colour)
      expectParity(await measure(page, SHEET_PARTS), kit)
      // painted: the tint within one step a channel of the kit's
      const tint = await tintAt(page)
      tint.forEach((c, i) => {
        expect(
          Math.abs(c - need(kitTint[i], 'kit channel')),
        ).toBeLessThanOrEqual(1)
      })
      await expect(words(page)).toHaveAttribute(
        'data-tone',
        need(kitTone, 'tone'),
      )
      await expect(paper(page)).toHaveAccessibleName(
        `${side === 'front' ? 'Front' : 'Back'} endpaper, plain`,
      )
    })
  }
})

test.describe('N2 the photo across the sheet', () => {
  test('With a photo; selected: the ring and the bar; the paint is the photo', async ({
    page,
  }) => {
    test.fixme(true, NEEDS)
    const colour = await openKit(page, 'With a photo, selected')
    const kitSel = await measure(page, [
      '.pk-endphoto-ring',
      '.pk-endphoto-sel .pk-pbar',
    ])
    await openProduct(page, 'front', colour)
    // read while the sheet is still plain
    const plain = await tintAt(page)
    const id = need((await book(page)).free[0], 'a photo in no frame')
    await dispatch(page, {
      type: 'setEndpaperPhoto',
      side: 'front',
      assetId: id,
    })
    await expect(words(page)).toHaveCount(0)
    await expect(page.locator('.pk-endphoto img')).toBeVisible()
    // painted: the photo, not the plain tint, at the sheet's left half
    expect(await tintAt(page)).not.toEqual(plain)
    await paper(page).click()
    await expect(ring(page)).toBeVisible()
    expectParity(
      await measure(page, ['.pk-endphoto-ring', '.pk-endphoto-sel .pk-pbar']),
      kitSel,
    )
  })

  test('Photo carried over the sheet: the sheet lights; the drop lies across it, no tick in the tray (N5)', async ({
    page,
  }) => {
    test.fixme(true, NEEDS)
    const colour = await openKit(page, 'Plain')
    await openProduct(page, 'front', colour)
    const id = need((await book(page)).free[0], 'a photo in no frame')
    const from = await boxOf(tile(page, id))
    const s = await boxOf(paper(page))
    await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2)
    await page.mouse.down()
    await page.mouse.move(s.x + s.width * 0.4, s.y + s.height * 0.5, {
      steps: 8,
    })
    await expect(paper(page)).toHaveAttribute('data-target', '')
    await page.mouse.up()
    await expect
      .poll(async () => (await book(page)).endpapers.front.assetId)
      .toBe(id)
    expect((await book(page)).endpapers.back.assetId).toBe(id)
    await expect(tile(page, id)).not.toHaveAttribute('data-placed', '')
  })

  test('Photo removed: the plain sheet, the toast, its Undo lays it back', async ({
    page,
  }) => {
    test.fixme(true, NEEDS)
    const colour = await openKit(page, 'Photo removed')
    await openProduct(page, 'front', colour)
    const id = need((await book(page)).free[0], 'a photo in no frame')
    await dispatch(page, {
      type: 'setEndpaperPhoto',
      side: 'front',
      assetId: id,
    })
    await paper(page).click()
    await page.getByRole('button', { name: 'Remove' }).click()
    await expect(
      page.getByText('Photo removed from the endpaper'),
    ).toBeVisible()
    await expect(words(page)).toBeVisible()
    await expect(paper(page)).toBeFocused()
    await page.getByRole('button', { name: 'Undo' }).click()
    await expect
      .poll(async () => (await book(page)).endpapers.front.assetId)
      .toBe(id)
  })
})

test('N3 Switch off: the back differs; the switch is one undo step', async ({
  page,
}) => {
  test.fixme(true, NEEDS)
  const colour = await openKit(page, 'Switch off: the back differs')
  const kit = await measure(page, SHEET_PARTS)
  await openProduct(page, 'back', colour)
  const id = need((await book(page)).free[0], 'a photo in no frame')
  await dispatch(page, { type: 'setEndpaperPhoto', side: 'front', assetId: id })
  await expect(paper(page)).toHaveAccessibleName('Back endpaper, photo')
  await sameSwitch(page).click()
  await expect(sameSwitch(page)).not.toBeChecked()
  expect((await book(page)).same).toBe(false)
  await page.keyboard.press('ControlOrMeta+z')
  await expect.poll(async () => (await book(page)).same).toBe(true)
  await sameSwitch(page).click()
  await dispatch(page, {
    type: 'setEndpaperPhoto',
    side: 'back',
    assetId: undefined,
  })
  await expect(paper(page)).toHaveAccessibleName('Back endpaper, plain')
  expectParity(await measure(page, SHEET_PARTS), kit)
})
