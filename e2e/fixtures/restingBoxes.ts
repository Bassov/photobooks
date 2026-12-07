import { expect, type Locator } from '@playwright/test'
import { animationsSettled } from './animationsSettled'

export type Box = Record<'x' | 'y' | 'width' | 'height', number> // window px, as boundingBox()
/** Motion getAnimations() cannot see (a rAF spring, a timer): the rects also stay the same for `frames` frames and
 * `quietMs` of the page's clock, within `capMs` (needs a running page clock). */
export type Still = Record<'frames' | 'quietMs' | 'capMs', number>
type Locs = [Locator, ...Locator[]]

/** Geometry asserts read here, not `.boundingBox()` or a home-made settled(): every element `locs` match is past
 * `animationsSettled`, then all rects are read in ONE evaluate (one `Box[]` per locator); a set that changed on the
 * way (a long row makes only the books in sight) is read again. */
export async function restingAll(locs: Locs, still?: Still) {
  for (;;) {
    const counts = await Promise.all(locs.map((l) => l.count()))
    // with `still` the set may change while it waits: the same check runs in the page, every frame
    for (const [i, l] of locs.entries())
      for (let k = 0; !still && k < (counts[i] ?? 0); k++)
        await animationsSettled(l.nth(k))
    const groups = await Promise.all(locs.map((l) => l.elementHandles()))
    const read = await locs[0].page().evaluate(
      ([els, s]) =>
        new Promise<{ still: boolean; boxes: Box[][] }>((done) => {
          const t0 = performance.now()
          let [prev, since, frames] = ['', t0, 0]
          const tick = (now: number) => {
            const boxes = els.map((g) =>
              g.map((el) => {
                const r = (el as Element).getBoundingClientRect()
                return { x: r.x, y: r.y, width: r.width, height: r.height }
              }),
            )
            const moving = document.getAnimations().some((a) => {
              const t = (a.effect as KeyframeEffect | null)?.target
              const end = a.effect?.getComputedTiming().endTime
              return a.playState === 'running' && t && end !== Infinity
                ? els.flat().some((el) => t.contains(el) || el.contains(t))
                : false
            })
            const cur = moving
              ? String(now)
              : JSON.stringify(boxes, (_, v: unknown) =>
                  typeof v === 'number' ? Math.round(v * 100) : v,
                )
            ;[since, frames] = cur === prev ? [since, frames + 1] : [now, 0]
            prev = cur
            if (!s || (now - since >= s.quietMs && frames >= s.frames))
              done({ still: true, boxes })
            else if (now - t0 > s.capMs) done({ still: false, boxes })
            else requestAnimationFrame(tick)
          }
          tick(t0)
        }),
      [groups, still] as const,
    )
    await Promise.all(groups.flat().map((h) => h.dispose()))
    expect(read.still, `${locs.map(String).join()} came to rest`).toBe(true)
    const now = await Promise.all(locs.map((l) => l.count()))
    if (now.every((n, i) => n === counts[i])) return read.boxes
  }
}

/** One box per locator at rest, read in the same frame; each matches one element (waited for, as boundingBox). */
async function ones(locs: Locs, still?: Still) {
  for (const l of locs) await l.waitFor({ state: 'attached' })
  return (await restingAll(locs, still)).map(([b, more], i) => {
    if (!b || more) throw new Error(`${String(locs[i])}: not one element`)
    return b
  })
}
export const restingBoxes = <T extends Locs>(...locs: T) =>
  ones(locs) as Promise<{ [K in keyof T]: Box }>
export const resting = async (loc: Locator, still?: Still) =>
  ((await ones([loc], still)) as [Box])[0]
/** `loc`'s box at rest in `root`'s px (both read in the same frame). */
export async function restingIn(root: Locator, loc: Locator, still?: Still) {
  const [r, b] = (await ones([root, loc], still)) as [Box, Box]
  return { x: b.x - r.x, y: b.y - r.y, width: b.width, height: b.height }
}
