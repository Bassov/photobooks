import { useCallback, useRef } from "react"
import { type ToastQueue, UNDO_KEY } from "../../ui/ToastRegion/ToastRegion"

/** A master change's toast (Spec 4.2: `Pages 7–8 use master B. 2 changed items stay as the spread’s own` `Undo`). */
export interface MasterToast {
  text: string
  onUndo: () => void
}

/** The master toast of a spread (M253, M254): the next master change of the same spread takes the standing one away
 *  at once (a change that keeps nothing says nothing, so its toast is `null`); one that keeps items puts its own in
 *  the standing one's place. A toast of another spread, or one that took the master toast's place since, stays.
 *  `spread`: the spread the change is of (its pages). The inspector's select (ItemDemo) and the tag's menu or a
 *  carried master (TagDemo) go through it. */
export function useMasterToast(queue: ToastQueue): (spread: string, toast: MasterToast | null) => void {
  const standing = useRef<{ spread: string; text: string } | null>(null)
  return useCallback(
    (spread: string, toast: MasterToast | null) => {
      const was = standing.current
      const up = was !== null && queue.visible.some((t) => t.key === UNDO_KEY && t.text === was.text)
      if (toast === null) {
        if (was?.spread !== spread) return
        standing.current = null
        if (up) queue.close(UNDO_KEY)
        return
      }
      standing.current = { spread, text: toast.text }
      queue.add({ text: toast.text, action: { label: "Undo", onAction: toast.onUndo } })
    },
    [queue],
  )
}
