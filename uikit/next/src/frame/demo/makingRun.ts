import { useContext, useEffect, useState } from "react"
import { BarStartContext } from "../TopBar/barDemo"
import type { TrayRun } from "../Tray/trayModel"
import { MAKING_MS, SAMPLE_PHOTOS as PHOTO_COUNT } from "./state"

/** Studio `31` row 1: the reading row stands at `23 of 38` when the book starts being made. */
export const MAKING_READ_FROM = 23

/** The folder's reading while the book is made (A04, hand-off `30` row 1 with `31` row 1): the tray's reading row
 *  runs from `23 of 38` to the end in the bar's 6 s, then leaves with the making. Null when the scenario does not
 *  make the book. */
export function useMakingRun(): TrayRun | null {
  const making = useContext(BarStartContext)?.making ?? false
  const step = MAKING_MS / (PHOTO_COUNT - MAKING_READ_FROM)
  const [done, setDone] = useState<number | null>(making ? MAKING_READ_FROM : null)
  useEffect(() => {
    if (!making) return
    const timers = Array.from({ length: PHOTO_COUNT - MAKING_READ_FROM }, (_, i) =>
      window.setTimeout(
        () => {
          const next = MAKING_READ_FROM + i + 1
          setDone(next < PHOTO_COUNT ? next : null)
        },
        step * (i + 1),
      ),
    )
    return () => {
      timers.forEach((t) => {
        window.clearTimeout(t)
      })
    }
  }, [making, step])
  return done === null ? null : { kind: "read", done, all: PHOTO_COUNT, step }
}
