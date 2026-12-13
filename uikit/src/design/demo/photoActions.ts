import { useSyncExternalStore } from "react"
import type { StyleLook } from "./limits"
import { type FrameStyle, type OwnStyle, SAMPLE_OWN, saveStyle } from "./styles"

/* What the frame panel of Design's demo does beyond Design's own state (Designer spec rd-design 4.10): the user's own
   styles, which `Save as a style…` adds to. Design keeps none, so they live here for the page's life, the same list
   for every frame and spread. Kit only. */

let own: readonly OwnStyle[] = SAMPLE_OWN
const listeners = new Set<() => void>()

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}
const ownNow = () => own

/** The user's styles (`Your own`): the sample's, then each one saved. */
export const useOwnStyles = (): readonly OwnStyle[] => useSyncExternalStore(subscribe, ownNow)

/** `Save style`: the look saved under `Your own` with this name; the frame's style it becomes. */
export function saveOwnStyle(name: string, look: StyleLook): FrameStyle {
  const next = saveStyle(own, name, look)
  own = next.own
  for (const l of listeners) l()
  return next.style
}
