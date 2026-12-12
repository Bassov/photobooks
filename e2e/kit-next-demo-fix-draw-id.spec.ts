import type { Page } from '@playwright/test'
import { expect, test } from './fixtures/coverage'
import { openDemo } from './fixtures/demoWindow'

// demo-draw-id: a frame drawn with Design's Frame tool in `#/demo` joins the spread and removes no frame of it, on
// every spread of the walk (rd-demo-1 4.7: a frame made in Design takes the next slot). Each drawn frame adds one
// frame; every earlier frame keeps its place and its photo is still painted; Undo takes away only the drawn one.

const over = '.pk-design-over [data-frame]'
const paper = '.pk-design-paper'

interface Shown {
  ids: string[]
  photos: string[]
}

/** The spread's frames by id, and the photos its paper paints (each img hit at its own centre). */
async function shown(page: Page): Promise<Shown> {
  return page.evaluate(
    ({ over, paper }) => {
      const ids = [...document.querySelectorAll<HTMLElement>(over)].map(
        (e) => e.dataset.frame ?? '',
      )
      const photos = [
        ...document.querySelectorAll<HTMLImageElement>(`${paper} img`),
      ]
        .filter((img) => {
          const r = img.getBoundingClientRect()
          if (r.width < 1 || r.height < 1) return false
          return document
            .elementsFromPoint(r.x + r.width / 2, r.y + r.height / 2)
            .includes(img)
        })
        .map((img) => img.getAttribute('src') ?? '')
      return { ids, photos }
    },
    { over, paper },
  )
}

/** Draws a frame with the Frame tool over the paper, from `(fx, fy)` of its box, 6 % wide and 8 % tall. */
async function draw(page: Page, fx: number, fy: number): Promise<void> {
  const box = await page.locator(paper).boundingBox()
  expect(box).not.toBeNull()
  const b = box ?? { x: 0, y: 0, width: 0, height: 0 }
  await page.locator('.pk-spreadbar .pk-tool[aria-label="Frame"]').click()
  const x = b.x + b.width * fx
  const y = b.y + b.height * fy
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x + b.width * 0.03, y + b.height * 0.04, { steps: 4 })
  await page.mouse.move(x + b.width * 0.06, y + b.height * 0.08, { steps: 4 })
  await page.mouse.up()
}

const sorted = (xs: readonly string[]) => [...xs].sort()

/** On the spread shown: draws a frame, then a second, then Undo; each step adds or takes exactly the drawn one. */
async function drawTwiceAndUndo(page: Page): Promise<void> {
  const label = (await page.locator('.pk-pager-label').textContent()) ?? ''
  const before = await shown(page)

  await draw(page, 0.08, 0.84)
  await expect(page.locator(over)).toHaveCount(before.ids.length + 1)
  const one = await shown(page)
  expect(one.ids, `${label}: earlier frames stay`).toEqual(
    expect.arrayContaining(before.ids),
  )
  expect(one.photos, `${label}: their photos stay`).toEqual(
    expect.arrayContaining(before.photos),
  )
  expect(one.ids.filter((id) => !before.ids.includes(id))).toHaveLength(1)

  await draw(page, 0.58, 0.84)
  await expect(page.locator(over)).toHaveCount(before.ids.length + 2)
  const two = await shown(page)
  expect(two.ids, `${label}: the first drawn frame stays`).toEqual(
    expect.arrayContaining(one.ids),
  )
  expect(two.photos, `${label}: photos stay`).toEqual(
    expect.arrayContaining(before.photos),
  )

  await page
    .locator('.pk-topbar')
    .getByRole('button', { name: 'Undo', exact: true })
    .click()
  await expect(page.locator(over)).toHaveCount(before.ids.length + 1)
  const back = await shown(page)
  expect(sorted(back.ids), `${label}: Undo takes only the second`).toEqual(
    sorted(one.ids),
  )
  expect(back.photos).toEqual(expect.arrayContaining(before.photos))
  await page.keyboard.press('Escape')
}

/** Next spread, once the pager shows another one. */
async function nextSpread(page: Page): Promise<void> {
  const label = page.locator('.pk-pager-label')
  const was = (await label.textContent()) ?? ''
  await page.getByRole('button', { name: 'Next spread' }).click()
  await expect(label).not.toHaveText(was)
}

test('a drawn frame removes no frame on any spread of the walk, and Undo takes only it', async ({
  page,
}) => {
  test.setTimeout(480_000)
  await page.setViewportSize({ width: 1440, height: 900 })
  await openDemo(page, 'Design')
  const prev = page.getByRole('button', { name: 'Previous spread' })
  while (await prev.isEnabled()) await prev.click()
  // the pager runs Cover, Front endpaper, the Thailand book's 55 spreads, Back endpaper (rd-cover 4.5)
  await nextSpread(page)
  await nextSpread(page)

  for (let i = 0; i < 55; i++) {
    await drawTwiceAndUndo(page)
    await nextSpread(page)
  }
  await expect(page.locator(paper)).toHaveCount(0)
})

test('frames drawn after leaving a spread and coming back take free ids too', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await openDemo(page, 'Design')
  const before = await shown(page)
  await draw(page, 0.08, 0.84)
  await expect(page.locator(over)).toHaveCount(before.ids.length + 1)
  const label = page.locator('.pk-pager-label')
  const was = (await label.textContent()) ?? ''
  await nextSpread(page)
  await page.getByRole('button', { name: 'Previous spread' }).click()
  await expect(label).toHaveText(was)
  await expect(page.locator(over)).toHaveCount(before.ids.length + 1)
  const kept = await shown(page)
  await draw(page, 0.58, 0.84)
  await expect(page.locator(over)).toHaveCount(before.ids.length + 2)
  const now = await shown(page)
  expect(now.ids).toEqual(expect.arrayContaining(kept.ids))
  expect(now.photos).toEqual(expect.arrayContaining(kept.photos))
})
