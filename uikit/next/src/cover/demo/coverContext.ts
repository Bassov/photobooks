import { createContext, useContext, useEffect } from "react"
import type { ToastContent, ToastQueue } from "../../ui/ToastRegion/ToastRegion"
import { COVER, type Cover } from "./cover"

/** The book's cover as the Cover screen last set it (design, colour, title font), for the whole book's Cover and
 *  Back cover cells. Without a provider: the sample cover. */
export const CoverContext = createContext<Cover>(COVER)

/** Keeps a change of the cover made outside the Cover screen (the whole book's review relinking or removing its
 *  missing file, M237) in the cover every screen shares. Without a provider: none, the whole book keeps it alone. */
export const KeepCoverContext = createContext<((cover: Cover) => void) | null>(null)

/** The toast a book opens with besides rd-book's own (C20: the title font did not load), while the whole book the
 *  book opened on stands. Null once the whole book was left: coming back shows no second toast. */
export const OpeningToastContext = createContext<ToastContent | null>(null)

/** Queues the stage's opening toast in the whole book's queue. Called after the whole book's own missing photos'
 *  toast, so that one stands above (the newest stands lowest; rd-cover-1 4.9.5). */
export function useOpeningToast(queue: ToastQueue) {
  const opening = useContext(OpeningToastContext)
  useEffect(() => {
    if (!opening) return
    const key = queue.add(opening)
    return () => {
      queue.close(key)
    }
  }, [queue, opening])
}
