import { Layout, LayoutInfo, Rect, Size, type Key } from "react-aria-components"

/** The strip's gap between tiles and between its parts (Tray.css `.pk-tray-strip`, `.pk-tray-sec`). */
export const STRIP_GAP = 8
/** What a part after the first starts with: its 1 px divider, 4 px each side, then the gap before its first tile
 *  (Tray.css `.pk-tray-sec[data-after]::before`). */
export const DIVIDER = 4 + 1 + 4 + STRIP_GAP

/** How far a strip whose view is not measured yet is drawn from its start: the window's width, px. */
export const unmeasuredReach = (): number => (typeof window === "undefined" ? 0 : window.innerWidth)

/** A wheel in lines (Firefox) as pixels (as the table's camera counts it). */
const WHEEL_LINE_PX = 16

/** What of a wheel event the strip reads. */
export interface StripWheel {
  deltaX: number
  deltaY: number
  deltaMode: number
  ctrlKey: boolean
  metaKey: boolean
  shiftKey: boolean
}

/** How far a wheel over the strip moves it sideways, px (spec filmstrip "Mouse wheel scrolls the filmstrip
 *  sideways"): a wheel whose up-down turn is the stronger one; `null` leaves the event to the browser — a
 *  sideways swipe (the strip scrolls itself), Shift (the browser turns it sideways), Ctrl or ⌘ (not the strip's).
 *  `pagePx` is read only for a wheel counted in pages. */
export function sidewaysWheel(e: StripWheel, pagePx: () => number): number | null {
  if (e.ctrlKey || e.metaKey || e.shiftKey) return null
  if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return null
  const dy = e.deltaMode === 1 ? e.deltaY * WHEEL_LINE_PX : e.deltaMode === 2 ? e.deltaY * pagePx() : e.deltaY
  return Number.isFinite(dy) ? dy : null
}

/** One tile of a part: its key, its width over its height, and whether it is leaving (no width, no gap: the tiles
 *  after it close up). */
export interface StripTile {
  key: Key
  ratio: number
  leaving: boolean
}

/** Where a box of the strip stands along it, in px from the strip's start. */
export interface StripSpan {
  x: number
  width: number
}

/** The strip's boxes: each part's span and its tiles' spans, and the strip's whole width. */
export interface StripBoxes {
  parts: { span: StripSpan; tiles: StripSpan[] }[]
  width: number
}

/** The strip in one row, as the flex row it was drawn as (Tray.css): tiles `tileH` high, each as wide as its photo,
 *  8 apart; the parts 8 apart, each after the first opened by its divider. A leaving tile takes no room. */
export function stripBoxes(parts: readonly (readonly StripTile[])[], tileH: number): StripBoxes {
  let x = 0
  let drawn = 0
  const out: StripBoxes["parts"] = []
  for (const tiles of parts) {
    // a part with no tiles takes no room (nor its divider)
    if (tiles.length === 0) {
      out.push({ span: { x, width: 0 }, tiles: [] })
      continue
    }
    if (drawn > 0) x += STRIP_GAP
    const start = x
    if (drawn > 0) x += DIVIDER
    drawn += 1
    const spans: StripSpan[] = []
    let end = x
    for (const t of tiles) {
      const width = t.leaving ? 0 : tileH * t.ratio
      spans.push({ x, width })
      end = x + width
      if (!t.leaving) x = end + STRIP_GAP
    }
    x = end
    out.push({ span: { x: start, width: end - start }, tiles: spans })
  }
  return { parts: out, width: x }
}

/** The first of `spans` (by `x`) that reaches `from` or past it. */
function firstFrom(spans: readonly LayoutInfo[], from: number): number {
  let lo = 0
  let hi = spans.length
  while (lo < hi) {
    const mid = (lo + hi) >> 1
    const r = spans[mid]?.rect
    if (r !== undefined && r.x + r.width < from) lo = mid + 1
    else hi = mid
  }
  return lo
}

export interface StripLayoutOptions {
  /** The tiles' one height in px (the strip's content box). */
  tileH: number
  /** Each tile's width over its height. */
  ratioOf: (key: Key) => number
  /** The tiles leaving the strip (`Tray`'s `leaving`). */
  leaving: ReadonlySet<Key>
}

/** The tray strip's layout for React Aria's `Virtualizer`: one horizontal row of parts (`GridListSection`) and
 *  their tiles, each tile as wide as its photo. All of it is laid out at once (a thousand sums), so a key far off,
 *  Home or End, has its place at once; what is drawn is the view and one view's width on each side of it. */
