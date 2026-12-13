import { useSyncExternalStore } from "react"

/* How many lines of each text frame are left out (D17): `TextFrame` measures them on the page, the inspector's
   warning reads them. A store of the kit's page, by frame id; a frame not on the page has none. */

const counts = new Map<string, number>()
const heard = new Set<() => void>()

const tell = () => {
  for (const f of heard) f()
}

/** A frame's count of lines left out, as measured (0 takes it away). */
export function setHidden(id: string, n: number) {
  if ((counts.get(id) ?? 0) === n) return
  if (n === 0) counts.delete(id)
  else counts.set(id, n)
  tell()
}

const listen = (f: () => void) => {
  heard.add(f)
  return () => {
    heard.delete(f)
  }
}

/** The lines of the frame `id` that are left out, live. */
export function useHidden(id: string): number {
  return useSyncExternalStore(listen, () => counts.get(id) ?? 0)
}
