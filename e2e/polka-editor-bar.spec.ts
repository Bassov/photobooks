import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'

// Designer Spec rd-prod-w2 §6 (P09a polka-editor-frame), Musts E1, E3, E4: the
// new editor's top bar against the kit's `editor-chrome-toolbar` scenarios at
// 1440 × 900, rects and computed type within 0.5 px, the same words. The
// product's test book takes the kit's book words first (title, size, pages).

const SLUG = 'editor-chrome-toolbar'
const TITLE = 'Thailand, summer 2026'
const LONG =
  'Grandmother Vera’s ninetieth birthday at Lake Garda, September 2025'

test.use({ viewport: { width: 1440, height: 900 } })

interface Part {
  [key: string]: number | string
  x: number
  y: number
  w: number
  h: number
  size: string
  weight: string
  family: string
  text: string
}

const bar = (page: Page) => page.locator('header.pk-topbar')
const btn = (page: Page, name: string) =>
  bar(page).getByRole('button', { name, exact: true })
const titleButton = (page: Page) => bar(page).locator('.pk-title')
const field = (page: Page) =>
  bar(page).getByRole('textbox', { name: 'Book title' })
const tip = (page: Page) => page.getByRole('tooltip')

/** The bar's parts in DOM order: its three groups and what stands in them. */
const PARTS =
  'header.pk-topbar, header.pk-topbar > *, .pk-topbar-l > *, .pk-topbar-r > *'

/** Rects relative to the bar, type and words of the bar's parts, in order. */
function measure(page: Page): Promise<Part[]> {
  return page.evaluate((sel) => {
    const head = document.querySelector('header.pk-topbar')
    if (!head) throw new Error('no bar')
    const o = head.getBoundingClientRect()
    const round = (v: number) => Math.round(v * 100) / 100
    return [...document.querySelectorAll(sel)].map((el) => {
      const r = el.getBoundingClientRect()
      const cs = getComputedStyle(el)
      return {
        x: round(r.x - o.x),
        y: round(r.y - o.y),
        w: round(r.width),
        h: round(r.height),
        size: cs.fontSize,
        weight: cs.fontWeight,
        family: cs.fontFamily,
        text: el.textContent.replace(/\s+/g, ' ').trim(),
      }
    })
  }, PARTS)
}

/** Every number within 0.5 px, every word the same. */
function expectParity(product: Part[], kit: Part[]) {
  expect(product.length, 'part count').toBe(kit.length)
  kit.forEach((k, i) => {
    for (const [key, want] of Object.entries(k)) {
      const got = product[i]?.[key]
      if (typeof want === 'number') {
        expect(
          Math.abs((got as number) - want),
          `part ${String(i)} (${k.text}).${key}: ${String(got)} vs ${String(want)}`,
        ).toBeLessThanOrEqual(0.5)
      } else {
        expect(got, `part ${String(i)} (${k.text}).${key}`).toBe(want)
      }
    }
  })
}

/** The kit's scenario, its frame at the window's size (`#/full` stands a bar above it). */
async function openKit(page: Page, scenario: string) {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto(
    `/uikit/#/full/${SLUG}?scenario=${encodeURIComponent(scenario)}&still=1`,
  )
  await expect(bar(page)).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  const top = await page
    .locator('.pk-frame')
    .evaluate((el) => el.getBoundingClientRect().y)
  await page.setViewportSize({ width: 1440, height: 900 + top })
}

async function dispatch(page: Page, op: Record<string, unknown>) {
  await page.evaluate((bookOp) => {
    const api = window.__photobooksProject
    if (!api?.dispatchBookOpForTests) throw new Error('no test api')
    api.dispatchBookOpForTests(bookOp)
  }, op)
}

