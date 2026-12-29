import { installThumbBackgroundWarm } from '../../../editor/thumbBackgroundWarm'
import {
  noteFilmstripScroll,
  setThumbViewportProvider,
} from '../../../editor/thumbCache'
import { setTrayViewAssetIds } from '../../../photo/assetPool'

/**
 * While the tray's strip scrolls, the thumb pipeline keeps quiet as it does for the old filmstrip (no thumb
 * landings flushed mid-fling). Returns the remover.
 */
function noteStripScrolls(): () => void {
  const onScroll = (e: Event) => {
    if (
      e.target instanceof Element &&
      e.target.classList.contains('pk-tray-strip')
    )
      noteFilmstripScroll()
  }
  document.addEventListener('scroll', onScroll, {
    capture: true,
    passive: true,
  })
  return () => {
    document.removeEventListener('scroll', onScroll, { capture: true })
  }
}

/** How far beside the strip's view a tile still counts as in it (the root margin, a share of the strip's width):
 *  the tiles a fling stops next to get their thumbs with the view's own. */
export const BESIDE_VIEW = '0px 50%'

const STRIP = '.pk-tray-strip'
const TILE = '[data-photo]'

/** The tiles at and inside `node`. */
function tilesIn(node: Node): Element[] {
  if (!(node instanceof Element)) return []
  const inside = [...node.querySelectorAll(TILE)]
  return node.matches(TILE) ? [node, ...inside] : inside
}

/**
 * A tile whose photo changed in place (`record`, its `data-photo`): the strip is virtualized, and a row it reuses
 * draws another photo in the same element. The photo it drew leaves `inView`, and the element is watched again (a
 * fresh first entry for the photo it draws now). Returns whether a photo left.
 */
function redrawn(
  record: MutationRecord,
  seen: IntersectionObserver,
  inView: Set<string>,
): boolean {
  const tile = record.target
  if (tile instanceof Element) {
    seen.unobserve(tile)
    // a row taken out in the same batch is not watched again; the photo it drew leaves all the same
    if (tile.isConnected && tile.matches(TILE)) seen.observe(tile)
  }
  return record.oldValue !== null && inView.delete(record.oldValue)
}

/**
 * The tiles in the tray strip's view and just beside it (`BESIDE_VIEW`), as the old filmstrip's scrollport window:
 * both thumb queues serve them first (the cache's reads, `setThumbViewportProvider`; the decode pool's now lane,
 * `setTrayViewAssetIds`), so a stopped strip paints its tiles while the folder is still read. A tile that leaves
 * the view goes back in its line. One IntersectionObserver on the strip (no layout read per scroll); the tiles
 * that mount later, and a strip drawn again, are watched as they come. Returns the remover.
 */
export function watchStripView(tray: Element): () => void {
  // a host without it (jsdom) keeps the queues' own order
  if (typeof IntersectionObserver === 'undefined') return () => undefined
  const inView = new Set<string>()
  let strip: Element | null = null
  let seen: IntersectionObserver | null = null
  let publishing = false
  const publish = () => {
    publishing = false
    setTrayViewAssetIds([...inView])
  }
  const changed = () => {
    if (publishing) return
    publishing = true
    queueMicrotask(publish)
  }
  const onSeen = (entries: IntersectionObserverEntry[]) => {
    for (const entry of entries) {
      const id = entry.target.getAttribute('data-photo')
      if (id === null) continue
      if (entry.isIntersecting) inView.add(id)
      else inView.delete(id)
    }
    changed()
  }
  const findStrip = () => {
    const next = tray.querySelector(STRIP)
    if (next === strip) return false
    seen?.disconnect()
    inView.clear()
    strip = next
    seen =
      strip === null
        ? null
        : new IntersectionObserver(onSeen, {
            root: strip,
            rootMargin: BESIDE_VIEW,
          })
    if (strip !== null) for (const tile of tilesIn(strip)) seen?.observe(tile)
    changed()
    return true
  }
  const mounts = new MutationObserver((records) => {
    if (findStrip() || seen === null) return
    let left = false
    for (const record of records) {
      if (record.type === 'attributes') {
        left = redrawn(record, seen, inView) || left
        continue
      }
      for (const node of record.addedNodes)
        for (const tile of tilesIn(node)) seen.observe(tile)
      // a tile moved (between the strip's parts) is back by now: it stays watched
      for (const node of record.removedNodes)
        for (const tile of tilesIn(node)) {
          if (tile.isConnected) continue
          seen.unobserve(tile)
          const id = tile.getAttribute('data-photo')
          if (id !== null) left = inView.delete(id) || left
        }
    }
    if (left) changed()
  })
  mounts.observe(tray, {
    childList: true,
    subtree: true,
    attributeFilter: ['data-photo'],
    attributeOldValue: true,
  })
  const offProvider = setThumbViewportProvider(() => [...inView])
  findStrip()
  return () => {
    mounts.disconnect()
    seen?.disconnect()
    offProvider()
    inView.clear()
    setTrayViewAssetIds([])
  }
}

/** The tray's thumb lanes: the idle warm lane, the strip's scroll quiet and its view first (`watchStripView`).
 *  Returns the remover of all three. */
export function trayThumbLanes(tray: Element): () => void {
  // a photo the lane cannot read goes to its import, as a tile's failed ask does: named not added (a HEIC stays a
  // tile, the others leave the tray). Only the drawn tiles ask, so the lane is how a file far from the view is
  // named (thumbs-for-drawn-tiles)
  const offWarm = installThumbBackgroundWarm()
  const offScroll = noteStripScrolls()
  const offView = watchStripView(tray)
  return () => {
    offWarm()
    offScroll()
    offView()
  }
}
