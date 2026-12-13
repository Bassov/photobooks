/* Did not arrive: the toast (Designer Spec rd-demo-book-1 4). While any picture address is failed, one toast stands
   in the queue of the newest mounted host; when the count is 0 it is closed. `Try again` asks again (`retry`); a
   picture that fails again brings it back. `online` asks again with nothing said (core/arrival.ts). */
import { useEffect } from "react"
import { failedCount, retry, subscribe } from "../../core/arrival"
import type { ToastContent, ToastQueue } from "../ToastRegion/toastQueue"

export const PHOTO_TROUBLE_KEY = "photos-not-loaded"

/** The kit's two-line trouble toast with one action (Spec 4). It has an action, so it does not leave by time. */
export const PHOTO_TROUBLE: ToastContent = {
  key: PHOTO_TROUBLE_KEY,
  mark: "triangle",
  text: "Photos did not load",
  more: "Each place keeps its photo’s colour until the photo arrives. Nothing in the book has changed.",
  action: { label: "Try again", onAction: retry },
}

/** Designer decision: the hosts keep a stack and only the newest mounted one shows the toast, so two regions on one
 *  screen never show two. One entry per mounted hook (two hosts may share a queue). */
const hosts: { queue: ToastQueue }[] = []
let shownOn: ToastQueue | undefined
let unsubscribe: (() => void) | undefined

function sync(): void {
  const want = failedCount() > 0 ? hosts.at(-1)?.queue : undefined
  if (shownOn && shownOn !== want) shownOn.close(PHOTO_TROUBLE_KEY)
  // the toast may have left its queue (`Try again` closes it after `retry`): add it again while the count holds
  if (want && !want.visible.some((t) => t.key === PHOTO_TROUBLE_KEY)) want.add(PHOTO_TROUBLE)
  shownOn = want
}

/** Holds the photo trouble toast in `queue` while pictures did not arrive (Spec 4). Call it in each host with the
 *  queue of its `ToastRegion`. */
export function usePhotoTrouble(queue: ToastQueue): void {
  useEffect(() => {
    const entry = { queue }
    hosts.push(entry)
    unsubscribe ??= subscribe(sync)
    sync()
    return () => {
      hosts.splice(hosts.indexOf(entry), 1)
      if (hosts.length === 0) {
        unsubscribe?.()
        unsubscribe = undefined
      }
      sync()
    }
  }, [queue])
}
