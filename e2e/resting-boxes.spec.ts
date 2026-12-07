import { resting, restingBoxes } from './fixtures/restingBoxes'
import { expect, test } from './fixtures/coverage'

// e2e/fixtures/restingBoxes.ts reads a CSS-transition tile and (with `still`) a rAF-moved one at their end rects
test('a tile mid-transition gives its end rect; rAF motion with `still`; two tiles in one read', async ({
  page,
}) => {
  await page.setContent(`<style>body { margin: 0 } div { position: absolute; left: 10px; top: 20px;
    width: 100px; height: 50px; transition: transform 600ms linear } .on { transform: translate(200px, 30px) }
    </style><div id="css"></div><div id="js" style="top: 120px"></div>`)
  const [tile, js] = [page.locator('#css'), page.locator('#js')]
  const mid = await tile.evaluate(async (el) => {
    el.classList.add('on')
    let n = 1
    const step = () => {
      n += 1
      ;(el.nextElementSibling as HTMLElement).style.left = `${String(5 * n)}px`
      if (n < 40) requestAnimationFrame(step)
    }
    step()
    await new Promise((f) =>
      requestAnimationFrame(() => requestAnimationFrame(f)),
    )
    return el.getBoundingClientRect().x
  })
  expect(mid, 'mid-way when the read is asked for').toBeGreaterThan(10)
  expect(mid).toBeLessThan(210)
  const end = { x: 210, y: 50, width: 100, height: 50 }
  const jsEnd = { ...end, x: 200, y: 120 }
  // the rAF mover still has ~38 frames to go: `still` waits them out
  const still = { frames: 6, quietMs: 100, capMs: 8000 }
  expect(await resting(js, still)).toEqual(jsEnd)
  expect(await resting(tile)).toEqual(end)
  expect(await restingBoxes(tile, js)).toEqual([end, jsEnd])
})
