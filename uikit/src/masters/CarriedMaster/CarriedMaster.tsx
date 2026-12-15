import { useLayoutEffect, useRef } from "react"
import { createPortal } from "react-dom"
import "../../book/Carried/Carried.css"
import type { CarriedBox } from "../../book/Carried/Carried"
import type { SpreadMm } from "../../design/types"
import type { Master } from "../types"
import { type MasterLook, MasterPaper, type MasterPaperSlot } from "../MasterPaper/MasterPaper"
import "./CarriedMaster.css"

export interface CarriedMasterProps {
  master: Master
  /** Its paper by value: its grid, its page-number switch, its texts and their live parts' values. */
  look: MasterLook
  /** The spread's size in mm: the picture's shape and grid. */
  spreadMm: SpreadMm
  /** The host's drawing of the master's paper, in place of its texts (the kit passes none). */
  paper?: MasterPaperSlot
  /** The pointer, in window px: the picture hangs centred on it. */
  x: number
  y: number
  /** Dropped on nothing, or Esc: the master's paper in the row, which it flies back to in 240 ms, then `onBack`. */
  back?: CarriedBox | null
  onBack?: () => void
}

/** The picture's width in the hand (rd-masters Spec 3, hand-off 4.1: 132 wide; 49.5 tall by the spread's shape). */
export const CARRIED_W = 132
const BACK_MS = 240

const still = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches
const token = (name: string, or: string) =>
  getComputedStyle(document.documentElement).getPropertyValue(name).trim() || or

/** A master in the pointer's hand (rd-masters Spec 3 `CarriedMaster`; Studio kit.css `.k-carry.is-master`,
 *  `.k-carry-n`; kit.js `carriedMaster`): its small picture (`MasterPaper` 132 wide) on `--shadow-lifted`, turned
 *  −2° as rd-book's `Carried` is, with rd-book's ink chip on its top right corner holding the master's letter. It
 *  wears `Carried`'s own rules (`.pk-carried`, `.pk-carried-n`), hangs in the window over everything, takes no
 *  pointer and is not read (the row's master is). */
export function CarriedMaster({ master, look, spreadMm, paper, x, y, back = null, onBack }: CarriedMasterProps) {
  const root = useRef<HTMLDivElement>(null)
  const height = (CARRIED_W * spreadMm.h) / spreadMm.w
  // back to its place in the row: the box flies onto the master's paper and straightens (as `Carried`'s way back)
  const done = useRef(onBack)
  done.current = onBack
  useLayoutEffect(() => {
    const el = root.current
    if (!back || !el) return
    const a = el.animate(
      [
        {
          left: `${String(back.x)}px`,
          top: `${String(back.y)}px`,
          width: `${String(back.width)}px`,
          height: `${String(back.height)}px`,
          transform: "none",
        },
      ],
      { duration: still() ? 0 : BACK_MS, easing: token("--ease-out", "ease-out"), fill: "forwards" },
    )
    // it starts now: a pending start could be dated before the key under load (see `Carried`)
    a.startTime = performance.now()
    const end = () => done.current?.()
    a.finished.then(end, end)
    return () => a.cancel()
  }, [back])
  return createPortal(
    <div
      ref={root}
      className="pk-carried pk-carried-master"
      aria-hidden="true"
      data-back={back ? "" : undefined}
      style={{ left: x - CARRIED_W / 2, top: y - height / 2, width: CARRIED_W, height }}
    >
      <MasterPaper
        master={master}
        width={CARRIED_W}
        spreadMm={spreadMm}
        {...look}
        paper={paper?.(master, CARRIED_W)}
      />
      <b className="pk-carried-n">{master.letter}</b>
    </div>,
    document.body,
  )
}
