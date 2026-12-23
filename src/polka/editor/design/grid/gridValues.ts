import {
  effectiveGrid,
  getSpreadPageCount,
  GRID_FIELDS,
  parentAsSpread,
  parentLetter,
  resolveLayoutGrid,
  spreadParent,
  type Book,
  type BookOp,
  type GridField,
  type GridPatch,
  type GridValues,
} from '../../../../core'
import {
  BACKGROUNDS,
  type DesignGrid,
  type GridKey,
  type GridSource,
} from '../../../kitDesign'

/** The kit's Grid numbers against the engine's fields (Spec rd-prod-w3 §8 P24a, map M). */
export const FIELD_OF: Readonly<Record<GridKey, GridField>> = {
  cols: 'columns',
  rows: 'rows',
  gutter: 'columnGutterMm',
  rowGap: 'rowGutterMm',
  top: 'top',
  bottom: 'bottom',
  inside: 'inside',
  outside: 'outside',
}

const KEYS = Object.keys(FIELD_OF) as readonly GridKey[]
const MARGINS = ['top', 'bottom', 'inside', 'outside'] as const

/** The engine's grid as the kit draws it. */
export function designGrid(v: GridValues): DesignGrid {
  return {
    cols: v.columns,
    rows: v.rows,
    gutter: v.columnGutterMm,
    rowGap: v.rowGutterMm,
    margins: {
      top: v.top,
      bottom: v.bottom,
      inside: v.inside,
      outside: v.outside,
    },
  }
}

/** The eight numbers the Grid section shows. */
export function gridNumbers(v: GridValues): Record<GridKey, number> {
  const out = {} as Record<GridKey, number>
  for (const key of KEYS) out[key] = v[FIELD_OF[key]]
  return out
}

/** What the Spread panel shows for one spread. */
export interface SpreadGridPanel {
  spreadId: string
  /** The master's letter; `null`: the spread has no master. */
  master: string | null
  source: GridSource
  values: Readonly<Record<GridKey, number>>
  /** Numbers of the spread's own that differ from what it would read without them (the kit's dots). */
  differs: ReadonlySet<GridKey>
  /** The engine's fields the spread holds of its own. */
  own: ReadonlySet<GridField>
  /** The four margins are one number (where `Same on all sides` starts). */
  equalMargins: boolean
  /** The chosen swatch of `BACKGROUNDS`; -1: a colour of none. */
  background: number
}

/** The swatch of the spread's colour, else the book's page colour, else white. */
function backgroundIndex(color: string | undefined): number {
  const c = (color ?? BACKGROUNDS[0]?.color ?? '').toLowerCase()
  return BACKGROUNDS.findIndex((s) => s.color === c)
}

/** The Spread panel of `spreadId`; null when the spread is gone. */
export function spreadGridPanel(
  book: Book,
  spreadId: string,
): SpreadGridPanel | null {
  const spread = book.spreads.find((s) => s.id === spreadId)
  if (spread === undefined) return null
  const parent = spreadParent(book, spread)
  const master = parent === undefined ? null : parentLetter(book, parent)
  const { values, source } = effectiveGrid(book, spread)
  const bare = { ...spread }
  delete bare.layoutGrid
  const without = effectiveGrid(book, bare).values
  const own = new Set(GRID_FIELDS.filter((f) => source[f] === 'spread'))
  const differs = new Set(
    master === null
      ? []
      : KEYS.filter((k) => {
          const f = FIELD_OF[k]
          return own.has(f) && values[f] !== without[f]
        }),
  )
  return {
    spreadId,
    master,
    source: master === null || own.size > 0 ? 'custom' : 'master',
    values: gridNumbers(values),
    differs,
    own,
    equalMargins: MARGINS.every((m) => values[m] === values.top),
    background: backgroundIndex(
      spread.backgroundColor ?? book.settings.pageColor,
    ),
  }
}

function sameSet<T>(a: ReadonlySet<T>, b: ReadonlySet<T>): boolean {
  return a.size === b.size && [...a].every((v) => b.has(v))
}

