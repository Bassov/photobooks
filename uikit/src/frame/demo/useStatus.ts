import { type ReactNode, useCallback, useEffect, useRef, useState } from "react"
import type { TableStatus } from "../Table/Table"

/** How long the line takes to leave after the gesture ends (spec rd-frame 4.1; `--t-move`). */
const OUT_MS = 240

/** The demo's status line (kit only; spec rd-frame 5, A15): `held` stands from the start; a drag over the table
 *  shows the next of `samples` at once (in over 120 ms when none stood), and when the drag ends the line fades
 *  over 240 ms and leaves. Reduced motion: it leaves at once. */
export function useStatus(held: ReactNode | null, samples: readonly ReactNode[]) {
  const [status, setStatus] = useState<(TableStatus & { id: number }) | null>(
    held === null ? null : { text: held, id: 0 },
  )
  const next = useRef(0)
  const inGesture = useRef(false)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  useEffect(() => () => clearTimeout(timer.current), [])

  const onDrag = useCallback(
    (phase: "move" | "end") => {
      if (phase === "move") {
        if (inGesture.current || samples.length === 0) return
        inGesture.current = true
        clearTimeout(timer.current)
        const text = samples[next.current % samples.length]
        next.current += 1
        // a line still standing takes the new sentence at once; one leaving or gone comes in afresh
        setStatus((s) => (s && !s.out ? { ...s, text } : { text, id: (s?.id ?? 0) + 1 }))
        return
      }
      if (!inGesture.current) return
      inGesture.current = false
      setStatus((s) => (s ? { ...s, out: true } : s))
      const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches
      timer.current = setTimeout(() => setStatus((s) => (s?.out ? null : s)), still ? 0 : OUT_MS)
    },
    [samples],
  )

  return { status, onDrag }
}
