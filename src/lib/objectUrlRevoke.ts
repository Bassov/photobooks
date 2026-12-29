/** How often URLs held back by a mounted element are checked again. */
export const DEFERRED_REVOKE_RECHECK_MS = 1000

/** Elements that can make the browser fetch a `blob:` URL. */
const BLOB_REFERENCE_SELECTOR =
  '[src^="blob:"], [srcset*="blob:"], [style*="blob:"]'

const pending = new Set<string>()
let recheckTimer: ReturnType<typeof setTimeout> | undefined
/** `src` / `srcset` / `style` strings that hold a blob URL, read once per task. */
let referenceSnapshot: string[] | undefined

function blobReferences(): string[] {
  if (referenceSnapshot !== undefined) {
    return referenceSnapshot
  }
  const found: string[] = []
  for (const element of document.querySelectorAll(BLOB_REFERENCE_SELECTOR)) {
    for (const name of ['src', 'srcset', 'style']) {
      const value = element.getAttribute(name)
      if (value?.includes('blob:') === true) {
        found.push(value)
      }
    }
  }
  referenceSnapshot = found
  // The DOM may change in the next task; read it again then.
  queueMicrotask(() => {
    referenceSnapshot = undefined
  })
  return found
}

/** URLs a detached loader (an `Image` outside the document) still reads. */
const held = new Set<{ url: string }>()

/** True while a held loader or an element in the document still references `url`. */
export function isObjectUrlReferenced(url: string): boolean {
  return (
    [...held].some((hold) => hold.url === url) ||
    blobReferences().some((value) => value.includes(url))
  )
}

/**
 * Keep `url` alive for a loader the DOM scan cannot see (a detached `Image`
 * decode). A revoke asked for meanwhile waits for the returned release and
 * then for the usual DOM check.
 */
export function holdObjectUrl(url: string): () => void {
  const hold = { url }
  held.add(hold)
  return () => {
    held.delete(hold)
  }
}

function recheckPending(): void {
  recheckTimer = undefined
  for (const url of pending) {
    if (!isObjectUrlReferenced(url)) {
      pending.delete(url)
      URL.revokeObjectURL(url)
    }
  }
  scheduleRecheck()
}

function scheduleRecheck(): void {
  if (pending.size > 0 && recheckTimer === undefined) {
    recheckTimer = setTimeout(recheckPending, DEFERRED_REVOKE_RECHECK_MS)
  }
}

/**
 * Revoke an object URL once no element in the document references it. A
 * mounted `<img>` keeps its old `src` / `srcset` until it re-renders, and the
 * browser fetches it again on remount, clone or srcset switch: revoking it
 * then logs `net::ERR_FILE_NOT_FOUND`. Held URLs are revoked by a timer
 * after the element drops them. Without a DOM the URL is revoked now.
 */
export function revokeObjectUrlWhenUnused(url: string): void {
  if (typeof document === 'undefined' || !isObjectUrlReferenced(url)) {
    URL.revokeObjectURL(url)
    return
  }
  pending.add(url)
  scheduleRecheck()
}

/** Test seam: URLs held back because an element still references them. */
export function getDeferredRevokeCountForTests(): number {
  return pending.size
}
