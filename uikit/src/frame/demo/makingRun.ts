import { useContext, useEffect, useState } from "react"
import { BarStartContext } from "../TopBar/barDemo"
import type { ToastQueue } from "../../ui/ToastRegion/ToastRegion"
import { runToast, type TrayRun } from "../Tray/trayModel"
import { CHECK_MS, MAKING_MS, SAMPLE_PHOTOS as PHOTO_COUNT } from "./state"

/** Studio `31` row 1: the reading row stands at `76 of 91` when the book starts being made (15 to go, as the
 *  Studio's `23 of 38`). */
export const MAKING_READ_FROM = 76

/** The folder's reading while the book is made (A04, hand-off `30` row 1 with `31` row 1): the tray's reading row
 *  runs from `76 of 91` to the end in the bar's 6 s, then leaves with the making. Null when the scenario does not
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

/** The folder menu's `Check for new photos` (hand-off 4.2, "a folder with no new photos"): the tray's check row
 *  runs through the 91 in `CHECK_MS`, then leaves and one plain toast says `No new photos in <folder>`, as on the
 *  tray page (rd-frame M189). `run` is null while no check runs. */
export function useCheckRun(folder: string, toasts: ToastQueue) {
  const step = CHECK_MS / PHOTO_COUNT
  const [done, setDone] = useState<number | null>(null)
  const running = done !== null
  useEffect(() => {
    if (!running) return
    const timers = Array.from({ length: PHOTO_COUNT }, (_, i) =>
      window.setTimeout(
        () => {
          const next = i + 1
          if (next < PHOTO_COUNT) setDone(next)
          else {
            setDone(null)
            toasts.add(runToast({ kind: "check", all: PHOTO_COUNT }, folder, 0, 0))
          }
        },
        step * (i + 1),
      ),
    )
    return () => {
      timers.forEach((t) => {
        window.clearTimeout(t)
      })
    }
  }, [running, step, folder, toasts])
  const run: TrayRun | null = done === null ? null : { kind: "check", done, all: PHOTO_COUNT, step }
  return { run, onCheck: () => setDone(0) }
}
