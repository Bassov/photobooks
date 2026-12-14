import { type RefObject, useCallback, useLayoutEffect, useRef, useState } from "react"
import { createPortal } from "react-dom"
import {
  type Box,
  cellOrder,
  contactSheet,
  EASE_OUT,
  FLY,
  type Flight,
  flyStep,
  LAND,
  landTurn,
  type MakingSheet,
  photoBox,
  SOFT,
  SORT,
  SORT_HALF,
  sortGap,
  SPRING,
  spreadCell,
} from "./timing"
import { groundOf, Picture } from "../../ui/Picture/Picture"
import "./Making.css"

/** A source picture's state as its place shows it (`Picture`'s `data-pic`); a bare `<img>` is there once decoded. */
const pictureState = (img: HTMLImageElement): string =>
  img.dataset.pic ?? (img.complete && img.naturalWidth > 0 ? "there" : "wait")

/** The flight into the book (hand-off 4.1, `02f`): the whole book stands under the sheet on the same table. */
export interface MakingFly {
  /** Each photo's way to its frame. */
  plan: readonly Flight[]
  /** The sheet's photos the plan did not use: they fly to their tray tiles after the last cell. */
  unused: readonly string[]
  /** A photo's tile in the tray. */
  tile: (id: string) => Element | null
  /** How far into the flight it opens, in ms (BM03's still: 900). */
  at: number
  /** Nothing flies: the sheet cross-fades to the whole book. */
  reduced: boolean
}

/** A photo of the folder as the making shows it. */
export interface MakingPhoto {
  id: string
  src: string
  /** Width over height. */
  ratio: number
  /** The colour its place shows while the picture is on its way; none: the `Picture`'s own ground (`groundOf`). */
  tone?: string
}

export interface MakingProps {
  /** The folder's photos in the order they are read. */
  photos: readonly MakingPhoto[]
  /** How many are on the table so far. */
  read: number
  /** The photos before this one stand at rest as the scenario opens (its still); the later ones land. */
  still: number
  /** The cell each photo goes to in the sort; null before the sort. */
  sorted: readonly number[] | null
  /** The sort stands still with each photo half-way to its new cell (BM02's still); the flight stands at `fly.at`. */
  held: boolean
  /** The photos fly into the whole book, which stands under the sheet (`.pk-flatplan` beside it); null before. */
  fly?: MakingFly | null
}

const at = (b: Box, extra = "") => `translate(${String(b.x)}px, ${String(b.y)}px)${extra}`

const px = (n: number) => `${String(n)}px`
const placeOf = (b: Box) => ({ left: px(b.x), top: px(b.y), width: px(b.w), height: px(b.h) })
const boxOf = (el: Element): Box => {
  const r = el.getBoundingClientRect()
  return { x: r.x, y: r.y, w: r.width, h: r.height }
}
/** A style held for a while (a discrete property, or a colour), from `delay` for `duration` ms. */
const hold = (el: Element, style: Keyframe, duration: number, delay = 0, fill: FillMode = "none") =>
  el.animate([style, style], { duration, delay, fill })

/** Into the book (hand-off 4.1): the cells come in one after the other; each photo leaves the sheet for its frame,
 *  which waits as ink at 7 %, and flies on `--shadow-lifted`; the unused fly to the tray. Every animation shares one
 *  start, so a still pauses them all at once. The flights are drawn in `air`, over the frame (the table clips).
 *  Reduced motion: the sheet fades out and the whole book in; no transform changes. */
