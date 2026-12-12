import type { Locator, Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'

// The new kit's masters, Designer parity round 81 (stage rd-masters; M251–M253; Spec rd-masters 134–138, 200,
// rd-design 161–163). M251: a frame kept as the spread's own when it took another master stands for no master's
// item: back on that master its item is drawn at the master's place with its tag beside the kept frame, and Del on
// the kept frame changes nothing else. M252: the kept running head's Text section is a text frame's everywhere: the
// chip `Title` and `From photo` naming the spread's photographs. M253: the next master change takes the standing
// master toast away at once, its `Undo` with it.

const NEXT = '/uikit/next/'
const LIST = 'The list, a row under the pointer'
const ON_B = 'Master changed from the inspector'
const TO_B = 'Pages 7–8 use master B. 1 changed item stays as the spread’s own'

test.use({ viewport: { width: 1440, height: 900 } })

async function open(page: Page, scenario: string) {
  await page.goto(
    `${NEXT}#/full/master-items?scenario=${encodeURIComponent(scenario)}`,
  )
  await expect(page.locator('main[data-page]')).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
}

const panel = (page: Page) =>
  page.getByRole('complementary', { name: 'Inspector' })
const paper = (page: Page) => page.locator('.pk-design-paper')
const select = (page: Page) => panel(page).locator('.pk-select-btn')
const list = (page: Page) =>
  panel(page).getByRole('list', { name: 'Changed on this spread' })
const keptFrame = (page: Page) =>
  paper(page).locator('.pk-master-text[data-kept]')
/** A master's item drawn by the item layer (A's heads and numbers). */
const item = (page: Page, id: string) =>
  paper(page).locator(`.pk-master-item[data-item="${id}"]`)
/** A master's text drawn as its master has it (B's title), not the spread's own. */
const masterText = (page: Page, id: string) =>
  paper(page).locator(`.pk-master-text[data-item="${id}"]:not([data-own])`)
const toastOf = (page: Page, words: string) =>
  page.locator('.pk-toast:not([data-exiting])', { hasText: words })

async function box(el: Locator) {
  const b = await el.boundingBox()
  expect(b).not.toBeNull()
  return b ?? { x: 0, y: 0, width: 0, height: 0 }
}

/** The element's box from the paper's left top. */
async function onPaper(page: Page, el: Locator) {
  const p = await box(paper(page))
  const b = await box(el)
  return { x: b.x - p.x, y: b.y - p.y, width: b.width, height: b.height }
}

const near = (got: number, want: number, by = 1) => {
  expect(Math.abs(got - want)).toBeLessThanOrEqual(by)
}

/** Painted: the element is hit at its middle (the top of the stack or under no frame but ours). */
async function painted(el: Locator) {
  return el.evaluate((e) => {
    const r = e.getBoundingClientRect()
    const x = r.left + r.width / 2
    const y = r.top + r.height / 2
    // a tag lets the pointer through: every layer is hit-tested (paintProbe's `topAt`)
    const css = document.head.appendChild(document.createElement('style'))
    css.textContent = '* { pointer-events: auto !important }'
    const hits = document.elementsFromPoint(x, y)
    css.remove()
    // every layer above it must let it show: no picture, no ground, no words of its own
    const clear = (h: Element) => {
      const s = getComputedStyle(h)
      const ground = s.backgroundColor.replace(/\s/g, '')
      return (
        !['IMG', 'CANVAS', 'VIDEO', 'svg'].includes(h.tagName) &&
        (ground === 'transparent' || ground.endsWith(',0)')) &&
        s.backgroundImage === 'none' &&
        ![...h.childNodes].some(
          (n) => n.nodeType === Node.TEXT_NODE && n.textContent?.trim(),
        )
      )
    }
    const at = hits.findIndex((h) => e.contains(h))
    const above = hits.slice(0, Math.max(at, 0)).filter((h) => !clear(h))
    return at < 0
      ? 'not hit'
      : above.map((h) => `${h.tagName}.${h.className}`).join(' | ') || 'painted'
  })
}

async function take(page: Page, name: RegExp | string) {
  await select(page).click()
  await page.getByRole('option', { name }).click()
}

/** A point on the element's middle line that answers for it. */
async function pointOn(el: Locator) {
  const t = await box(el)
  const y = t.y + t.height / 2
  const xs = [t.x + t.width / 2, t.x + 4, t.x + t.width - 4]
  const free = await el.evaluate(
    (e, [ys, ...cand]) =>
      cand.find((x) => e.contains(document.elementFromPoint(x, ys) ?? null)),
    [y, ...xs] as const,
  )
  expect(free, 'a point on it no frame covers').toBeDefined()
  return { x: free ?? t.x, y }
}

/** The kept head's Text section: a text frame's, the chip `Title` and `From photo` naming the spread's photos. */
async function expectTextFrameSection(page: Page) {
  await page.keyboard.press('Escape')
  const at = await pointOn(keptFrame(page))
  await page.mouse.click(at.x, at.y)
  await expect(keptFrame(page)).toHaveAttribute('data-picked', '')
  const chip = panel(page).locator('.pk-insp-chip')
  await expect(chip).toHaveText('Title')
  const c = await box(chip)
  near(c.width, 39, 1.5)
  near(c.height, 19.5, 0.5)
  await expect(
    panel(page).getByText('From photo', { exact: true }),
  ).toBeVisible()
  await expect(panel(page)).toContainText(/Photo( \d)? on page \d/)
  await expect(panel(page)).not.toContainText('No photo on this spread')
  await page.keyboard.press('Escape')
  await expect(keptFrame(page)).not.toHaveAttribute('data-picked', '')
}

test('M251 back on A: A’s left head is drawn at its place, tagged A, beside the kept head; Del changes nothing else', async ({
  page,
}) => {
  await open(page, LIST)
  await take(page, 'B Chapter opener')
  await expect(select(page)).toContainText('B Chapter opener')
  await take(page, /^A\s/)
  await expect(select(page)).toContainText('A Default')

  // the kept head where the spread put it, untagged; A's left head at A's place with its tag
  await expect(keptFrame(page)).toHaveCount(1)
  await expect(keptFrame(page).locator('.pk-master-tag')).toHaveCount(0)
  const k = await onPaper(page, keptFrame(page))
  near(k.x, 188.55)
  near(k.y, 9.52)
  const head = item(page, 'head-l')
  await expect(head).toHaveCount(1)
  await expect(head.locator('.pk-master-tag')).toHaveText('A')
  const h = await onPaper(page, head)
  near(h.x, 33.93)
  near(h.y, 9.52)
  // the book's title `Thailand, summer 2026` in the head's type (the run's own measure)
  near(h.width, 166.58)
  near(h.height, 16.24)
  expect(await painted(head)).toBe('painted')
  expect(await painted(head.locator('.pk-master-tag'))).toBe('painted')
  await expect(list(page).getByRole('listitem')).toHaveCount(0)

  // Del on the kept head: it goes, and nothing else moves
  const ids = ['head-l', 'head-r', 'number-l', 'number-r']
  const before = await Promise.all(
    ids.map((id) => onPaper(page, item(page, id))),
  )
  const at = await pointOn(keptFrame(page))
  await page.mouse.click(at.x, at.y)
  await expect(keptFrame(page)).toHaveAttribute('data-picked', '')
  await page.keyboard.press('Delete')
  await expect(keptFrame(page)).toHaveCount(0)
  const after = await Promise.all(
    ids.map((id) => onPaper(page, item(page, id))),
  )
  for (const [i, b] of before.entries()) {
    const a = after[i]
    near(a?.x ?? -1, b.x, 0.05)
    near(a?.y ?? -1, b.y, 0.05)
  }
  await expect(head.locator('.pk-master-tag')).toHaveText('A')
  expect(await painted(head)).toBe('painted')
  await expect(page.locator('.pk-toast')).toHaveCount(0)
})

test('M251 B’s title moved, then A, then B: B’s title is drawn at B’s place, tagged B, beside the kept one', async ({
  page,
}) => {
  await open(page, ON_B)
  const title = masterText(page, 'title')
  const at = await pointOn(title)
  await page.keyboard.down('Control')
  await page.keyboard.down('Shift')
  await page.mouse.click(at.x, at.y)
  await page.keyboard.up('Shift')
  await page.keyboard.up('Control')
  const own = paper(page).locator('.pk-master-text[data-item="title"]')
  await expect(own).toHaveAttribute('data-picked', '')
  await page.mouse.move(at.x, at.y)
  await page.mouse.down()
  await page.mouse.move(at.x + 10, at.y + 8, { steps: 2 })
  await page.mouse.move(at.x + 40, at.y + 30, { steps: 6 })
  await page.mouse.up()
  await page.keyboard.press('Escape')

  await take(page, /^A\s/)
  await expect(select(page)).toContainText('A Default')
  await take(page, 'B Chapter opener')
  await expect(select(page)).toContainText('B Chapter opener')

  // the kept title where the spread put it, untagged; B's own title at B's place, tagged B
  const keptTitle = keptFrame(page).filter({ hasText: 'Chapter title' })
  await expect(keptTitle).toHaveCount(1)
  await expect(keptTitle.locator('.pk-master-tag')).toHaveCount(0)
  const k = await onPaper(page, keptTitle)
  near(k.x, 73.94, 1.5)
  near(k.y, 112.22, 1.5)
  await expect(title).toHaveCount(1)
  await expect(title.locator('.pk-master-tag')).toHaveText('B')
  const t = await onPaper(page, title)
  near(t.x, 33.93)
  near(t.y, 82.23)
  near(t.width, 264)
  near(t.height, 58.07)
  expect(await painted(title.locator('.pk-master-tag'))).toBe('painted')
})

test('M252 the kept head’s Text section reads one way: on B, on None, back on A, and selected on B then A', async ({
  page,
}) => {
  await open(page, ON_B)
  await expect(select(page)).toContainText('B Chapter opener')
  await expectTextFrameSection(page)
  await take(page, 'None')
  await expect(select(page)).toContainText('None')
  await expectTextFrameSection(page)
  await take(page, /^A\s/)
  await expect(select(page)).toContainText('A Default')
  await expectTextFrameSection(page)

  // selected on B first, then the spread takes A
  await open(page, LIST)
  await take(page, 'B Chapter opener')
  await expect(select(page)).toContainText('B Chapter opener')
  await expectTextFrameSection(page)
  await take(page, /^A\s/)
  await expect(select(page)).toContainText('A Default')
  await expectTextFrameSection(page)
})

test('M253 the next master change takes the master toast away at once, its Undo with it', async ({
  page,
}) => {
  await open(page, LIST)
  await take(page, 'B Chapter opener')
  await expect(toastOf(page, TO_B)).toBeVisible()
  await select(page).click()
  // the option pressed, then one frame: the toast of B is leaving, no Undo of it is left
  const standing = await page.getByRole('option', { name: /^A\s/ }).evaluate(
    (option) =>
      new Promise<number>((done) => {
        option.dispatchEvent(
          new PointerEvent('pointerdown', {
            bubbles: true,
            pointerType: 'mouse',
          }),
        )
        option.dispatchEvent(
          new PointerEvent('pointerup', {
            bubbles: true,
            pointerType: 'mouse',
          }),
        )
        ;(option as HTMLElement).click()
        requestAnimationFrame(() => {
          const left = [
            ...document.querySelectorAll('.pk-toast:not([data-exiting])'),
          ]
          done(
            left.filter((t) => t.textContent.includes('use master B')).length,
          )
        })
      }),
  )
  await expect(select(page)).toContainText('A Default')
  expect(standing).toBe(0)
  await expect(
    page.locator('.pk-toasts').getByRole('button', { name: 'Undo' }),
  ).toHaveCount(0)
  await expect(
    page.locator('.pk-toast', { hasText: 'use master B' }),
  ).toHaveCount(0)
  // nothing to put back: the spread stays on A
  await expect(select(page)).toContainText('A Default')
})
