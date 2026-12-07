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
  // the transition is held half-way, still running (at 1/10000 speed), until the read is asked for: no race with load
  const mid = await tile.evaluate((el) => {
    el.classList.add('on')
    const [a] = el.getAnimations()
    if (!a) throw new Error('no transition')
    a.currentTime = 300
    a.playbackRate = 1e-4
    let n = 1
    const step = () => {
      n += 1
      ;(el.nextElementSibling as HTMLElement).style.left = `${String(5 * n)}px`
      if (n < 40) requestAnimationFrame(step)
    }
    step()
    return el.getBoundingClientRect().x
  })
  expect(mid, 'mid-way when the read is asked for').toBeCloseTo(110, 0)
  const end = { x: 210, y: 50, width: 100, height: 50 }
  const read = resting(tile)
  await tile.evaluate((el) => {
    for (const a of el.getAnimations()) a.playbackRate = 1
  })
  expect(await read).toEqual(end)
  const jsEnd = { ...end, x: 200, y: 120 }
  // the rAF mover may still have frames to go: `still` waits them out
  const still = { frames: 6, quietMs: 100, capMs: 8000 }
  expect(await resting(js, still)).toEqual(jsEnd)
  expect(await restingBoxes(tile, js)).toEqual([end, jsEnd])
})