/** `?ui=polka` opens the test library's book into the new editor; it takes the kit's book words and is saved. */
async function openProduct(
  page: Page,
  book: { title: string; widthMm: number; heightMm: number; pages: number },
) {
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/?ui=polka&testLibrary')
  await expect(page.locator('main.po-root')).toHaveAttribute(
    'data-surface',
    'editor',
  )
  await expect(bar(page)).toBeVisible()
  // the library's book is in the store (a second visit restores it) before it takes the words
  await expect
    .poll(() =>
      page.evaluate(() => {
        const s = window.__photobooksProject?.getSnapshot() as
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
          s.bookId !== null
        )
      }),
    )
    .toBe(true)
  await dispatch(page, { type: 'setTitle', title: book.title })
  await dispatch(page, {
    type: 'setTrim',
    widthMm: book.widthMm,
    heightMm: book.heightMm,
  })
  await dispatch(page, { type: 'setPageCount', pages: book.pages })
  await expect(bar(page).locator('.pk-saved')).toHaveText('Saved')
  await page.evaluate(() => document.fonts.ready)
}

const SAMPLE = { title: TITLE, widthMm: 280, heightMm: 210, pages: 110 }

/** A real pointer over the control, until its tooltip stands. */
async function hover(page: Page, loc: Locator) {
  const b = await loc.boundingBox()
  if (b === null) throw new Error('no box')
  // no tooltip stands from an earlier press or a focused control
  await page.evaluate(() => {
    if (document.activeElement instanceof HTMLElement)
      document.activeElement.blur()
  })
  // React Aria shows a tooltip only after it has seen the pointer move
  await page.mouse.move(700, 400)
  await expect(tip(page)).toHaveCount(0)
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 2 })
  await expect(tip(page)).toBeVisible()
}

/** The tooltip's words, rect relative to its control, and type. */
async function tipOf(page: Page, loc: Locator) {
  await hover(page, loc)
  const t = tip(page)
  const anchor = await loc.elementHandle()
  // the tooltip as it first stands; then the faces of its own words loaded
  // (`fonts.ready` can resolve before a block face that a just-opened tooltip
  // asked for: polka-bar-tooltip-pixel), the tooltip settled (three reads a
  // frame apart agree), then the control and the tooltip read in one frame
  const { first, ...m } = await t.evaluate(async (el, a) => {
    const first = el.getBoundingClientRect()
    await Promise.all(
      [el, ...el.querySelectorAll('*')].map((n) => {
        const cs = getComputedStyle(n)
        return document.fonts.load(
          `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`,
          n.textContent,
        )
      }),
    )
    const frame = () =>
      new Promise<void>((r) => {
        requestAnimationFrame(() => {
          r()
        })
      })
    const same = (p: DOMRect, q: DOMRect) =>
      p.x === q.x && p.y === q.y && p.width === q.width && p.height === q.height
    let prev = el.getBoundingClientRect()
    let still = 0
    for (let i = 0; i < 120 && still < 2; i++) {
      await frame()
      const next = el.getBoundingClientRect()
      still = same(prev, next) ? still + 1 : 0
      prev = next
    }
    const box = el.getBoundingClientRect()
    const at = a.getBoundingClientRect()
    const cs = getComputedStyle(el)
    return {
      first: { x: first.x - at.x, w: first.width },
      dx: box.x - at.x,
      dy: box.y - at.y,
      w: box.width,
      h: box.height,
      type: `${cs.fontSize} ${cs.fontWeight} ${cs.fontFamily}`,
    }
  }, anchor)
  await anchor.dispose()
  // it opens at its final width and place: its keys' face was there before it
  expect(first, 'the tooltip moved after it stood').toEqual({
    x: m.dx,
    w: m.w,
  })
  const out = {
    // the words as read: the step, then its keys
    text: (await t.innerText()).replace(/\s+/g, ' ').trim(),
    ...m,
  }
  await page.mouse.move(700, 400)
  await expect(tip(page)).toHaveCount(0)
  return out
}

function expectTipParity(
  product: Awaited<ReturnType<typeof tipOf>>,
  kit: Awaited<ReturnType<typeof tipOf>>,
) {
  expect(product.text).toBe(kit.text)
  expect(product.type).toBe(kit.type)
  for (const key of ['dx', 'dy', 'w', 'h'] as const) {
    expect(
      Math.abs(product[key] - kit[key]),
      `tooltip ${key}: ${String(product[key])} vs ${String(kit[key])}`,
    ).toBeLessThanOrEqual(0.5)
  }
}

