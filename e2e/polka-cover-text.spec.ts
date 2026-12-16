import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import { pixelsAt } from './fixtures/paintProbe'

// Designer Spec rd-prod-w5 §5 (P34b polka-cover-text), Musts X1–X3: the
// Cover's texts typed in place against the kit's `cover-editor` scenarios,
// rects and type within 0.5 px. The test book is 280 × 210 mm, 110 pages; its
// cover takes the kit sample's words and cloth so the places measure alike.
// X4 (the whole book's Back cover cell) waits for its PlanHost line.

const SLUG = 'cover-editor'

interface Box {
  [key: string]: number | string
  x: number
  y: number
  w: number
  h: number
}

/** The kit sample's cover: its words and its cloth. */
interface Sample {
  title: string
  back: string
  spine: string
  colour: string
}

const place = (page: Page, which: 'title' | 'back') =>
  page.locator(`.pk-covertext[data-place="${which}"]`)
const spine = (page: Page) => page.locator('.pk-spine')
const coverCell = (page: Page) =>
  page.locator('.pk-fp-grid > .pk-fp-cell[data-kind="cover"]')

/** The text places, their marks and the spine's field: rects relative to the frame, type, state and tone. */
const PARTS = [
  '.pk-covertext',
  '.pk-covertext-box',
  '.pk-covertext-caret',
  '.pk-spine',
  '.pk-spine-mark',
  '.pk-spinefield',
] as const

function measure(page: Page): Promise<Box[]> {
  return page.evaluate((sels) => {
    const frame = document.querySelector('.pk-frame')
    if (!frame) throw new Error('no frame')
    const o = frame.getBoundingClientRect()
    const round = (v: number) => Math.round(v * 100) / 100
    return sels.flatMap((sel) =>
      [...document.querySelectorAll<HTMLElement>(sel)].map((el) => {
        const r = el.getBoundingClientRect()
        const cs = getComputedStyle(el)
        // a mark's place: its offset and growth against the text's own box
        const own = el.closest<HTMLElement>('.pk-covertext')
        const p = (own ?? el).getBoundingClientRect()
        return {
          sel,
          place: own?.dataset.place ?? '',
          x: round(r.x - o.x),
          y: round(r.y - o.y),
          w: round(r.width),
          h: round(r.height),
          inX: round(r.x - p.x),
          inW: round(r.width - p.width),
          size: cs.fontSize,
          family: cs.fontFamily,
          state: el.dataset.state ?? '',
          tone: el.dataset.tone ?? '',
          text: el.textContent,
        }
      }),
    )
  }, PARTS)
}

/** The title is set in the book's face (D9: Lora or Inter, the kit's sample sets Schibsted Grotesk): its family,
 *  its width and where its caret falls follow the face. Its left, top, height, size and the box's place around the
 *  text are compared. */
const faceDriven = (b: Box, key: string) =>
  b.place === 'title' &&
  (key === 'family' ||
    key === 'w' ||
    (b.sel === '.pk-covertext-caret' && key.startsWith('in')) ||
    (b.sel === '.pk-covertext-caret' && key === 'x'))