/** Two panels that read the same (a guide added, a frame moved): the panel drawn from the first one stays. */
export function samePanel(
  a: SpreadGridPanel | null,
  b: SpreadGridPanel | null,
): boolean {
  if (a === null || b === null) return a === b
  return (
    a.spreadId === b.spreadId &&
    a.master === b.master &&
    a.source === b.source &&
    a.equalMargins === b.equalMargins &&
    a.background === b.background &&
    KEYS.every((k) => a.values[k] === b.values[k]) &&
    sameSet(a.differs, b.differs) &&
    sameSet(a.own, b.own)
  )
}

/** A grid write: the spread's own, or with no master the book's where the spread holds none of the fields. */
function writeOp(panel: SpreadGridPanel, patch: GridPatch): BookOp {
  const fields = Object.keys(patch) as GridField[]
  if (panel.master === null && !fields.some((f) => panel.own.has(f))) {
    return { type: 'setBookGrid', patch }
  }
  return { type: 'setSpreadGrid', spreadId: panel.spreadId, patch }
}

const isMarginKey = (key: GridKey): boolean =>
  (MARGINS as readonly string[]).includes(key)

/** A typed number (the kit's, in its range already); with `Same on all sides` a margin sets all four. */
export function valueOp(
  panel: SpreadGridPanel,
  key: GridKey,
  value: number,
  same: boolean,
): BookOp {
  if (same && isMarginKey(key)) {
    return writeOp(panel, {
      top: value,
      bottom: value,
      inside: value,
      outside: value,
    })
  }
  return writeOp(panel, { [FIELD_OF[key]]: value })
}

/** `From master` drops the spread's own numbers; `Custom` takes the shown ones as its own. Null: nothing changes. */
export function sourceOp(
  panel: SpreadGridPanel,
  source: GridSource,
): BookOp | null {
  if (panel.master === null || source === panel.source) return null
  if (source === 'master') {
    return { type: 'resetSpreadGrid', spreadId: panel.spreadId }
  }
  const patch: GridPatch = {}
  for (const key of KEYS) patch[FIELD_OF[key]] = panel.values[key]
  return { type: 'setSpreadGrid', spreadId: panel.spreadId, patch }
}

/** `Same on all sides` on: the four margins take Top. Null: they are one number already, or it went off. */
export function sameOp(panel: SpreadGridPanel, on: boolean): BookOp | null {
  if (!on || panel.equalMargins) return null
  return valueOp(panel, 'top', panel.values.top, true)
}

/** `Same on all sides` as it reads, on the Spread panel and the master's: on when the four margins are one number,
 *  unless switched off (kit `customOf` / `MasterInspector`). */
export function sameShown(panel: SpreadGridPanel, heldOff: boolean): boolean {
  return panel.equalMargins && !heldOff
}

/** A swatch picked: the spread's colour. */
export function backgroundOp(spreadId: string, index: number): BookOp | null {
  const swatch = BACKGROUNDS[index]
  if (swatch === undefined) return null
  return { type: 'setSpreadBackground', spreadId, color: swatch.color }
}

/** How the layer draws the spread's grid: the kit's grid over the pair's millimetres, a single page its half. */
export interface GridLayout {
  grid: DesignGrid
  spreadMm: { w: number; h: number }
  /** A single page: the half of the pair it is (`right` the first page, `left` the last); null: a pair. */
  half: 'left' | 'right' | null
}

/** The engine's resolved grid of `spreadId` as the kit's `GridUnder` takes it; null when the spread is gone. */
export function gridLayout(book: Book, spreadId: string): GridLayout | null {
  const { widthMm, heightMm } = book.settings.trim
  const index = book.spreads.findIndex((s) => s.id === spreadId)
  if (index < 0) {
    // a master (wave 4): its own grid over the book's, a pair
    const parent = book.parents?.find((p) => p.id === spreadId)
    if (parent === undefined) return null
    return {
      grid: designGrid(effectiveGrid(book, parentAsSpread(parent)).values),
      spreadMm: { w: widthMm * 2, h: heightMm },
      half: null,
    }
  }
  const { values } = resolveLayoutGrid(book, index)
  const pages = getSpreadPageCount(index, book.spreads.length)
  return {
    grid: designGrid(values),
    spreadMm: { w: widthMm * 2, h: heightMm },
    half: pages === 2 ? null : index > 0 ? 'left' : 'right',
  }
}
