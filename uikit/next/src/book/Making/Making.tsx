import { useLayoutEffect, useRef, useState } from "react"
import {
  type Box,
  contactSheet,
  LAND,
  landTurn,
  photoBox,
  type Sheet,
  SOFT,
  SORT,
  SORT_HALF,
  sortGap,
  SPRING,
} from "../demo/making"
import "./Making.css"

/** A photo of the folder as the making shows it. */
export interface MakingPhoto {
  id: string
  src: string
  /** Width over height. */
  ratio: number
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
  /** The sort stands still with each photo half-way to its new cell (BM02's still). */
  held: boolean
}

const at = (b: Box, extra = "") => `translate(${String(b.x)}px, ${String(b.y)}px)${extra}`

/** The making on the table (hand-off 4.1, Studio `.making`, `.mk-tile`; spec rd-book 3 `Making`): each photo lands
 *  in the contact sheet as it is read, then the photos change places into the sort's order. Motion is the Web
 *  Animations API on each photo, as in the Studio; the photo's resting place is its style. */
export function Making({ photos, read, still, sorted, held }: MakingProps) {
  const root = useRef<HTMLDivElement>(null)
  const [sheet, setSheet] = useState<Sheet | null>(null)
  const tiles = useRef(new Map<number, HTMLElement>())
  const landed = useRef(0)
  const sorts = useRef<Animation[]>([])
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
  }, [sheet, sorted, photos, n, held])

  // the still let go: the sort plays on from where it stands
  useLayoutEffect(() => {
    if (held) return
    for (const a of sorts.current) if (a.playState === "paused") a.play()
  }, [held])

  return (
    <div ref={root} className="pk-making" data-phase={sorted ? "sort" : "read"}>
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
                style={{ width: b.w, height: b.h, transform: at(b) }}
              >
                <img src={p.src} alt="" draggable={false} />
              </div>
            )
          })
        : null}
    </div>
  )
}