test('E1 the bar’s parts and order are the kit’s “Whole book”', async ({
  page,
}) => {
  await openKit(page, 'Whole book')
  const kit = await measure(page)

  await openProduct(page, SAMPLE)
  const product = await measure(page)

  expectParity(product, kit)
  // the parts not built yet stand off (Spec §2), the size button is on (P37c), Design is on (P22a); the history
  // has steps
  await expect(btn(page, 'Preview')).toBeDisabled()
  await expect(bar(page).locator('.pk-size')).toBeEnabled()
  await expect(
    page.getByRole('radio', { name: 'Design', exact: true }),
  ).toBeEnabled()
  await expect(btn(page, 'Undo')).not.toHaveAttribute('aria-disabled')
  await expect(btn(page, 'Redo')).toHaveAttribute('aria-disabled', 'true')
})

test('E3 rename in place and a long title cut with its tooltip, as the kit', async ({
  page,
}) => {
  // "Rename": the title as the field, its text selected
  await openKit(page, 'Rename')
  const kitField = await measure(page)
  const kitSelected = await field(page).evaluate((el: HTMLInputElement) => [
    el.selectionStart,
    el.selectionEnd,
  ])

  await openProduct(page, SAMPLE)
  await titleButton(page).click()
  await expect(field(page)).toBeFocused()
  expectParity(await measure(page), kitField)
  expect(
    await field(page).evaluate((el: HTMLInputElement) => [
      el.selectionStart,
      el.selectionEnd,
    ]),
  ).toEqual(kitSelected)

  // Enter keeps the trimmed title; an empty field keeps the old one
  await field(page).fill(`  ${LONG}  `)
  await field(page).press('Enter')
  await expect(titleButton(page)).toHaveText(LONG)
  await expect(titleButton(page)).toBeFocused()
  await page.keyboard.press('Enter')
  await field(page).fill('   ')
  await field(page).press('Enter')
  await expect(titleButton(page)).toHaveText(LONG)

  // "Long title": cut with an ellipsis, the whole title in its tooltip
  await openKit(page, 'Long title')
  const kitLong = await measure(page)
  const kitTip = await tipOf(page, titleButton(page))

  await openProduct(page, {
    title: LONG,
    widthMm: 300,
    heightMm: 300,
    pages: 64,
  })
  expectParity(await measure(page), kitLong)
  expect(
    await titleButton(page).evaluate((el) => ({
      cut: el.scrollWidth > el.clientWidth,
      overflow: getComputedStyle(el).textOverflow,
    })),
  ).toEqual({ cut: true, overflow: 'ellipsis' })
  const productTip = await tipOf(page, titleButton(page))
  expect(productTip.text).toBe(LONG)
  expectTipParity(productTip, kitTip)
})

test('E4 an edit: Undo names the step, Ctrl Z undoes, Redo names it', async ({
  page,
}) => {
  const renameTo = async (title: string) => {
    await titleButton(page).click()
    await field(page).fill(title)
    await field(page).press('Enter')
    await expect(titleButton(page)).toHaveText(title)
  }

  await openKit(page, 'Rename')
  await field(page).fill('Thailand, all of it')
  await field(page).press('Enter')
  const kitUndo = await tipOf(page, btn(page, 'Undo'))
  // the kit's demo is driven by its button; the product's keys are under test below
  await btn(page, 'Undo').click()
  await expect(titleButton(page)).toHaveText(TITLE)
  const kitRedo = await tipOf(page, btn(page, 'Redo'))

  await openProduct(page, SAMPLE)
  await renameTo('Thailand, all of it')
  const undo = await tipOf(page, btn(page, 'Undo'))
  expect(undo.text).toBe('Undo Rename the book Ctrl Z')
  expectTipParity(undo, kitUndo)

  await page.keyboard.press('Control+z')
  await expect(titleButton(page)).toHaveText(TITLE)
  const redo = await tipOf(page, btn(page, 'Redo'))
  expect(redo.text).toBe('Redo Rename the book Ctrl Shift Z')
  expectTipParity(redo, kitRedo)

  await page.keyboard.press('Control+Shift+z')
  await expect(titleButton(page)).toHaveText('Thailand, all of it')
  await expect(btn(page, 'Redo')).toHaveAttribute('aria-disabled', 'true')
})