function useFlight(
  root: RefObject<HTMLDivElement | null>,
  air: RefObject<HTMLDivElement | null>,
  tileOf: (id: string) => HTMLElement | undefined,
  toneOf: (id: string) => string | undefined,
  fly: MakingFly | null,
  ready: boolean,
  held: boolean,
) {
  const anims = useRef<Animation[]>([])
  const heldNow = useRef(held)
  useLayoutEffect(() => {
    heldNow.current = held
    if (!held) for (const a of anims.current) if (a.playState === "paused") a.play()
  }, [held])

  useLayoutEffect(() => {
    const el = root.current
    const layer = air.current
    const book = el?.parentElement?.querySelector<HTMLElement>(".pk-flatplan")
    if (!fly || !ready || !el || !layer || !book) return
    const all: Animation[] = []
    anims.current = all
    const t0 = Number(document.timeline.currentTime ?? 0) - fly.at
    const time = (a: Animation) => {
      if (heldNow.current) {
        a.pause()
        a.currentTime = fly.at
      } else a.startTime = t0
      all.push(a)
      return a
    }
    if (fly.reduced) {
      time(el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: FLY.fade, fill: "forwards" }))
      time(book.animate([{ opacity: 0 }, { opacity: 1 }], { duration: FLY.fade, fill: "backwards" }))
      return () => {
        for (const a of all) a.cancel()
      }
    }
    // the whole book lays out its room above the grid in its own layout pass: it is measured a frame later, unseen
    const veil = hold(book, { visibility: "hidden" }, 60_000)
    const ghost = (
      source: HTMLImageElement,
      tone: string | undefined,
      pos: string,
      from: Box,
      to: Box,
      delay: number,
      ms: number,
    ) => {
      const src = source.currentSrc || source.src
      const g = document.createElement("div")
      g.className = "pk-mk-tile pk-mk-fly"
      // the print in flight copies its source's ground and state (Designer Spec rd-demo-book-1 3): the photo's tone,
      // and its picture shown only when the source's is there; it does not fade on the way
      Object.assign(g.style, groundOf(tone))
      const img = document.createElement("img")
      img.className = "pk-pic"
      img.dataset.pic = pictureState(source)
      img.dataset.still = ""
      if (src) img.src = src
      img.alt = ""
      img.style.objectPosition = pos
      g.append(img)
      Object.assign(g.style, placeOf(from))
      layer.append(g)
      const a = time(
        g.animate([{ ...placeOf(from), visibility: "visible" }, { ...placeOf(to), visibility: "visible" }], {
          duration: ms,
          delay,
          easing: SOFT,
          fill: "forwards",
        }),
      )
      a.finished.then(
        () => g.remove(),
        () => g.remove(),
      )
    }
    const frame = requestAnimationFrame(() => {
      const cells = [...(book.querySelector(".pk-fp-grid")?.children ?? [])] as HTMLElement[]
      const n = cells.length
      const step = flyStep(n)
      // measured before anything moves
      const ways = fly.plan.flatMap((f) => {
        const slot = cells[spreadCell(f.spread)]?.querySelector<HTMLElement>(`.pk-slot[data-slot="${String(f.frame)}"]`)
        const img = slot?.querySelector("img")
        const tile = tileOf(f.photo)
        return slot && img && tile ? [{ f, slot, img, tile, from: boxOf(tile), to: boxOf(slot) }] : []
      })
      const home = fly.unused.flatMap((id) => {
        const tile = tileOf(id)
        const img = tile?.querySelector("img")
        return tile && img ? [{ id, tile, img, from: boxOf(tile) }] : []
      })
      veil.cancel()
      cells.forEach((c, i) => {
        time(
          c.animate(
            [
              { opacity: 0, transform: `scale(${String(FLY.cellFrom)})` },
              { opacity: 1, transform: "none" },
            ],
            { duration: FLY.cellMs, delay: cellOrder(i, n) * step, easing: i === 0 ? SPRING : EASE_OUT, fill: "both" },
          ),
        )
      })
      for (const w of ways) {
        time(hold(w.slot, { backgroundColor: FLY.wait }, w.f.lands))
        time(hold(w.img, { visibility: "hidden" }, w.f.lands))
        time(hold(w.tile, { opacity: 0 }, 1, w.f.delay, "forwards"))
        if (w.f.lands > fly.at)
          ghost(w.img, toneOf(w.f.photo), w.img.style.objectPosition, w.from, w.to, w.f.delay, FLY.ms)
      }
      const last = n * step
      for (const w of home) time(hold(w.tile, { opacity: 0 }, 1, last, "forwards"))
      // the tray's tiles stand where the tray's words leave them: measured once its type is in (they leave at the end)
      void document.fonts.ready.then(() => {
        if (gone) return
        for (const w of home) {
          const to = fly.tile(w.id)
          if (to) ghost(w.img, toneOf(w.id), "", w.from, boxOf(to), last, FLY.toTray)
        }
      })
    })
    let gone = false
    return () => {
      gone = true
      cancelAnimationFrame(frame)
      veil.cancel()
      for (const a of all) a.cancel()
      layer.replaceChildren()
    }
  }, [root, air, tileOf, toneOf, fly, ready])
}

