import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import { pixelsAt } from './fixtures/paintProbe'

// Designer Spec rd-prod-w5 §6 (P35b polka-cover-design-bar), Musts G1–G4: the
// Cover bar's Design and Colour groups in the new editor against the kit's
// `cover-editor` scenarios at 1440 × 900, rects within 0.5 px. The test book
// is 280 × 210 mm, 110 pages, with the kit sample's words; its design and
// colour are picked in the bar. D8: one interface size. D9: the title is set
// in the book's faces (Lora, Inter), the kit's sample in Schibsted Grotesk, so
// the title's width is not compared.

const SLUG = 'cover-editor'
const SIZE = { width: 1440, height: 900 }
const NEAR_BLACK = '#1d1d1f'
const BLUE = '#1f5a73'

type Box = Record<string, number | string>

/** The kit sample's words. */
interface Sample {
  title: string
  back: string
  spine: string
}

type Letter = 'A' | 'B' | 'C' | 'D'

const DESIGN_NAMES: Record<Letter, string> = {
  A: 'Photo all over',
  B: 'Cloth with a photo',
  C: 'Type only',
  D: 'Photo with a title band',
}

const front = (page: Page) =>
  page.locator('.pk-coverset-face[data-face="front"] .pk-cover')
const place = (page: Page, which: 'title' | 'back') =>
  page.locator(`.pk-covertext[data-place="${which}"]`)
const spine = (page: Page) => page.locator('.pk-spine')
const coverCell = (page: Page) =>
  page.locator('.pk-fp-grid > .pk-fp-cell[data-kind="cover"]')
const swatch = (page: Page, colour: string) =>
  page
    .getByRole('group', { name: 'Colour' })
    .getByRole('button', { name: colour })

function need<T>(value: T | null | undefined, what = 'value'): T {
  if (value === null || value === undefined) throw new Error(`no ${what}`)
  return value
}

/** Rects of the parts under `sels` relative to the frame, their type, and every mark's tone and paint style. */
function measure(page: Page, sels: readonly string[]): Promise<Box[]> {
  return page.evaluate((sels) => {
    const frame = document.querySelector('.pk-frame')
    if (!frame) throw new Error('no frame')
    const o = frame.getBoundingClientRect()
    const round = (v: number) => Math.round(v * 100) / 100
    return sels.flatMap((sel) =>
      [...document.querySelectorAll<HTMLElement>(sel)].map((el) => {
        const r = el.getBoundingClientRect()
        const cs = getComputedStyle(el)
        return {
          sel,
          x: round(r.x - o.x),
          y: round(r.y - o.y),
          w: round(r.width),
          h: round(r.height),
          size: cs.fontSize,
        }
      }),
    )
  }, sels)
}

/** The marks' tone: each text place, the spine and the photo's selection, their state, colour and rings. */
function tones(page: Page): Promise<Box[]> {
  return page.evaluate(() => {
    const sels = [
      '.pk-covertext',
      '.pk-covertext-box',
      '.pk-spine',
      '.pk-spine-mark',
      '.pk-coverphoto',
      '.pk-coverphoto-ring',
      '.pk-coverset-face[data-face="front"] .pk-cover-title',
    ]
    return sels.flatMap((sel) =>
      [...document.querySelectorAll<HTMLElement>(sel)].map((el) => {
        const cs = getComputedStyle(el)
        const own = el.closest<HTMLElement>('.pk-covertext')
        return {
          sel,
          place: own?.dataset.place ?? '',
          state: el.dataset.state ?? '',
          tone: el.dataset.tone ?? '',
          color: cs.color,
          shadow: cs.boxShadow,
          outline: `${cs.outlineStyle} ${cs.outlineWidth} ${cs.outlineColor}`,
        }
      }),
    )
  })
}

/** Every number within 0.5 px, every word the same; `skip(box, key)` leaves a key out. */
function expectParity(
  product: Box[],
  kit: Box[],
  skip: (b: Box, key: string) => boolean = () => false,
) {
  expect(
    product.map((b) => b.sel),
    'parts',
  ).toEqual(kit.map((b) => b.sel))
  const off = kit.flatMap((k, i) =>
    Object.entries(k).flatMap(([key, want]) => {
      const got = product[i]?.[key]
      const same =
        skip(k, key) ||
        (typeof want === 'number'
          ? Math.abs((got as number) - want) <= 0.5
          : got === want)
      return same
        ? []
        : [
            `${String(k.sel)} ${String(i)}.${key}: ${String(got)} vs ${String(want)}`,
          ]
    }),
  )
  expect(off).toEqual([])
}

