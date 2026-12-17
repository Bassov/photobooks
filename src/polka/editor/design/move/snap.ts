import type { RectMm } from '../../../../core'
import type { GridAnchors } from '../../../../editor/gridSnap'
import {
  buildSnapIndex,
  snapEdges,
  snapRect,
  type MovingEdges,
  type SnapGuide,
  type SnapIndex,
  type SnapLine,
  type SnapPage,
} from '../../../../editor/snapIndex'
import {
  LINE_PAST,
  lyingLineOf,
  mmText,
  type Caught,
  type EqualGaps,
  type SnapState,
} from '../../../kitDesign'

/** The Designer's words for what the product catches (Spec rd-prod-w3 §7 P23a); a grid band says its own. */
const WORDS: Readonly<Record<Exclude<SnapLine['kind'], 'grid'>, string>> = {
  frame: 'frame edge',
  'frame center': 'frame middle',
  trim: 'page edge',
  spine: 'fold',
  'page center': 'page middle',
  center: 'spread middle',
  guide: 'guide',
  'equal gap': 'equal gaps',
}

/** Two millimetre places this close are one (the index's anchors are sums of the same numbers). */
const SAME_MM = 1e-3

/** What a held move snaps to, built once at the press. */
export interface MoveSnap {
  index: SnapIndex
  /** Whether the grid shows: its bands (in the index) catch only then. */
  grid: boolean
  /** The frames not moved (mm), for the equal gaps' measures. */
  others: readonly RectMm[]
  widthMm: number
  heightMm: number
}

export interface MoveSnapInput {
  /** The frames that stay (mm). */
  others: readonly RectMm[]
  /** The guides shown; none while Guides is off. */
  guides: readonly SnapGuide[]
  page: SnapPage
  /** The grid's bands while the grid shows (`buildGridAnchors`), else null. */
  grid: GridAnchors | null
}

/** The snap of a held move; null when Snap is off (the bar's switch or `Shift S`; Alt is no bypass). */
export function moveSnap(
  input: MoveSnapInput,
  snapOn: boolean,
): MoveSnap | null {
  if (!snapOn) return null
  return {
    index: buildSnapIndex(
      input.others,
      input.guides,
      input.page,
      input.grid ?? undefined,
    ),
    grid: input.grid !== null,
    others: input.others,
    widthMm: input.page.widthMm,
    heightMm: input.page.heightMm,
  }
}

/** What a caught line is called: a grid line by its band's own words (the index's first anchor of that place, the
 *  one `snapRect` caught). */
function wordOf(snap: MoveSnap, line: SnapLine): string {
  if (line.kind !== 'grid') return WORDS[line.kind]
  const band = snap.index.grid[line.axis].find(
    (a) => Math.abs(a.mm - line.mm) < SAME_MM,
  )
  return band?.label ?? ''
}

/** The part of the moved box on a line: an edge, else its middle. */
function edgeOf<E extends string>(
  lo: number,
  size: number,
  mm: number,
  ends: readonly [E, E, E],
): E {
  if (Math.abs(mm - lo) < SAME_MM) return ends[0]
  if (Math.abs(mm - (lo + size)) < SAME_MM) return ends[1]
  return ends[2]
}

const overlapsDown = (a: RectMm, b: RectMm) =>
  a.y < b.y + b.height && b.y < a.y + a.height

/** Two frames beside each other across with this gap between them. */
function pairWithGap(
  row: readonly RectMm[],
  gap: number,
): readonly [RectMm, RectMm] | null {
  for (const a of row) {
    for (const b of row) {
      if (
        a !== b &&
        overlapsDown(a, b) &&
        Math.abs(b.x - (a.x + a.width) - gap) < 0.06
      )
        return [a, b]
    }
  }
  return null
}

/** The equal gaps a box moved across stands at among the frames that stay: its own gap to a neighbour and a pair's
 *  gap of the same width (the kit's `GapMeasure`, in fractions of the spread). */
export function gapsOf(
  box: RectMm,
  snap: Pick<MoveSnap, 'others' | 'widthMm' | 'heightMm'>,
): EqualGaps | null {
  const row = snap.others.filter((f) => overlapsDown(f, box))
  for (const f of row) {
    const before = box.x - (f.x + f.width)
    const after = f.x - (box.x + box.width)
    const gap = before > SAME_MM ? before : after
    if (!(gap > SAME_MM)) continue
    const pair = pairWithGap(row, gap)
    if (pair === null) continue
    const own: [number, number] =
      before > SAME_MM ? [f.x + f.width, box.x] : [box.x + box.width, f.x]
    const theirs: [number, number] = [pair[0].x + pair[0].width, pair[1].x]
    if (Math.abs(own[0] - theirs[0]) < SAME_MM) continue
    const all = [box, f, ...pair]
    const top = Math.max(...all.map((r) => r.y))
    const bottom = Math.min(...all.map((r) => r.y + r.height))
    const [first, second] = own[0] < theirs[0] ? [own, theirs] : [theirs, own]
    const fx = (v: number) => v / snap.widthMm
    return {
      gaps: [
        [fx(first[0]), fx(first[1])],
        [fx(second[0]), fx(second[1])],
      ],
      y: (top + bottom) / 2 / snap.heightMm,
      under: Math.max(...all.map((r) => r.y + r.height)) / snap.heightMm,
      label: `equal gaps, ${mmText(gap)} mm`,
    }
  }
  return null
}

