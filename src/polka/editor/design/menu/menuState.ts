import { layerOf, type Frame, type Spread } from '../../../../core'
import type { FrameMenuKind, FrameMenuState } from '../../../kitDesign'

/** What the kit's `FrameMenu` is drawn for: its kind and the state that turns rows off or renames them. */
export interface MenuOf {
  kind: FrameMenuKind
  state: FrameMenuState
}

/** The kind of the picked frames (the kit's five): several; one locked photo frame; a text, photo or empty one. */
export function menuKind(frames: readonly Frame[]): FrameMenuKind {
  const [one] = frames
  if (frames.length > 1 || one === undefined) return 'several'
  if (one.kind === 'text') return 'text'
  if (one.assetId === undefined) return 'empty'
  return one.locked === true ? 'locked' : 'photo'
}

/** Whether the picked frames hold the spread's top layers (`front`) or its bottom ones (`back`), all of them. */
export function holdsEnd(
  spread: Spread,
  ids: readonly string[],
  end: 'front' | 'back',
): boolean {
  const count = spread.frames.length
  return ids.every((id) => {
    const at = layerOf(spread, id)
    if (at === null) return false
    return end === 'back'
      ? at.layer <= ids.length
      : at.layer > count - ids.length
  })
}

/**
 * The menu for the frames `ids` picked on `spread` (Spec rd-prod-w3 §9 P26), or null when none of them is there.
 * `copied`: the clipboard holds frames (`frameClipboardMirror`), so `Paste` acts.
 */
export function menuOf(
  spread: Spread,
  ids: readonly string[],
  copied: boolean,
): MenuOf | null {
  const frames = spread.frames.filter((f) => ids.includes(f.id))
  if (frames.length === 0) return null
  const here = frames.map((f) => f.id)
  return {
    kind: menuKind(frames),
    state: {
      count: frames.length,
      locked: frames.every((f) => f.locked === true),
      copied,
      atFront: holdsEnd(spread, here, 'front'),
      atBack: holdsEnd(spread, here, 'back'),
      fitted:
        frames.length === 1 &&
        frames.every((f) => f.assetId !== undefined && f.fit === 'fit'),
    },
  }
}