/** Every number within 0.5 px, every word the same (but the title's face-driven keys). */
function expectParity(product: Box[], kit: Box[]) {
  expect(
    product.map((b) => b.sel),
    'parts',
  ).toEqual(kit.map((b) => b.sel))
  const off = kit.flatMap((k, i) =>
    Object.entries(k).flatMap(([key, want]) => {
      const got = product[i]?.[key]
      const same =
        faceDriven(k, key) ||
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

const SIZE = { width: 1440, height: 900 }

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

/** The sample's words and cloth, read off the kit's `Cover` at rest. */
async function kitSample(page: Page): Promise<Sample> {
  await openKit(page, 'Cover')
  const words = async (el: Locator) =>
    ((await el.getAttribute('aria-label')) ?? '').replace(/^[^:]+: /, '')
  return {
    title: await words(place(page, 'title')),
    back: await words(place(page, 'back')),
    spine: await words(spine(page)),
    colour: await page
      .locator('.pk-coverset-face[data-face="spine"]')
      .evaluate((el) => getComputedStyle(el).backgroundColor),
  }
}

async function dispatch(page: Page, op: Record<string, unknown>) {
  await page.evaluate((bookOp) => {
    const api = window.__photobooksProject
    if (!api?.dispatchBookOpForTests) throw new Error('no test api')
    api.dispatchBookOpForTests(bookOp)
  }, op)
}

/** The open book's cover texts, as the store holds them. */
function coverTexts(page: Page): Promise<Record<string, string>> {
  return page.evaluate(() => {
    // the seam carries the book store's snapshot; its e2e type leaves it out
    const api = window.__photobooksProject as unknown as
      | {
          getBookStoreSnapshot: () => {
            book: { cover: Record<string, { text?: string }> }
          }
        }
      | undefined
    if (!api) throw new Error('no test api')
    const { cover } = api.getBookStoreSnapshot().book
    return {
      front: cover.front?.text ?? '',
      back: cover.back?.text ?? '',
      spine: cover.spine?.text ?? '',
    }
  })
}

const hex = (rgb: string) =>
  '#' +
  (rgb.match(/\d+/g) ?? [])
    .slice(0, 3)
    .map((v) => Number(v).toString(16).padStart(2, '0'))
    .join('')

/** `?ui=polka&fixture=painter`: the fixture's book, 280 × 210, 110 pages, a photo on its front (*Photo all over*),
 *  with the sample's words and cloth, on the
 *  Cover. `texts` overrides the sample's words. */
async function openCover(
  page: Page,
  sample: Sample,
  texts: Partial<Record<'front' | 'back' | 'spine', string>> = {},
) {
  await page.setViewportSize(SIZE)
  // the painter fixture's book: photos in its gallery for the front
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
  await dispatch(page, {
    type: 'setCoverStyle',
    patch: { backFill: hex(sample.colour), design: 'photo' },
  })
  // the sample's front has a photo (*Photo all over*, its title white)
  const [first] = await gallery()
  await dispatch(page, { type: 'setCoverPhoto', assetId: first })
  const words = {
    front: sample.title,
    back: sample.back,
    spine: sample.spine,
    ...texts,
  }
  for (const [panel, text] of Object.entries(words)) {
    await dispatch(page, { type: 'setCoverText', panel, text })
  }
  await expect(coverCell(page)).toBeVisible()
  await coverCell(page).locator('.pk-fp-paper').click()
  await expect(page.locator('.pk-coverset')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  // the cell's click leaves the pointer over the table: off the cover
  await page.mouse.move(2, 2)
}

/** A pixel of the typing box's 2 px line: 1 px outside its left edge, at its middle. */
const boxLine = (page: Page, box: Locator) => pixelLeftOf(page, box, 1)

/** The painted pixel `dx` px left of a part's box, at its middle (read on the cover set). */
async function pixelLeftOf(
  page: Page,
  el: Locator,
  dx: number,
): Promise<number[]> {
  const set = page.locator('.pk-coverset')
  const b = await el.boundingBox()
  const s = await set.boundingBox()
  if (!b || !s) throw new Error('no box')
  const [px] = await pixelsAt(set, [
    { x: b.x - dx - s.x, y: b.y + b.height / 2 - s.y },
  ])
  return px ?? []
}

function expectColour(got: number[], want: number[]) {
  want.forEach((v, i) => {
    expect(
      Math.abs((got[i] ?? -1) - v),
      `${String(got)} vs ${String(want)}`,
    ).toBeLessThanOrEqual(2)
  })
}

/** The back's draft of the kit's scenario: its last word not yet typed. */
const draftOf = (back: string) => back.slice(0, back.lastIndexOf(' '))

test.describe('polka Cover texts', () => {
  let sample: Sample

  test.beforeEach(async ({ page }) => {
    sample = await kitSample(page)
  })

  test('X1 Text under the pointer: the back place and its 1 px box at the kit rects', async ({
    page,
  }) => {
    await openKit(page, 'Text under the pointer')
    const kit = await measure(page)
    await openCover(page, sample)
    await place(page, 'back').hover()
    await expect(place(page, 'back')).toHaveAttribute('data-state', 'hover')
    expectParity(await measure(page), kit)
  })

  test('X1 Title typed: the typing box and the caret at the kit rects, painted', async ({
    page,
  }) => {
    await openKit(page, 'Title typed')
    const kit = await measure(page)
    const box = page.locator(
      '.pk-covertext[data-place="title"] .pk-covertext-box',
    )
    const kitLine = await boxLine(page, box)
    await openCover(page, sample)
    await place(page, 'title').click()
    await expect(
      page.getByRole('textbox', { name: 'Front title' }),
    ).toBeFocused()
    expectParity(await measure(page), kit)
    expectColour(await boxLine(page, box), kitLine)
  })

  test('X1 Back text typed: the draft drawn in place, the box at the kit rects, painted', async ({
    page,
  }) => {
    await openKit(page, 'Back text typed')
    const kit = await measure(page)
    const box = page.locator(
      '.pk-covertext[data-place="back"] .pk-covertext-box',
    )
    const kitLine = await boxLine(page, box)
    await openCover(page, sample)
    await place(page, 'back').click()
    const field = page.getByRole('textbox', { name: 'Back text' })
    await expect(field).toBeFocused()
    const cut = sample.back.length - draftOf(sample.back).length
    for (let i = 0; i < cut; i++) await page.keyboard.press('Backspace')
    await expect(place(page, 'back')).toHaveText(draftOf(sample.back))
    expectParity(await measure(page), kit)
    expectColour(await boxLine(page, box), kitLine)
    // nothing reaches the book until the place is left
    expect((await coverTexts(page)).back).toBe(sample.back)
  })

  test('X1 Empty text places: the places say what goes there, at the kit rects', async ({
    page,
  }) => {
    await openKit(page, 'Empty text places')
    const kit = await measure(page)
    await openCover(page, sample, { front: '', back: '', spine: '' })
    await expect(place(page, 'back')).toHaveText('Add text on the back')
    expectParity(await measure(page), kit)
  })

  test('X1 Spine typed: the spine marked and its field over the front at the kit rects', async ({
    page,
  }) => {
    await openKit(page, 'Spine typed')
    const kit = await measure(page)
    await openCover(page, sample)
    await spine(page).click()
    await expect(
      page.getByRole('textbox', { name: 'Spine text' }),
    ).toBeFocused()
    expectParity(await measure(page), kit)
  })

  test('X1 the focus ring on the text own box, painted as the kit; X2 Tab order back, spine, title, the bar', async ({
    page,
  }) => {
    // Esc after a click: the place has the focus back by a key, so the keyboard's ring shows
    const ringOf = async () => {
      await place(page, 'back').click()
      await page.keyboard.press('Escape')
      await expect(place(page, 'back')).toBeFocused()
      // the 2 px outline stands 2 px out: its middle 3 px left of the text's box
      return pixelLeftOf(page, place(page, 'back'), 3)
    }
    await openKit(page, 'Cover')
    const kitRing = await ringOf()
    await openCover(page, sample)
    const ring = await ringOf()
    expectColour(ring, kitRing)
    // the ring is drawn: not the ground just beyond it
    const ground = await pixelLeftOf(page, place(page, 'back'), 8)
    expect(ground).not.toEqual(ring)

    const focused = () =>
      page.evaluate(() => {
        const el = document.activeElement
        if (!el) return ''
        if (el.closest('.pk-coverbar')) return 'bar'
        return el.getAttribute('aria-label')?.replace(/:.*/, '') ?? el.tagName
      })
    await expect.poll(focused).toBe('Back text')
    const order = []
    for (let i = 0; i < 4; i++) {
      await page.keyboard.press('Tab')
      order.push(await focused())
    }
    // X2: the photo (P34d) between the title and the bar
    expect(order).toEqual(['Spine text', 'Front title', 'Cover photo', 'bar'])
  })

  test('X3 each place is one undo step, named Edit cover text', async ({
    page,
  }) => {
    await openCover(page, sample)
    const undo = page.getByRole('button', { name: 'Undo' })
    const undoWords = async () => {
      await page.mouse.move(0, 400)
      await undo.hover()
      const tip = page.getByRole('tooltip')
      await expect(tip).toBeVisible()
      const words = (await tip.textContent()) ?? ''
      await page.mouse.move(0, 400)
      await expect(tip).toHaveCount(0)
      return words
    }
    // the title: several keys, then Enter
    await place(page, 'title').click()
    await page.keyboard.type(' again')
    await page.keyboard.press('Enter')
    // the back: keys, then a click elsewhere
    await place(page, 'back').click()
    await page.keyboard.type(' too')
    await page.mouse.click(2, 2)
    // the spine: keys in its field, then Enter
    await spine(page).click()
    await page.keyboard.press('End')
    await page.keyboard.type('!')
    await page.keyboard.press('Enter')
    await expect
      .poll(() => coverTexts(page))
      .toEqual({
        front: `${sample.title} again`,
        back: `${sample.back} too`,
        spine: `${sample.spine}!`,
      })
    expect(await undoWords()).toContain('Undo Edit cover text')
    // Esc returns the words and makes no step
    await place(page, 'title').click()
    await page.keyboard.type(' gone')
    await page.keyboard.press('Escape')
    await expect(place(page, 'title')).toHaveText(`${sample.title} again`)
    const steps = [
      { spine: sample.spine },
      { back: sample.back },
      { front: sample.title },
    ]
    let want = await coverTexts(page)
    for (const step of steps) {
      await page.keyboard.press('Control+z')
      want = { ...want, ...step }
      await expect.poll(() => coverTexts(page)).toEqual(want)
    }
  })
})
