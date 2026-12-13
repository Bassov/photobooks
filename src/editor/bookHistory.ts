import type { Book, BookOp } from '../core'

/**
 * Undoable slice of the document: layout (incl. the book grid and the parents
 * with their items and grids), title and cover. Gallery, assets and session
 * meta are transient (import keeps landing while the user edits), so undo
 * never rolls them back.
 */
export interface HistorySnapshot {
  spreads: Book['spreads']
  parents: Book['parents']
  defaultParentId: Book['defaultParentId']
  title: Book['title']
  layoutGrid: Book['layoutGrid']
  cover: Book['cover']
  settings: Book['settings']
  endpapers: Book['endpapers']
  frameStyles: Book['frameStyles']
  pageNumbering: Book['pageNumbering']
  printProfile: Book['printProfile']
}

export interface History {
  past: readonly HistorySnapshot[]
  future: readonly HistorySnapshot[]
  /** Coalesce key of the newest `past` entry, if it may absorb more ops. */
  key: string | undefined
  /** Step names, parallel to `past` / `future` (same index = same step). */
  pastLabels: readonly string[]
  futureLabels: readonly string[]
}

const HISTORY_LIMIT = 100

export const EMPTY_HISTORY: History = {
  past: [],
  future: [],
  key: undefined,
  pastLabels: [],
  futureLabels: [],
}

export function snapshotOf(book: Book): HistorySnapshot {
  return {
    spreads: book.spreads,
    parents: book.parents,
    defaultParentId: book.defaultParentId,
    title: book.title,
    layoutGrid: book.layoutGrid,
    cover: book.cover,
    settings: book.settings,
    endpapers: book.endpapers,
    frameStyles: book.frameStyles,
    pageNumbering: book.pageNumbering,
    printProfile: book.printProfile,
  }
}

type OpType = BookOp['type']
type OpOf<T extends OpType> = Extract<BookOp, { type: T }>
/** Method-shaped so a per-op fact widens to the whole-union fact. */
type OpFn<T extends OpType, R> = {
  fn(op: OpOf<T>): R
}['fn']

/** History facts of one op type. */
export type OpHistoryFacts<T extends OpType = OpType> =
  | { readonly undoable: false }
  | {
      readonly undoable: true
      /** Short name of the step, for the undo / redo tooltip. */
      readonly label: string | OpFn<T, string>
      /** Consecutive ops with the same key share one step. */
      readonly coalesce?: OpFn<T, string | undefined>
    }

/** "Cut frame" / "Cut 3 frames" (kit `countLabel`). */
function framesLabel(verb: string, count: number): string {
  return count > 1 ? `${verb} ${String(count)} frames` : `${verb} frame`
}

const NOT_A_STEP = { undoable: false } as const

/** A step with a fixed name and no coalescing. */
function step(label: string): {
  readonly undoable: true
  readonly label: string
} {
  return { undoable: true, label }
}

/**
 * Every op type's history facts. A full record: a new `BookOp` member does not
 * compile until it says whether it is a step, its label and its coalescing.
 * Gallery ops are not steps, nor is a saved custom profile reaching the book
 * (`refreshPrintProfile`).
 */