export class StripLayout extends Layout {
  private boxes = new Map<Key, LayoutInfo>()
  private parts: { info: LayoutInfo; tiles: LayoutInfo[] }[] = []
  private content = new Size()
  private options: StripLayoutOptions | undefined

  override update(context: Parameters<Layout["update"]>[0]): void {
    const options = context.layoutOptions as StripLayoutOptions | undefined
    if (options) this.options = options
    const collection = this.virtualizer?.collection
    this.boxes = new Map()
    this.parts = []
    if (!collection || !this.options) {
      this.content = new Size()
      return
    }
    const { tileH, ratioOf, leaving } = this.options
    const sections = [...collection].filter((n) => n.type === "section")
    const tilesOf = sections.map((s) =>
      [...(collection.getChildren?.(s.key) ?? [])]
        .filter((n) => n.type === "item")
        .map((n) => ({ key: n.key, ratio: ratioOf(n.key), leaving: leaving.has(n.key) })),
    )
    const boxes = stripBoxes(tilesOf, tileH)
    sections.forEach((s, i) => {
      const part = boxes.parts[i]
      const tiles = tilesOf[i]
      if (!part || !tiles) return
      const info = new LayoutInfo("section", s.key, new Rect(part.span.x, 0, part.span.width, tileH))
      info.allowOverflow = true
      this.boxes.set(s.key, info)
      const infos = tiles.map((t, j) => {
        const span = part.tiles[j] ?? { x: part.span.x, width: 0 }
        const tile = new LayoutInfo("item", t.key, new Rect(span.x, 0, span.width, tileH))
        tile.parentKey = s.key
        tile.allowOverflow = true
        this.boxes.set(t.key, tile)
        return tile
      })
      this.parts.push({ info, tiles: infos })
    })
    this.content = new Size(boxes.width, tileH)
  }

  override shouldInvalidateLayoutOptions(next: StripLayoutOptions, last: StripLayoutOptions): boolean {
    return next.tileH !== last.tileH || next.ratioOf !== last.ratioOf || next.leaving !== last.leaving
  }

  override getVisibleLayoutInfos(rect: Rect): LayoutInfo[] {
    spinQ71Proof()
    // the tiles a fling comes to are drawn before it gets there (and the thumbs of those beside the view are
    // asked for first, `watchStripView`)
    const seen = this.virtualizer?.visibleRect
    const view = seen?.width ?? 0
    // a view not measured yet (the first render, a host without layout) draws the strip's start one window wide:
    // the strip spans the window under the canvas, so its measured view and the view's width after it reach at
    // least that far, and no tile is drawn (its picture asked for) that the measured render drops
    // the reach is taken from the view itself, not from `rect`: React Aria widens `rect` by a third of the view on
    // the side the strip moves to, and a fling that turns moves that third to the other side, so its first frame
    // back drew a third of a view of new tiles on top of its step (thumb-warm-slice). One view each side is more
    // than that third already
    const at = seen && view > 0 ? seen : rect
    const from = view > 0 ? at.x - view : 0
    const to = view > 0 ? at.x + at.width + view : unmeasuredReach()
    // a tile kept drawn (the focused one, React Aria's persisted keys) stays drawn wherever it is
    const kept = [...(this.virtualizer?.persistedKeys ?? [])]
      .map((key) => this.boxes.get(key))
      .filter((t): t is LayoutInfo => t !== undefined && (t.rect.x + t.rect.width < from || t.rect.x > to))
    const out: LayoutInfo[] = []
    for (const { info, tiles } of this.parts) {
      const shown = kept.filter((t) => t.parentKey === info.key)
      for (let i = firstFrom(tiles, from); i < tiles.length; i++) {
        const t = tiles[i]
        if (!t || t.rect.x > to) break
        shown.push(t)
      }
      if (shown.length === 0) continue
      // in the strip's order: the DOM is put in it once a scroll ends, for assistive tech
      out.push(info, ...shown.sort((a, b) => a.rect.x - b.rect.x))
    }
    return out
  }

  override getLayoutInfo(key: Key): LayoutInfo | null {
    return this.boxes.get(key) ?? null
  }

  override getContentSize(): Size {
    return this.content
  }
}

/** Q-71 proof: an 80 ms busy loop, never merge. */
function spinQ71Proof(): void {
  // only in a driven browser (e2e): the unit tests call the layout hundreds of times
  if (!navigator.webdriver) return
  for (const end = performance.now() + 80; performance.now() < end; ) {
    // spin
  }
}