/** The kit's scenario, its frame at the window's size (`#/full` stands a bar above it). */
async function openKit(page: Page, scenario: string) {
  await page.setViewportSize(SIZE)
  await page.goto(
    `/uikit/#/full/${SLUG}?scenario=${encodeURIComponent(scenario)}&still=1`,
  )
  await expect(page.locator('.pk-coverset')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  const top = await page
    .locator('.pk-frame')
    .evaluate((el) => el.getBoundingClientRect().y)
  await page.setViewportSize({ ...SIZE, height: SIZE.height + top })
  await page.evaluate(() => document.fonts.ready)
}

/** The sample's words, read off the kit's `Cover` at rest. */
async function kitSample(page: Page): Promise<Sample> {
  await openKit(page, 'Cover')
  const words = async (el: Locator) =>
    ((await el.getAttribute('aria-label')) ?? '').replace(/^[^:]+: /, '')
  return {
    title: await words(place(page, 'title')),
    back: await words(place(page, 'back')),
    spine: await words(spine(page)),
  }
}

async function dispatch(page: Page, op: Record<string, unknown>) {
  await page.evaluate((bookOp) => {
    const api = window.__photobooksProject
    if (!api?.dispatchBookOpForTests) throw new Error('no test api')
    api.dispatchBookOpForTests(bookOp)
  }, op)
}

/** The open book's cover style and front photo, as the store holds them. */
function coverOf(
  page: Page,
): Promise<{ style: Record<string, unknown>; photo: string | undefined }> {
  return page.evaluate(() => {
    // the seam carries the book store's snapshot; its e2e type leaves it out
    const api = window.__photobooksProject as unknown as
      | {
          getBookStoreSnapshot: () => {
            book: {
              cover: {
                style: Record<string, unknown>
                front: { assetId?: string }
              }
            }
          }
        }
      | undefined
    if (!api) throw new Error('no test api')
    const { cover } = api.getBookStoreSnapshot().book
    return { style: cover.style, photo: cover.front.assetId }
  })
}

/** `?ui=polka&fixture=painter`: the fixture's book, 280 × 210, 110 pages, the sample's words, a photo on its front
 *  when `photo`, on the Cover. */
async function openCover(page: Page, sample: Sample, photo: boolean) {
  await page.setViewportSize(SIZE)
  await page.goto('/?ui=polka&fixture=painter&spreads=13')
  await expect(page.locator('header.pk-topbar')).toBeVisible()
  const gallery = () =>
    page.evaluate(() => {
      const api = window.__photobooksProject as unknown as
        | { getBookStoreSnapshot: () => { book: { gallery: string[] } } }
        | undefined
      return api?.getBookStoreSnapshot().book.gallery ?? []
    })
  await expect.poll(async () => (await gallery()).length).toBeGreaterThan(0)
  await dispatch(page, { type: 'setTrim', widthMm: 280, heightMm: 210 })
  await dispatch(page, { type: 'setPageCount', pages: 110 })
  const [first] = await gallery()
  await dispatch(
    page,
    photo
      ? { type: 'setCoverPhoto', assetId: first }
      : { type: 'removeCoverPhoto' },
  )
  const words = { front: sample.title, back: sample.back, spine: sample.spine }
  for (const [panel, text] of Object.entries(words)) {
    await dispatch(page, { type: 'setCoverText', panel, text })
  }
  await expect(coverCell(page)).toBeVisible()
  await coverCell(page).locator('.pk-fp-paper').click()
  await expect(page.locator('.pk-coverset')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  await page.mouse.move(2, 2)
}

/** The pointer off a bar button, and the button back at rest: its hover lift (`translateY(-2px)` on a design,
 *  `scale(1.14)` on a swatch) eases back over `--t-state`, and a ring read mid-ease lands on other pixels. */
async function leaveBar(page: Page, button: Locator) {
  await page.mouse.move(2, 2)
  await expect(button).not.toHaveAttribute('data-hovered')
  await expect
    .poll(() => button.evaluate((el) => el.getAnimations().length))
    .toBe(0)
}

/** A pick in the bar's Design group, then the pointer off it (its tooltip gone). */
async function pickDesign(page: Page, letter: Letter) {
  const button = page
    .getByRole('group', { name: 'Design' })
    .getByRole('button', { name: DESIGN_NAMES[letter] })
  await button.click()
  await expect(front(page)).toHaveAttribute('data-design', letter)
  await leaveBar(page, button)
}

/** A pick in the bar's Colour group, then the pointer off it. */
async function pickColour(page: Page, colour: string) {
  await swatch(page, colour).click()
  await expect(swatch(page, colour)).toHaveAttribute('aria-pressed', 'true')
  await leaveBar(page, swatch(page, colour))
}

/** The front's parts: the face, the plate, the photo's places, the band and the title. */
const FRONT_PARTS = [
  '.pk-coverset-face[data-face="front"] .pk-cover',
  '.pk-coverset-face[data-face="front"] .pk-cover-plate',
  '.pk-coverset-face[data-face="front"] .pk-cover-top',
  '.pk-coverset-face[data-face="front"] .pk-cover-band',
  '.pk-coverset-face[data-face="front"] .pk-cover-low',
  '.pk-coverset-face[data-face="front"] .pk-cover-title',
] as const

/** The title's width follows its face (D9), and so does a centred title's left (Cloth with a photo). */
const faceDriven = (letter: Letter) => (b: Box, key: string) =>
  String(b.sel).endsWith('.pk-cover-title') &&
  (key === 'w' || (letter === 'B' && key === 'x'))

const rgb = (hex: string) => [
  parseInt(hex.slice(1, 3), 16),
  parseInt(hex.slice(3, 5), 16),
  parseInt(hex.slice(5, 7), 16),
]

function expectColour(got: number[], want: number[], at = '') {
  want.forEach((v, i) => {
    expect(
      Math.abs((got[i] ?? -1) - v),
      `${String(got)} vs ${String(want)} ${at}`.trim(),
    ).toBeLessThanOrEqual(2)
  })
}

/**
 * The painted pixel centred `dx` px left of a part's box, at its middle (read on the frame). The probe rounds to the
 * pixel whose left edge is nearest, so the point steps back half a pixel: on a box at a half pixel (the bar's
 * swatches stand at x.5) `dx` itself would round onto the 2 px line's anti-aliased edge, a blend that differs by
 * raster, not its paint.
 */
async function pixelLeftOf(el: Locator, dx: number): Promise<number[]> {
  const frame = el.page().locator('.pk-frame')
  const b = need(await el.boundingBox(), 'box')
  const f = need(await frame.boundingBox(), 'frame')
  const [px] = await pixelsAt(frame, [
    { x: b.x - dx - 0.5 - f.x, y: b.y + b.height / 2 - f.y },
  ])
  return px ?? []
}

/**
 * The double ring of the bar's current swatch: the solid ink of its 2 px line (2 to 4 px off the swatch's left edge,
 * past the 2 px surface gap), read as the darkest pixel across that band at the swatch's middle. Returns the pixel,
 * the band and the boxes it was read in, for the failure message.
 */
async function ringBand(
  page: Page,
  colour: string,
): Promise<{ px: number[]; band: number[][]; at: string }> {
  const frame = page.locator('.pk-frame')
  const b = need(await swatch(page, colour).boundingBox(), 'box')
  const f = need(await frame.boundingBox(), 'frame')
  const band = await pixelsAt(
    frame,
    [1, 2, 3, 4, 5].map((dx) => ({
      x: b.x - dx - 0.5 - f.x,
      y: b.y + b.height / 2 - f.y,
    })),
  )
  const ink = (c: number[]) => (c[0] ?? 0) + (c[1] ?? 0) + (c[2] ?? 0)
  const px = band.reduce((a, c) => (ink(c) < ink(a) ? c : a))
  return {
    px,
    band,
    at: `swatch ${String(b.x)},${String(b.y)} frame ${String(f.x)},${String(f.y)} band ${JSON.stringify(band)}`,
  }
}

/**
 * The swatch ring once the bar is still: its finite animations and transitions ended, then two reads in a row the
 * same band. A ring read while the bar still eases (the kit page's first frames, a swatch's lift easing back) is a
 * blend a few levels off its paint, and lands on either side of the tolerance from run to run.
 */
async function swatchRing(
  page: Page,
  colour: string,
): Promise<{ px: number[]; at: string }> {
  await expect
    .poll(() =>
      page
        .locator('.pk-coverbar')
        .evaluate(
          (el) =>
            el
              .getAnimations({ subtree: true })
              .filter((a) => a.effect?.getComputedTiming().endTime !== Infinity)
              .length,
        ),
    )
    .toBe(0)
  let last = ''
  let read = await ringBand(page, colour)
  await expect
    .poll(async () => {
      last = JSON.stringify(read.band)
      read = await ringBand(page, colour)
      return JSON.stringify(read.band) === last
    })
    .toBe(true)
  return { px: read.px, at: read.at }
}

/** How the product reaches a "Dark colour: …" scenario's start once its design and colour are picked, and the mark
 *  whose paint is read (a pixel `dx` px left of it). */
interface DarkCase {
  scenario: string
  colour: string
  design: Letter
  photo: boolean
  start: (page: Page) => Promise<void>
  mark?: { at: (page: Page) => Locator; dx: number }
}

const typeIn = (which: 'title' | 'back') => async (page: Page) => {
  await place(page, which).click()
  await expect(place(page, which)).toHaveAttribute('data-state', 'typed')
}
const typedBox = (which: 'title' | 'back') => ({
  at: (page: Page) => place(page, which).locator('.pk-covertext-box'),
  dx: 1,
})

/** The case's mark's painted pixel; none when its paint is not compared. */
const markPixel = (page: Page, c: DarkCase): Promise<number[]> =>
  c.mark ? pixelLeftOf(c.mark.at(page), c.mark.dx) : Promise.resolve([])

/** The front's `data-photo` the kit's scenario draws: `none` for a bare place, absent with a photo. */
const bareOf = (photo: boolean): string | null => (photo ? null : 'none')

const DARK: readonly DarkCase[] = [
  {
    scenario: 'Dark colour: text typed',
    colour: NEAR_BLACK,
    design: 'A',
    photo: true,
    start: typeIn('back'),
    mark: typedBox('back'),
  },
  {
    scenario: 'Dark colour: the blue, text typed',
    colour: BLUE,
    design: 'A',
    photo: true,
    start: typeIn('back'),
    mark: typedBox('back'),
  },
  {
    scenario: 'Dark colour: title typed on the cloth',
    colour: NEAR_BLACK,
    design: 'B',
    photo: true,
    start: typeIn('title'),
    mark: typedBox('title'),
  },
  {
    // the title's ring stands on the photograph: the photos differ, so its style is compared, not its pixels
    scenario: 'Dark colour: title typed on a photograph',
    colour: NEAR_BLACK,
    design: 'A',
    photo: true,
    start: typeIn('title'),
  },
  {
    scenario: 'Dark colour: title typed on the band',
    colour: NEAR_BLACK,
    design: 'D',
    photo: true,
    start: typeIn('title'),
    mark: typedBox('title'),
  },
  {
    scenario: 'Dark colour: text under the pointer',
    colour: NEAR_BLACK,
    design: 'A',
    photo: true,
    start: async (page) => {
      await place(page, 'back').hover()
      await expect(place(page, 'back')).toHaveAttribute('data-state', 'hover')
    },
  },
  {
    scenario: 'Dark colour: empty text places',
    colour: NEAR_BLACK,
    design: 'A',
    photo: true,
    start: async (page) => {
      for (const panel of ['front', 'back', 'spine']) {
        await dispatch(page, { type: 'setCoverText', panel, text: '' })
      }
      await expect(place(page, 'back')).toHaveText('Add text on the back')
    },
  },
  {
    scenario: 'Dark colour: keyboard focus on a text',
    colour: NEAR_BLACK,
    design: 'A',
    photo: true,
    start: async (page) => {
      await place(page, 'back').click()
      await page.keyboard.press('Escape')
      await expect(place(page, 'back')).toBeFocused()
      // the pointer off the place: the kit's still has no box under it
      await page.mouse.move(2, 2)
      await expect(place(page, 'back')).toHaveAttribute('data-state', 'rest')
    },
    // the keyboard's 2 px ring, 2 px out: its middle 3 px left of the text's box
    mark: { at: (page) => place(page, 'back'), dx: 3 },
  },
  {
    scenario: 'Dark colour: spine under the pointer',
    colour: NEAR_BLACK,
    design: 'A',
    photo: true,
    start: async (page) => {
      await spine(page).hover()
      await expect(spine(page)).toHaveAttribute('data-state', 'hover')
    },
  },
  {
    scenario: 'Dark colour: spine typed',
    colour: NEAR_BLACK,
    design: 'A',
    photo: true,
    start: async (page) => {
      await spine(page).click()
      await expect(spine(page)).toHaveAttribute('data-state', 'typed')
    },
    mark: { at: (page) => spine(page), dx: 1 },
  },
  {
    scenario: 'Dark colour: photo selected',
    colour: NEAR_BLACK,
    design: 'B',
    photo: true,
    start: async (page) => {
      const key = page.getByRole('button', { name: 'Cover photo' })
      await key.focus()
      await page.keyboard.press('Enter')
      await expect(page.locator('.pk-coverphoto-ring')).toBeVisible()
      await page.mouse.move(2, 2)
    },
    // the pair of lines at the front's edge: the light one just inside
    mark: { at: (page) => page.locator('.pk-coverphoto-ring'), dx: -1 },
  },
]

test.describe('polka Cover: designs and colours', () => {
  let sample: Sample

  test.beforeEach(async ({ page }) => {
    sample = await kitSample(page)
  })

  // the kit has no Cloth with a photo at rest with its photo: its bare plate is the sample photo's 4 : 3, as the
  // product's is while its photo's size is unknown, so the bare scenario gives that design's rects
  for (const [scenario, letter, photo] of [
    ['Cloth with a photo, no photo', 'B', false],
    ['Title band, no photo', 'D', false],
    ['Type only', 'C', true],
    ['Cover', 'A', true],
    ['Cloth with a photo, no photo', 'B', true],
    ['Dark colour: title typed on the band', 'D', true],
  ] as const) {
    test(`G1 ${scenario}, the product's front ${photo ? 'with' : 'without'} a photo: the front's parts at the kit rects`, async ({
      page,
    }) => {
      await openKit(page, scenario)
      const kit = await measure(page, FRONT_PARTS)
      await openCover(page, sample, photo)
      await pickDesign(page, letter)
      // the bare place: `none` with no photo, no state with one
      expect(await front(page).getAttribute('data-photo')).toBe(bareOf(photo))
      expectParity(await measure(page, FRONT_PARTS), kit, faceDriven(letter))
      // the design is saved as the book's word
      expect((await coverOf(page)).style.design).toBe(
        { A: 'photo', B: 'cloth-photo', C: 'type', D: 'band' }[letter],
      )
    })
  }

  for (const c of DARK) {
    test(`G2 ${c.scenario}: the words' tone, the rings, the bar's swatch ring, painted`, async ({
      page,
    }) => {
      await openKit(page, c.scenario)
      const kit = await tones(page)
      const kitMark = await markPixel(page, c)
      const kitRing = await swatchRing(page, c.colour)
      await openCover(page, sample, c.photo)
      await pickDesign(page, c.design)
      await pickColour(page, c.colour)
      await c.start(page)
      expectParity(await tones(page), kit)
      // a case with no mark to read reads nothing: an empty colour compares nothing
      expectColour(await markPixel(page, c), kitMark)
      // the bar's edge: the picked swatch's double ring in ink, painted as the kit's
      const ring = await swatchRing(page, c.colour)
      expectColour(ring.px, kitRing.px, `${ring.at} | kit ${kitRing.at}`)
      expect(ring.px.slice(0, 3)).not.toEqual(rgb(c.colour))
    })
  }

  test('G2 a colour picked while the photo is selected redraws its ring at once', async ({
    page,
  }) => {
    await openCover(page, sample, true)
    await pickDesign(page, 'B')
    // a light cloth first: the ring is the single ink line
    await pickColour(page, '#eee6df')
    await page.getByRole('button', { name: 'Cover photo' }).focus()
    await page.keyboard.press('Enter')
    await expect(page.locator('.pk-coverphoto')).not.toHaveAttribute(
      'data-tone',
      'light',
    )
    await swatch(page, NEAR_BLACK).click()
    await expect(page.locator('.pk-coverphoto')).toHaveAttribute(
      'data-tone',
      'light',
    )
    await expect(page.locator('.pk-coverphoto-ring')).toBeVisible()
  })

  test('G3 a design pick and a colour pick are one undo step each', async ({
    page,
  }) => {
    await openCover(page, sample, true)
    expect((await coverOf(page)).style).not.toHaveProperty('design')
    const cloth = (await coverOf(page)).style.backFill
    await pickDesign(page, 'D')
    await pickColour(page, BLUE)
    expect((await coverOf(page)).style).toMatchObject({
      design: 'band',
      backFill: BLUE,
    })
    await page.keyboard.press('Control+z')
    await expect
      .poll(async () => (await coverOf(page)).style.backFill)
      .toBe(cloth)
    expect((await coverOf(page)).style.design).toBe('band')
    await expect(front(page)).toHaveAttribute('data-design', 'D')
    await page.keyboard.press('Control+z')
    await expect
      .poll(async () => (await coverOf(page)).style)
      .not.toHaveProperty('design')
    // no saved design: a front with a photo reads Photo all over (R4)
    await expect(front(page)).toHaveAttribute('data-design', 'A')
    // the cloth painted back in the book's colour on the spine
    const sp = page.locator('.pk-coverset-face[data-face="spine"]')
    const box = need(await sp.boundingBox(), 'spine')
    const [mid] = await pixelsAt(sp, [{ x: 2, y: box.height / 2 }])
    expectColour(mid ?? [], rgb(String(cloth)))
  })
})

/** Every stored book.json of the e2e OPFS library, as text. */
function storedBooks(page: Page): Promise<string[]> {
  return page.evaluate(async () => {
    const root = await navigator.storage.getDirectory()
    const lib = await root.getDirectoryHandle('photobooks-e2e-library')
    const books = await lib.getDirectoryHandle('books')
    const out: string[] = []
    for await (const entry of books.values()) {
      if (entry.kind !== 'directory') continue
      try {
        const file = await entry.getFileHandle('book.json')
        out.push(await (await file.getFile()).text())
      } catch {
        // a book folder mid-write or without book.json yet
      }
    }
    return out.sort()
  })
}

test('G4 a book with no design, its Cover opened and closed: the file’s bytes unchanged', async ({
  page,
}) => {
  await page.setViewportSize(SIZE)
  await page.goto('/?ui=polka&testLibrary')
  await expect(page.locator('main.po-root')).toHaveAttribute(
    'data-surface',
    'editor',
  )
  await expect
    .poll(() =>
      page.evaluate(() => {
        const s = window.__photobooksProject?.getSnapshot() as
          | { restorePending: boolean; actionBusy: boolean; bookId: unknown }
          | undefined
        return (
          s !== undefined &&
          !s.restorePending &&
          !s.actionBusy &&
          s.bookId !== null
        )
      }),
    )
    .toBe(true)
  // the file as opened: on disk, no design in it
  await expect.poll(async () => (await storedBooks(page)).length).toBe(1)
  const before = await storedBooks(page)
  expect(before[0]).not.toContain('"design"')
  await coverCell(page).locator('.pk-fp-paper').click()
  await expect(page.locator('.pk-coverset')).toBeVisible()
  // the bar reads the book's design by R4 and writes nothing
  await expect(
    page
      .getByRole('group', { name: 'Design' })
      .getByRole('button', { name: 'Type only' }),
  ).toHaveAttribute('aria-pressed', 'true')
  expect((await coverOf(page)).style).not.toHaveProperty('design')
  // the Cover closed to the whole book, the book closed to the books
  await page
    .locator('header.pk-topbar')
    .getByRole('button', { name: 'Whole book', exact: true })
    .click()
  await expect(page.locator('.pk-coverset')).toHaveCount(0)
  await page
    .locator('header.pk-topbar')
    .getByRole('button', { name: 'Books' })
    .click()
  await expect(page.locator('main.po-root')).not.toHaveAttribute(
    'data-surface',
    'editor',
  )
  expect(await storedBooks(page)).toEqual(before)
})