export const OP_HISTORY: { readonly [T in OpType]: OpHistoryFacts<T> } = {
  addToGallery: NOT_A_STEP,
  removeFromGallery: NOT_A_STEP,
  removeManyFromGallery: NOT_A_STEP,
  place: step('Place photo'),
  replace: step('Replace photo'),
  unplace: step('Remove photo'),
  fillSpread: step('Fill spread'),
  insertSpreadWithAssets: step('Insert spread'),
  fillBook: step('Fill book'),
  setCrop: {
    undoable: true,
    label: 'Crop',
    coalesce: (op) => `crop:${op.spreadId}:${op.frameId}`,
  },
  resetCrop: {
    undoable: true,
    label: 'Reset crop',
    coalesce: (op) => `crop:${op.spreadId}:${op.frameId}`,
  },
  setFit: step('Change fit'),
  swap: step('Swap photos'),
  applyTemplate: step('Apply layout'),
  addSpread: step('Add spread'),
  removeSpread: step('Delete spread'),
  setPageCount: step('Page count'),
  duplicateSpread: step('Duplicate spread'),
  moveSpread: step('Move spread'),
  addFrame: step('Add frame'),
  addTextFrame: step('Add text'),
  editText: step('Edit text'),
  setTextStyle: step('Text style'),
  setTextAlign: step('Align text'),
  setTextLive: {
    undoable: true,
    label: (op) => (op.live ? 'Make caption live' : 'Make caption static'),
  },
  setTextAnchor: step('Anchor caption'),
  removeFrames: {
    undoable: true,
    label: (op) =>
      framesLabel(op.cut === true ? 'Cut' : 'Delete', op.frameIds.length),
  },
  pasteFrames: {
    undoable: true,
    label: (op) => framesLabel('Paste', op.payload.frames.length),
  },
  duplicateFrames: {
    undoable: true,
    label: (op) => framesLabel('Duplicate', op.frameIds.length),
  },
  setFrameRect: step('Edit frame'),
  moveFrame: step('Move frame'),
  moveFrames: {
    undoable: true,
    label: (op) => framesLabel('Move', op.frameIds.length),
  },
  resizeFrame: step('Resize frame'),
  resizeFrameKeepPhoto: step('Resize frame'),
  rotateFrame: {
    undoable: true,
    label: 'Rotate frame',
    coalesce: (op) =>
      op.live === true ? `rotate:${op.spreadId}:${op.frameId}` : undefined,
  },
  reorderFrame: step('Reorder frame'),
  reorderFrames: step('Reorder frames'),
  setFrameLocked: step('Lock frame'),
  setFramesLocked: {
    undoable: true,
    label: (op) =>
      `${op.locked ? 'Lock' : 'Unlock'} ${String(op.frameIds.length)} frames`,
  },
  alignFrames: step('Align frames'),
  distributeFrames: step('Distribute frames'),
  setTitle: {
    undoable: true,
    label: 'Rename book',
    coalesce: () => 'setTitle',
  },
  setCoverText: {
    undoable: true,
    label: 'Edit cover text',
    coalesce: (op) => `cover:${op.panel}`,
  },
  setCoverPhoto: step('Cover photo'),
  setCoverStyle: {
    undoable: true,
    label: 'Cover style',
    coalesce: (op) => `coverStyle:${Object.keys(op.patch).join(',')}`,
  },
  setTrim: { undoable: true, label: 'Page size', coalesce: () => 'setTrim' },
  setPrintProfile: step('Printer'),
  refreshPrintProfile: NOT_A_STEP,
  setEndpapersEnabled: step('Endpapers'),
  setEndpapersSame: step('Endpapers'),
  setEndpaperPhoto: step('Endpaper photo'),
  setPageColor: step('Page colour'),
  setFrameCaption: {
    undoable: true,
    label: 'Edit caption',
    coalesce: (op) => `caption:${op.spreadId}:${op.frameId}`,
  },
  setFrameAdjust: {
    undoable: true,
    label: 'Adjust photo',
    coalesce: (op) =>
      op.patch === null
        ? undefined
        : `adjust:${op.spreadId}:${op.frameId}:${Object.keys(op.patch).join(',')}`,
  },
  applyFrameStyle: step('Frame style'),
  editFrameStyle: {
    undoable: true,
    label: 'Edit frame style',
    coalesce: (op) =>
      `frameStyle:${op.styleId}:${Object.keys(op.patch).join(',')}`,
  },
  newFrameStyle: step('New frame style'),
  setBookGrid: step('Change grid'),
  setSpreadGrid: step('Change grid'),
  resetSpreadGrid: step('Reset grid'),
  resetSpreadGridFields: step('Reset grid value'),
  addGuide: step('Add guide'),
  moveGuide: step('Move guide'),
  removeGuide: step('Delete guide'),
  applyCustomLayout: step('Apply layout'),
  setSpreadBackground: step('Spread background'),
  setSpreadParent: step('Apply master'),
  addParent: step('New master'),
  renameParent: step('Rename master'),
  removeParent: step('Delete master'),
  setDefaultParent: step('Default master'),
  overrideParentFrame: step('Override parent item'),
  overrideParentGuide: step('Override parent guide'),
  hideParentItem: step('Hide parent item'),
  resetParentItem: step('Reset to parent'),
  resetSpreadToParent: step('Reset spread to parent'),
  setParentPageNumbers: step('Page numbers'),
  setPageNumbering: step('Page numbering'),
}

