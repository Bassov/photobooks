import { startTransition, useEffect, useRef, useState } from 'react'

/** How often the changes that are not urgent reach the render, at most, ms (twice a second). */
export const CALM_MS = 500

/** The hooks' changes waiting for the next beat: each takes its store's value as the beat runs. */
const waiting = new Set<() => void>()
let beat: ReturnType<typeof setTimeout> | undefined
/** `performance.now()` of the last beat; the first change after a quiet spell goes at once. */
let lastBeat = Number.NEGATIVE_INFINITY

function runBeat(): void {
  beat = undefined
  lastBeat = performance.now()
  const takes = [...waiting]
  waiting.clear()
  // every hook's change of this beat in one transition: the tray is drawn once for the book and its count
  startTransition(() => {
    for (const take of takes) take()
  })
}

/** Tests: no beat waiting and a quiet spell behind (a fake clock starts again at 0; uninstalling it drops a timer). */
export function resetCalmForTests(): void {
  clearTimeout(beat)
  beat = undefined
  waiting.clear()
  lastBeat = Number.NEGATIVE_INFINITY
}

function onBeat(take: () => void): void {
  waiting.add(take)
  if (beat !== undefined) return
  beat = setTimeout(
    runBeat,
    Math.min(CALM_MS, Math.max(0, lastBeat + CALM_MS - performance.now())),
  )
}

/**
 * A store's value as React state: a change `urgent` names reaches the render at once, any other at the next beat
 * (at most every {@link CALM_MS}), as a transition (read-leaves-the-editor-free). While a folder is read its
 * portions and counts land so: React draws them in slices that a click or the wheel interrupts, every hook's change
 * of a beat in one render, and no urgent render comes with each portion to start the tray's drawing over before it
 * is done (the read's photos still appear as they are read, at 4x too).
 *
 * `subscribe`, `read` and `urgent` keep their identity for the component's life (module functions, or made once).
 */
export function useCalm<T>(
  subscribe: (listener: () => void) => () => void,
  read: () => T,
  urgent: (was: T, now: T) => boolean,
): T {
  const [value, setValue] = useState(read)
  // the value last handed to React, urgent or at a beat
  const told = useRef(value)
  useEffect(() => {
    const take = () => {
      const now = read()
      told.current = now
      setValue(() => now)
    }
    // an urgent change leaves a take already waiting: at the beat it reads the same value, and React keeps it
    const change = () => {
      const now = read()
      if (Object.is(told.current, now)) return
      if (urgent(told.current, now)) take()
      else onBeat(take)
    }
    // a change between the first render and the subscription is not lost
    change()
    const off = subscribe(change)
    return () => {
      waiting.delete(take)
      off()
    }
    // Stryker disable next-line ArrayDeclaration: the three keep their identity for the component's life (the doc above)
  }, [subscribe, read, urgent])
  return value
}
