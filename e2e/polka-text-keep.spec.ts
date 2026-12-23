import type { Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import {
  designFrame,
  designTable,
  inDesign,
  middle,
  need,
  openBook,
  ready,
  rect,
  spreadAt,
  SPREAD_MM,
  type Frame,
} from './fixtures/polkaAudit'

// e2e-old-audit: the old `text-frames` (reload keeps the text; text frames are not drop targets) on Polka, read in
// the book. `polka-design-text` checks typing and its steps; `polka-designed-spread` G3 that a layout keeps texts.

const WORDS = 'Lake shore at dawn'
const field = (page: Page) => page.locator('textarea.pk-typing-field')
const tray = (page: Page) => page.locator('.pk-frame-tray > .pk-tray')

async function texts(page: Page, index: number): Promise<Frame[]> {
  return (await spreadAt(page, index)).frames.filter((f) => f.kind === 'text')
}

/** The Text tool's click at (150, 150) mm of pages 2–3, `WORDS` typed, Esc. Returns the frame. */
async function typeText(page: Page): Promise<Frame> {
  await inDesign(page, 1)
  const paper = await rect(page.locator('.pk-design-paper'))
  const k = paper.width / SPREAD_MM.width
  await page.keyboard.press('t')
  await expect(designTable(page)).toHaveAttribute('data-tool', 'text')
  await page.mouse.click(paper.x + 150 * k, paper.y + 160 * k)
  await expect(field(page)).toBeFocused()
  await page.keyboard.type(WORDS)
  await page.keyboard.press('Escape')
  await expect
    .poll(async () => JSON.stringify((await texts(page, 1))[0]?.content))
    .toContain(WORDS)
  return need((await texts(page, 1))[0], 'text frame')
}

test('a text typed in a new frame is in the book after a reload, in its place', async ({
  page,
}) => {
  await openBook(page)
  const typed = await typeText(page)
  // the save is the autosave's: reload until the book read back holds the words
  await expect(async () => {
    await page.reload()
    await ready(page)
    const back = await texts(page, 1)
    expect(back).toHaveLength(1)
    expect(need(back[0]).content).toEqual(typed.content)
    expect(need(back[0]).rect).toEqual(typed.rect)
  }).toPass({ timeout: 30_000 })
})

test('a tray photo carried onto a text frame and let go: the text frame keeps its words, no photo lands in it', async ({
  page,
}) => {
  await openBook(page)
  const typed = await typeText(page)
  await page
    .locator('footer.pk-frame-tray')
    .getByRole('button', { name: 'Show photos' })
    .click()
  const from = middle(
    await rect(tray(page).locator('.pk-tray-strip [data-photo="e2e-d"]')),
  )
  const to = middle(await rect(designFrame(page, typed.id)))
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  await page.mouse.move(from.x + 6, from.y - 6, { steps: 2 })
  await page.mouse.move(to.x, to.y, { steps: 8 })
  await page.mouse.up()
  await expect(page.locator('.pk-carried')).toHaveCount(0)
  const after = await spreadAt(page, 1)
  const kept = need(after.frames.find((f) => f.id === typed.id))
  expect(kept.kind).toBe('text')
  expect(kept.assetId).toBeUndefined()
  expect(kept.content).toEqual(typed.content)
  // e2e-d landed nowhere on the spread (the photo frames keep e2e-a … e2e-c)
  expect(after.frames.map((f) => f.assetId).filter(Boolean)).toEqual([
    'e2e-a',
    'e2e-b',
    'e2e-c',
  ])
})