function caught(
  snap: MoveSnap,
  line: SnapLine,
  box: RectMm,
  frame: string | undefined,
): Caught {
  const label = wordOf(snap, line)
  if (line.axis === 'x') {
    const edge = edgeOf(box.x, box.width, line.mm, ['l', 'r', 'm'] as const)
    return {
      axis: 'v',
      x: line.mm / snap.widthMm,
      y0: -LINE_PAST,
      y1: 1 + LINE_PAST,
      label,
      edge,
      frame,
    }
  }
  const edge = edgeOf(box.y, box.height, line.mm, ['t', 'b', 'c'] as const)
  const fraction = {
    x: box.x / snap.widthMm,
    y: box.y / snap.heightMm,
    w: box.width / snap.widthMm,
    h: box.height / snap.heightMm,
  }
  return lyingLineOf(
    { at: line.mm / snap.heightMm, kind: 'guide', label },
    fraction,
    edge,
    frame,
  )
}

export interface Snapped {
  /** The shift (mm) that lands the box on what it caught. */
  dx: number
  dy: number
  /** What the kit draws: the lines with their words, the equal gaps across; null when nothing caught. */
  state: SnapState | null
}

/**
 * A moved box (mm) caught by the product's snap (`snapRect`: 8 px for frames, guides, the page and equal gaps, 16 px
 * for the grid's bands while it shows; nearest wins), and what the kit draws for it. `frame`: the one frame moved,
 * whose line is left open on the caught edge. `pxPerMm`: screen px a millimetre at the camera's zoom.
 */
export function snapMove(
  snap: MoveSnap | null,
  box: RectMm,
  pxPerMm: number,
  frame?: string,
): Snapped {
  if (snap === null) return { dx: 0, dy: 0, state: null }
  const hit = snapRect(snap.index, box, {
    pxPerMm,
    altKey: false,
    grid: snap.grid,
  })
  if (hit.lines.length === 0) return { dx: hit.dx, dy: hit.dy, state: null }
  const moved = { ...box, x: box.x + hit.dx, y: box.y + hit.dy }
  const gapAcross = hit.lines.some(
    (l) => l.axis === 'x' && l.kind === 'equal gap',
  )
  const lines = hit.lines
    .filter((l) => l.kind !== 'equal gap')
    .map((l) => caught(snap, l, moved, frame))
  const gaps = gapAcross ? gapsOf(moved, snap) : null
  return {
    dx: hit.dx,
    dy: hit.dy,
    state: lines.length === 0 && gaps === null ? null : { lines, gaps },
  }
}

export interface SnappedSize {
  /** The sized box with its moving edges on what they caught. */
  rect: RectMm
  /** What the kit draws: the caught lines with their words; null when nothing caught. */
  state: SnapState | null
}

/**
 * A sized box (mm) whose `moving` edges are caught by the product's snap (`snapEdges`, the same pulls and words as
 * a move; Spec rd-prod-w3 §7 P23b, F3). The edges stay put when a catch would leave the box under `min` (mm).
 */
export function snapSize(
  snap: MoveSnap | null,
  rect: RectMm,
  moving: MovingEdges,
  pxPerMm: number,
  min: { width: number; height: number },
  frame?: string,
): SnappedSize {
  if (snap === null) return { rect, state: null }
  const hit = snapEdges(snap.index, rect, moving, {
    pxPerMm,
    altKey: false,
    grid: snap.grid,
  })
  const lines = hit.lines.filter((l) => l.kind !== 'equal gap')
  if (lines.length === 0) return { rect, state: null }
  const sized = {
    x: moving.left ? rect.x + hit.dx : rect.x,
    y: moving.top ? rect.y + hit.dy : rect.y,
    width: rect.width + (moving.left ? -hit.dx : hit.dx),
    height: rect.height + (moving.top ? -hit.dy : hit.dy),
  }
  if (sized.width < min.width || sized.height < min.height) {
    return { rect, state: null }
  }
  return {
    rect: sized,
    state: {
      lines: lines.map((l) => caught(snap, l, sized, frame)),
      gaps: null,
    },
  }
}
