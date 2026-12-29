import type { AssetSessionMeta } from '../../../editor/bookStore'
// scratch: tray-only change for the perf scope check (reverted)

type SessionMeta = ReadonlyMap<string, AssetSessionMeta>

/** The tray reads a photo's session name and decoded size (its low-res chip); an aspect or turn alone changes
 *  neither. */
function sameForTray(a: SessionMeta, b: SessionMeta): boolean {
  if (a.size !== b.size) return false
  for (const [id, next] of b) {
    const kept = a.get(id)
    if (
      kept?.name !== next.name ||
      kept.correctedWidth !== next.correctedWidth ||
      kept.correctedHeight !== next.correctedHeight
    )
      return false
  }
  return true
}

/**
 * A key for the tray's part of the session meta: a new key only when a photo's name or decoded size changed, the
 * one kept before for a publish of aspects alone. The tray's list, its fill order and its fill check are made
 * again on a new key only (thumb-warm-slice: hundreds of aspect publishes while thumbs are made).
 */
export function trayMetaKey(): (meta: SessionMeta) => object {
  let kept: SessionMeta | null = null
  let key = {}
  return (meta) => {
    if (meta === kept) return key
    if (kept !== null && !sameForTray(kept, meta)) key = {}
    kept = meta
    return key
  }
}
