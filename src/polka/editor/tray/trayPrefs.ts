import { clampTile } from '../../kitFrame'

/** The tray's height (Designer decision, Spec rd-prod-w2 §8): a new key; the old one holds the old strip's thumb
 *  size. */
export const TRAY_KEY = 'photobooks.polka.tray.v1'

/** The kit's default tile is 7.1 % of the window (`defaultTile`). */
const TILE_PER_WIN = 0.071

/** Below the kept tile by this much, so the tray's height (rounded up to a pixel) is the one it had. */
const UNDER = 0.001

/** The tile height kept, or null (the kit's default). */
export function readTrayTile(storage: Storage = localStorage): number | null {
  let raw: string | null
  try {
    raw = storage.getItem(TRAY_KEY)
  } catch {
    return null
  }
  if (raw === null) return null
  try {
    const tile = (JSON.parse(raw) as { tile?: unknown }).tile
    return typeof tile === 'number' && Number.isFinite(tile)
      ? clampTile(tile)
      : null
  } catch {
    return null
  }
}

/** Keep `tile` (null forgets it). A storage that refuses leaves the tray as it is. */
export function writeTrayTile(
  tile: number | null,
  storage: Storage = localStorage,
): void {
  try {
    if (tile === null) storage.removeItem(TRAY_KEY)
    // to a hundredth: a tile restored just under its value comes back whole
    else
      storage.setItem(
        TRAY_KEY,
        JSON.stringify({ tile: Math.round(clampTile(tile) * 100) / 100 }),
      )
  } catch {
    // private mode or a full quota: the height is not kept
  }
}

/** The window height whose default tile is `tile` (the kit's tray takes its default from its `bounds`). */
export function winForTile(tile: number): number {
  return (tile - UNDER) / TILE_PER_WIN
}

/** The tile height in a tray root's own style (`--pk-tile-h: 72px`), or null when it has none. */
export function tileOfStyle(value: string): number | null {
  const px = Number.parseFloat(value)
  return Number.isFinite(px) ? px : null
}
