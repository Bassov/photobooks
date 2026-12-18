// The shelf's arrival (shelf.ts): nothing is shown until the shelf is whole, and then the books settle; and the
// layout again when the box or the room changes.
import { handOf, each, inHand } from "./shelfBooks"
import { after, RAISE, type ShelfCtx } from "./shelfCtx"
import { placeHits, syncHits } from "./shelfHits"
import { labelText } from "./shelfLabel"
import { decideMode, layout } from "./shelfLayout"
import { wide } from "./shelfMap"
import { hush } from "./shelfPointer"
import { applyPoses, select } from "./shelfSelect"
import { linkOf, LOST_LINK } from "./shelf"

const decoded = (el: Element, ms: number) => {
  const one = (im: HTMLImageElement) =>
    (im.complete
      ? Promise.resolve()
      : new Promise<void>((r) => {
          im.addEventListener("load", () => r(), { once: true })
          im.addEventListener("error", () => r(), { once: true })
        })
    ).then(() => (im.decode ? im.decode().catch(() => {}) : null))
  return Promise.race([Promise.all([...el.querySelectorAll("img")].map(one)), new Promise((r) => setTimeout(r, ms))])
}

// the link's book, or the newest with `lost` when the link names a book not on the shelf
function firstOf(c: ShelfCtx) {
  const want = c.opts.start?.link ?? ""
  let first = c.books.findIndex((b) => linkOf(b) === want)
  if (first < 0) first = c.books.findIndex((b) => b.slug === want)
  const lost = !!want && first < 0 // a link to a book not on the shelf: the newest in hand, and the message
  if (first < 0) first = 0
  return { first, lost }
}

// the covers that will be seen first: the book in hand's, and the spines of the others
function coversSeen(c: ShelfCtx, first: number) {
  const seenFirst = [inHand(c)?.frontOut, ...c.items.filter((it, i) => !!it && (c.mode === "strip" || i !== first)).map((it) => it?.el.querySelector(".ps-b3d-spine"))].filter(
    (el): el is HTMLElement => !!el,
  )
  return Promise.race([Promise.all(seenFirst.map((el) => decoded(el, 1400))), new Promise((r) => setTimeout(r, 1400))])
}

// the first frame: every book standing, the label under the one in hand
function settle(c: ShelfCtx) {
  // a scenario's start along a long row: the place of the book in hand, the book the pointer rests on in the map
  const s0 = c.opts.start
  const long = () => c.mode === "row" && !!c.geo?.row
  if (s0?.place != null && long()) c.pin = { i: c.sel, left: s0.place }
  layout(c, { immediate: true })
  if (s0?.over != null && long()) wide(c).over(c.books.findIndex((b) => b.title === s0.over))
  applyPoses(c, { immediate: true })
  placeHits(c)
  hush(c, 700)
}

// the arrival is only the books settling onto the surface
function arrival(c: ShelfCtx) {
  const rest = (i: number) => (c.mode === "strip" && i === c.sel ? RAISE : 0)
  each(c, (it, i) => {
    it.to({ lift: rest(i) + 10 + ((i * 7) % 4) * 5 }, { immediate: true })
    after(c, () => it.to({ lift: rest(i) }), 90 + i * 38)
  })
  const h = inHand(c)
  if (c.mode === "strip" && h) {
    h.to({ lift: 14 }, { immediate: true })
    after(c, () => h.to({ lift: 0 }), 60)
  }
}

// what the scenario's start asks once the shelf is shown: the lost link's message, the ring, the sheet
function startState(c: ShelfCtx, lost: boolean) {
  const { app, opts } = c
  const s = opts.start
  const held = s?.held
  if (lost) opts.say?.(LOST_LINK, { ...(held !== undefined && { held }) })
  const focusEl = s?.focus != null ? c.dom.hitEls[s.focus] : undefined
  if (focusEl) {
    app.classList.add("is-kbd")
    focusEl.focus({ preventScroll: true, focusVisible: true } as FocusOptions)
  } else if (c.host.closest(".pk-full")) app.focus({ preventScroll: true }) // full view: the keys are the shelf's
  if (s?.credits) c.openCredits() // a page without the sheet: nothing opens
}

// Nothing is shown until the shelf is whole: fonts in, the covers that will be seen decoded. The first
// frame already has every book standing and the label under the one in hand; the arrival is only the
// books settling onto the surface.
export async function start(c: ShelfCtx) {
  if (c.dead) return
  const { first, lost } = firstOf(c)
  decideMode(c)
  syncHits(c)
  const firstBook = c.books[first]
  if (firstBook) labelText(c, firstBook) // gives the label its height before the room is measured
  select(c, first, { instant: true })
  await coversSeen(c, first)
  if (c.dead) return
  settle(c)
  if (c.opts.hold === "loading") {
    c.app.classList.add("is-held") // the shelf is never whole: the paper only
    return
  }
  if (!c.REDUCED) arrival(c)
  // strip: the other books are made ready to face you before the thumb asks for them
  // (those whose spines are made: a long strip makes only the spines in sight)
  c.books.forEach((_, i) => after(c, () => c.mode === "strip" && !c.dead && c.items[i] && handOf(c, i), 200 + i * 40))
  c.app.classList.add("is-ready")
  startState(c, lost)
}

/** The layout again when the root's box changes, and when the room changes height (the label, the fonts). Gives
 *  what stops it. */
export function watchBox(c: ShelfCtx) {
  let rs = 0
  const relayout = () => {
    cancelAnimationFrame(rs)
    rs = requestAnimationFrame(() => {
      if (c.dead || c.sel < 0) return
      layout(c, { immediate: true })
      applyPoses(c, { immediate: true })
      placeHits(c)
    })
  }
  c.off.push(c.root.onResize(relayout))
  let roomH = 0
  const ro = new ResizeObserver(() => {
    const h = c.dom.room.clientHeight
    if (roomH && Math.abs(h - roomH) > 1 && c.sel >= 0) layout(c)
    roomH = h
  })
  ro.observe(c.dom.room)
  return () => {
    cancelAnimationFrame(rs)
    ro.disconnect()
  }
}
