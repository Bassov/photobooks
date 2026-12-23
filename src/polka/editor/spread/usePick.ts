import { useEffect, useRef, type MouseEvent, type PointerEvent } from 'react'
import {
  getSpreadIdsSnapshot,
  getSpreadPaintSnapshot,
} from '../../../editor/bookStore'
import { editorKeysOff } from '../../../editor/editorKeysGate'
import { cancelReplace, getReplace } from '../state/replace'
import { back, getView, open, pickFrame } from '../state/view'
import { frameAt, pickBoxes } from './arrange'

/** A press that moved more than this (px) is a drag (the camera's pan), not a click. */
const CLICK_SLOP = 4

/** What a key goes to while the spread is on the table, given what is on. */
export type SpreadKey =
  'replace-off' | 'caption-off' | 'let-go' | 'back' | 'previous' | 'next' | null

/**
 * Arrange's keys (rd-prod-w2 §9 P12, the kit's `PhotoBar` and `OnTable`): Esc switches Replace or Caption off,
 * else lets the picked photo go, else goes back to the whole book; ← → turn the pager when nothing is picked.
 */
export function spreadKey(
  key: string,
  on: { replace: boolean; caption: boolean; picked: boolean },
): SpreadKey {
  if (key === 'Escape') {
    if (on.replace) return 'replace-off'
    if (on.caption) return 'caption-off'
    return on.picked ? 'let-go' : 'back'
  }
  if (on.picked || on.caption) return null
  if (key === 'ArrowLeft') return 'previous'
  if (key === 'ArrowRight') return 'next'
  return null
}

/** The spread `step` away from the open one, if there is one (← →, the bar's arrows). */
function turnPager(step: -1 | 1): void {
  const { spreadId } = getView()
  const ids = getSpreadIdsSnapshot()
  const next = spreadId === null ? undefined : ids[ids.indexOf(spreadId) + step]
  if (next !== undefined) open(next)
}

function typing(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable ||
      target.closest(
        'input, textarea, select, [role="menu"], [role="dialog"]',
      ) !== null)
  )
}

/** The frame of the open spread under a click on its paper box (`.pk-spread`), else null. */
function frameUnder(
  e: MouseEvent<HTMLElement>,
  spreadId: string,
): string | null {
  const box = e.currentTarget.querySelector('.pk-spread')
  const snapshot = getSpreadPaintSnapshot(spreadId)
  if (box === null || snapshot === undefined) return null
  const r = box.getBoundingClientRect()
  if (r.width <= 0 || r.height <= 0) return null
  const { resolved } = snapshot
  return frameAt(
    pickBoxes(resolved.items, resolved.spreadWidthMm, resolved.spreadHeightMm),
    (e.clientX - r.left) / r.width,
    (e.clientY - r.top) / r.height,
    r.width / r.height,
  )
}

/**
 * Picking on the open spread: a click on a photo picks it, a click anywhere else on the table lets it go, a double
 * click on a photo opens its caption; Esc and ← → as `spreadKey`. A press dragged further than a few pixels (the
 * camera's pan) picks nothing.
 */
export function usePick({
  spreadId,
  caption,
  onCaption,
  hand,
}: {
  spreadId: string
  caption: boolean
  onCaption: (on: boolean) => void
  /** The table's hand is taken or held: its keys are the camera's. */
  hand: boolean
}) {
  const press = useRef<{ x: number; y: number } | null>(null)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (
        hand ||
        e.defaultPrevented ||
        editorKeysOff() ||
        e.altKey ||
        e.ctrlKey ||
        e.metaKey ||
        e.shiftKey ||
        typing(e.target)
      )
        return
      const replace = getReplace().on
      const action = spreadKey(e.key, {
        replace: replace !== null,
        caption,
        picked: getView().pickedFrame !== null,
      })
      if (action === null) return
      e.preventDefault()
      if (action === 'replace-off') cancelReplace()
      else if (action === 'caption-off') onCaption(false)
      else if (action === 'let-go') pickFrame(null)
      else if (action === 'back') back()
      else turnPager(action === 'previous' ? -1 : 1)
    }
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
    }
  }, [caption, onCaption, hand])

  const onPointerDown = (e: PointerEvent<HTMLElement>) => {
    press.current = { x: e.clientX, y: e.clientY }
  }

  const onClick = (e: MouseEvent<HTMLElement>) => {
    const from = press.current
    press.current = null
    if (
      from !== null &&
      Math.hypot(e.clientX - from.x, e.clientY - from.y) > CLICK_SLOP
    )
      return
    if (
      e.target instanceof Element &&
      e.target.closest('.pk-capfield') !== null
    )
      return
    const frameId = frameUnder(e, spreadId)
    if (frameId !== getView().pickedFrame) {
      cancelReplace()
      onCaption(false)
    }
    pickFrame(frameId)
    if (frameId !== null && e.detail >= 2) onCaption(true)
  }

  return { onPointerDown, onClick }
}