/** The making on the table (hand-off 4.1, Studio `.making`, `.mk-tile`; spec rd-book 3 `Making`): each photo lands
 *  in the contact sheet as it is read, then the photos change places into the sort's order. Motion is the Web
 *  Animations API on each photo, as in the Studio; the photo's resting place is its style. */
export function Making({ photos, read, still, sorted, held, fly = null }: MakingProps) {
  const root = useRef<HTMLDivElement>(null)
  const [sheet, setSheet] = useState<MakingSheet | null>(null)
  const tiles = useRef(new Map<number, HTMLElement>())
  const landed = useRef(0)
  const sorts = useRef<Animation[]>([])
  const air = useRef<HTMLDivElement>(null)
  const tileOf = useCallback((id: string) => tiles.current.get(photos.findIndex((p) => p.id === id)), [photos])
  const toneOf = useCallback((id: string) => photos.find((p) => p.id === id)?.tone, [photos])
  useFlight(root, air, tileOf, toneOf, fly, sheet !== null, held)
  const n = photos.length

  useLayoutEffect(() => {
    const el = root.current
    if (!el) return
    const measure = () => {
      setSheet(contactSheet(n, el.clientWidth, el.clientHeight))
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => {
      ro.disconnect()
    }
  }, [n])

  // the photos read since the last commit land; those of the still stand at rest
  useLayoutEffect(() => {
    if (!sheet) return
    for (let i = landed.current; i < read; i++) {
      const el = tiles.current.get(i)
      const p = photos[i]
      if (!el || !p || i < still || sorted) continue
      const b = photoBox(sheet, i, p.ratio)
      el.animate(
        [
          {
            opacity: 0,
            transform: at({ ...b, y: b.y - LAND.rise }, ` rotate(${String(landTurn(i))}deg) scale(${String(LAND.scale)})`),
          },
          { opacity: 1, offset: LAND.fade },
          { opacity: 1, transform: at(b, " rotate(0deg) scale(1)") },
        ],
        { duration: LAND.ms, easing: SPRING, fill: "backwards" },
      )
    }
    landed.current = Math.max(landed.current, read)
  }, [read, sheet, photos, still, sorted])

  // the sort: each photo from its cell to its new one, one after the other; held, each stands half-way there
  // the sheet is laid out once per sort: a later resize keeps the photos where the sort puts them
  const sortStarted = useRef(false)
  useLayoutEffect(() => {
    if (sortStarted.current || !sheet || !sorted) return
    sortStarted.current = true
    // a scenario that opens in the flight finds the photos sorted already
    if (fly) return
    const gap = sortGap(n)
    sorts.current = photos.flatMap((p, i) => {
      const to = sorted[i] ?? i
      const el = tiles.current.get(i)
      if (to === i || !el) return []
      // a photo still landing stands in its cell before it moves
      for (const landing of el.getAnimations()) landing.finish()
      const a = el.animate(
        [{ transform: at(photoBox(sheet, i, p.ratio)) }, { transform: at(photoBox(sheet, to, p.ratio)) }],
        { duration: SORT.ms, delay: to * gap, easing: SOFT, fill: "backwards" },
      )
      if (held) {
        a.pause()
        a.currentTime = to * gap + SORT.ms * SORT_HALF
      }
      return [a]
    })
  }, [sheet, sorted, photos, n, held, fly])

  // the still let go: the sort plays on from where it stands
  useLayoutEffect(() => {
    if (held) return
    for (const a of sorts.current) if (a.playState === "paused") a.play()
  }, [held])

  return (
    <div ref={root} className="pk-making" data-phase={fly ? "fly" : sorted ? "sort" : "read"}>
      {fly ? createPortal(<div ref={air} className="pk-mk-air" aria-hidden="true" />, document.body) : null}
      {sheet
        ? photos.slice(0, read).map((p, i) => {
            const cell = sorted?.[i] ?? i
            const b = photoBox(sheet, cell, p.ratio)
            return (
              <div
                key={p.id}
                ref={(el) => {
                  if (el) tiles.current.set(i, el)
                  else tiles.current.delete(i)
                }}
                className="pk-mk-tile"
                data-photo={p.id}
                data-cell={cell}
                style={{ ...groundOf(p.tone), width: b.w, height: b.h, transform: at(b) }}
              >
                <Picture src={p.src} alt="" draggable={false} />
              </div>
            )
          })
        : null}
    </div>
  )
}
