import { useEffect, useState, useSyncExternalStore } from 'react'
import type { ResolvedItem, ResolvedSpread } from '../../../core'
import {
  getSpreadPaintSnapshot,
  subscribeSpread,
} from '../../../editor/bookStore'
import { loadFonts } from '../../../fonts/loadBookFonts'
import { textStyleFonts } from '../../../render/textStyles'

/** A text frame's box with its text left out, in fractions of the paper's box (the kit's `Frame`). */
export interface QuietFrame {
  x: number
  y: number
  w: number
  h: number
}

/** `scrollHeight` is whole px: a text node this close to its box fits. */
const ROUNDING_PX = 1

const NONE: readonly string[] = []

/**
 * Whether Arrange picks a frame (rd-prod-w2 §9 P21): a frame of this spread
 * that holds a photo (shown, missing or on its way). Text frames, empty frames
 * and a master's items are left alone: Design's.
 */
export function takesPick(item: ResolvedItem): boolean {
  return (
    item.text === undefined &&
    item.assetId !== undefined &&
    item.parent !== true
  )
}

/** The spread's own text frames that hold words (an empty one is Design's alone). */
function ownTexts(resolved: ResolvedSpread): ResolvedItem[] {
  return resolved.items.filter(
    (item) =>
      item.text !== undefined && item.text.text !== '' && item.parent !== true,
  )
}

/**
 * The frames Arrange marks with the kit's quiet `+` (`QuietOver`, rd-demo-1
 * 4.4): the spread's own text frames whose text is left out (`leftOut`, by
 * frame id), as fractions of the resolved spread, in paint order.
 */
export function quietFrames(
  resolved: ResolvedSpread,
  leftOut: readonly string[],
): QuietFrame[] {
  const width = resolved.spreadWidthMm
  const height = resolved.spreadHeightMm
  return ownTexts(resolved)
    .filter((item) => leftOut.includes(item.frameId))
    .map((item) => ({
      x: item.rectMm.x / width,
      y: item.rectMm.y / height,
      w: item.rectMm.width / width,
      h: item.rectMm.height / height,
    }))
}

/**
 * The spread's own text frames whose painted text (under `root`) runs past its
 * whole-line box: their words are left out.
 */
export function leftOutText(root: Element, resolved: ResolvedSpread): string[] {
  const painted = new Map(
    [...root.querySelectorAll('[data-frame-id]')].map((el) => [
      el.getAttribute('data-frame-id'),
      el.querySelector('.spread-frame-text'),
    ]),
  )
  return ownTexts(resolved)
    .filter((item) => {
      const node = painted.get(item.frameId)
      return (
        node instanceof HTMLElement &&
        node.scrollHeight > node.clientHeight + ROUNDING_PX
      )
    })
    .map((item) => item.frameId)
}

let fontsReady: Promise<void> | null = null

/** The book faces load once: a measure before them would break the lines elsewhere. */
function textFontsReady(): Promise<void> {
  fontsReady ??= loadFonts(textStyleFonts())
  return fontsReady
}

function same(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((id, i) => b[i] === id)
}

/**
 * The quiet `+` frames of the open spread painted under `root`: measured once
 * the book faces are in, again on each paint of the spread, on a change of
 * what is drawn under `root` and on its resize.
 */
export function useQuiet(spreadId: string, root: Element | null): QuietFrame[] {
  const snapshot = useSyncExternalStore(
    (listener) => subscribeSpread(spreadId, listener),
    () => getSpreadPaintSnapshot(spreadId),
  )
  const [leftOut, setLeftOut] = useState<readonly string[]>(NONE)
  useEffect(() => {
    if (root === null || snapshot === undefined) return
    let live = true
    const measure = () => {
      if (!live) return
      const now = leftOutText(root, snapshot.resolved)
      setLeftOut((was) => (same(was, now) ? was : now))
    }
    textFontsReady().then(measure, measure)
    const resized = new ResizeObserver(measure)
    resized.observe(root)
    const changed = new MutationObserver(measure)
    changed.observe(root, { childList: true, subtree: true })
    return () => {
      live = false
      resized.disconnect()
      changed.disconnect()
    }
  }, [root, snapshot])
  return snapshot === undefined ? [] : quietFrames(snapshot.resolved, leftOut)
}