function factsOf(op: BookOp): OpHistoryFacts | undefined {
  return OP_HISTORY[op.type]
}

/** Ops that edit the undoable slice (see `OP_HISTORY`). */
export function isUndoableOp(op: BookOp): boolean {
  return factsOf(op)?.undoable !== false
}

/** Short name of the step an op creates, for the undo / redo tooltip. */
export function opLabel(op: BookOp): string {
  const facts = factsOf(op)
  if (facts?.undoable !== true) {
    return 'Edit'
  }
  return typeof facts.label === 'string' ? facts.label : facts.label(op)
}

/** Consecutive ops with the same key (e.g. title typing) share one step. */
export function coalesceKey(op: BookOp): string | undefined {
  const facts = factsOf(op)
  return facts?.undoable === true ? facts.coalesce?.(op) : undefined
}

/** Push the pre-op snapshot; drops redo steps and evicts the oldest over the limit. */
export function recordStep(
  history: History,
  before: HistorySnapshot,
  key: string | undefined,
  limit: number = HISTORY_LIMIT,
  label = 'Edit',
): History {
  if (
    key !== undefined &&
    key === history.key &&
    history.past.length > 0 &&
    history.future.length === 0
  ) {
    return history
  }
  const past = [...history.past, before]
  const pastLabels = [...history.pastLabels, label]
  if (past.length > limit) {
    past.splice(0, past.length - limit)
    pastLabels.splice(0, pastLabels.length - limit)
  }
  return { past, future: [], key, pastLabels, futureLabels: [] }
}

function label(labels: readonly string[]): string {
  return labels[labels.length - 1] ?? 'Edit'
}

/** Name of the step Undo would revert, or null when nothing to undo. */
export function undoLabel(history: History): string | null {
  return history.past.length > 0 ? label(history.pastLabels) : null
}

/** Name of the step Redo would reapply, or null when nothing to redo. */
export function redoLabel(history: History): string | null {
  return history.future.length > 0 ? label(history.futureLabels) : null
}

export function canUndo(history: History): boolean {
  return history.past.length > 0
}

export function canRedo(history: History): boolean {
  return history.future.length > 0
}

export interface HistoryMove {
  history: History
  snapshot: HistorySnapshot
}

/** Pointer move back; `current` becomes the first redo step. */
export function undoStep(
  history: History,
  current: HistorySnapshot,
): HistoryMove | null {
  const snapshot = history.past[history.past.length - 1]
  if (snapshot === undefined) {
    return null
  }
  return {
    snapshot,
    history: {
      past: history.past.slice(0, -1),
      future: [...history.future, current],
      key: undefined,
      pastLabels: history.pastLabels.slice(0, -1),
      futureLabels: [...history.futureLabels, label(history.pastLabels)],
    },
  }
}

/**
 * Take back the newest step when it still carries `key` (nothing was recorded
 * after it): its snapshot comes back with no redo entry.
 */
export function dropStep(history: History, key: string): HistoryMove | null {
  const snapshot = history.past[history.past.length - 1]
  if (snapshot === undefined || history.key !== key) {
    return null
  }
  return {
    snapshot,
    history: {
      ...history,
      past: history.past.slice(0, -1),
      key: undefined,
      pastLabels: history.pastLabels.slice(0, -1),
    },
  }
}

export function redoStep(
  history: History,
  current: HistorySnapshot,
): HistoryMove | null {
  const snapshot = history.future[history.future.length - 1]
  if (snapshot === undefined) {
    return null
  }
  return {
    snapshot,
    history: {
      past: [...history.past, current],
      future: history.future.slice(0, -1),
      key: undefined,
      pastLabels: [...history.pastLabels, label(history.futureLabels)],
      futureLabels: history.futureLabels.slice(0, -1),
    },
  }
}
