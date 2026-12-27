import { describe, expect, it } from 'vitest'
import type { BookOp } from '../core'
import {
  clearsHistory,
  coalesceKey,
  isUndoableOp,
  opLabel,
} from './bookHistory'

type OpType = BookOp['type']

/** An op of `type` carrying the fields its label / coalesce key read. */
const op = (type: OpType, fields: Record<string, unknown> = {}): BookOp =>
  ({ type, ...fields }) as unknown as BookOp

/** Fields read by the label or coalesce functions; other ops need only `type`. */
const FIELDS: Partial<Record<OpType, Record<string, unknown>>> = {
  setTextLive: { live: true },
  removeFrames: { frameIds: ['a'] },
  pasteFrames: { payload: { frames: [{}] } },
  duplicateFrames: { frameIds: ['a'] },
  moveFrames: { frameIds: ['a'] },
  setFramesLocked: { frameIds: ['a', 'b'], locked: true },
  setCrop: { spreadId: 's', frameId: 'f' },
  resetCrop: { spreadId: 's', frameId: 'f' },
  rotateFrame: { spreadId: 's', frameId: 'f', live: true },
  setCoverText: { panel: 'front' },
  setCoverStyle: { patch: { font: 'x', size: 1 } },
  setFrameCaption: { spreadId: 's', frameId: 'f' },
  setFrameAdjust: { spreadId: 's', frameId: 'f', patch: { exposure: 1 } },
  editFrameStyle: { styleId: 'st', patch: { stroke: 1 } },
}

const sample = (type: OpType): BookOp => op(type, FIELDS[type])

/**
 * Undo label per op type; null = not a history step. A full record, so a new
 * op type does not compile until this test names it.
 */
const LABELS: Record<OpType, string | null> = {
  addToGallery: null,
  removeFromGallery: null,
  removeManyFromGallery: null,
  forgetRemovedPhotos: null,
  place: 'Place photo',
  replace: 'Replace photo',
  unplace: 'Remove photo',
  fillSpread: 'Fill spread',
  insertSpreadWithAssets: 'Insert spread',
  fillBook: 'Fill book',
  setCrop: 'Crop',
  resetCrop: 'Reset crop',
  setFit: 'Change fit',
  swap: 'Swap photos',
  applyTemplate: 'Apply layout',
  addSpread: 'Add spread',
  removeSpread: 'Delete spread',
  setPageCount: 'Page count',
  duplicateSpread: 'Duplicate spread',
  moveSpread: 'Move spread',
  addFrame: 'Add frame',
  addTextFrame: 'Add text',
  editText: 'Edit text',
  setTextStyle: 'Text style',
  setTextAlign: 'Align text',
  setTextLive: 'Make caption live',
  setTextAnchor: 'Anchor caption',
  removeFrames: 'Delete frame',
  pasteFrames: 'Paste frame',
  duplicateFrames: 'Duplicate frame',
  setFrameRect: 'Edit frame',
  moveFrame: 'Move frame',
  moveFrames: 'Move frame',
  resizeFrame: 'Resize frame',
  resizeFrameKeepPhoto: 'Resize frame',
  rotateFrame: 'Rotate frame',
  reorderFrame: 'Reorder frame',
  reorderFrames: 'Reorder frames',
  setFrameLocked: 'Lock frame',
  setFramesLocked: 'Lock 2 frames',
  alignFrames: 'Align frames',
  distributeFrames: 'Distribute frames',
  setTitle: 'Rename book',
  setCoverText: 'Edit cover text',
  setCoverPhoto: 'Cover photo',
  setCoverCrop: 'Crop photo',
  removeCoverPhoto: 'Remove photo',
  setCoverStyle: 'Cover style',
  setTrim: 'Page size',
  setPrintProfile: 'Printer',
  refreshPrintProfile: null,
  setEndpapersEnabled: 'Endpapers',
  setEndpapersSame: 'Endpapers',
  setEndpaperPhoto: 'Endpaper photo',
  setEndpaperCrop: 'Crop photo',
  setPageColor: 'Page colour',
  setFrameCaption: 'Edit caption',
  setFrameAdjust: 'Adjust photo',
  applyFrameStyle: 'Frame style',
  editFrameStyle: 'Edit frame style',
  newFrameStyle: 'New frame style',
  setBookGrid: 'Change grid',
  setSpreadGrid: 'Change grid',
  resetSpreadGrid: 'Reset grid',
  resetSpreadGridFields: 'Reset grid value',
  addGuide: 'Add guide',
  moveGuide: 'Move guide',
  removeGuide: 'Delete guide',
  applyCustomLayout: 'Apply layout',
  setSpreadBackground: 'Spread background',
  setSpreadParent: 'Apply master',
  addParent: 'New master',
  renameParent: 'Rename master',
  removeParent: 'Delete master',
  setDefaultParent: 'Default master',
  overrideParentFrame: 'Override parent item',
  overrideParentGuide: 'Override parent guide',
  hideParentItem: 'Hide parent item',
  resetParentItem: 'Reset to parent',
  resetSpreadToParent: 'Reset spread to parent',
  moveParentPhotosToSpreads: null,
  setParentPageNumbers: 'Page numbers',
  setPageNumbering: 'Page numbering',
  setBookPageNumbers: 'Page numbers',
}

const types = Object.keys(LABELS) as OpType[]

/** Coalesce key of each sample op; every other op type has none. */
const KEYS: Partial<Record<OpType, string>> = {
  setCrop: 'crop:s:f',
  resetCrop: 'crop:s:f',
  rotateFrame: 'rotate:s:f',
  setTitle: 'setTitle',
  setCoverText: 'cover:front',
  setCoverStyle: 'coverStyle:font,size',
  setTrim: 'setTrim',
  setFrameCaption: 'caption:s:f',
  setFrameAdjust: 'adjust:s:f:exposure',
  editFrameStyle: 'frameStyle:st:stroke',
}

describe('op history table', () => {
  it('covers all 84 op types', () => {
    expect(types).toHaveLength(84)
  })

  it('keeps the history only for the master photos move among non-steps', () => {
    const keeping = types.filter(
      (type) => !isUndoableOp(sample(type)) && !clearsHistory(sample(type)),
    )
    expect(keeping).toEqual(['moveParentPhotosToSpreads'])
    expect(types.filter((type) => clearsHistory(sample(type)))).toEqual(
      types.filter(
        (type) => LABELS[type] === null && type !== 'moveParentPhotosToSpreads',
      ),
    )
  })

  it('names every undoable op; none falls back to Edit', () => {
    const unnamed = types.filter(
      (type) => isUndoableOp(sample(type)) && opLabel(sample(type)) === 'Edit',
    )
    expect(unnamed).toEqual([])
  })

  it('pins each op type’s undoability and label', () => {
    for (const type of types) {
      const expected = LABELS[type]
      expect([type, isUndoableOp(sample(type))]).toEqual([
        type,
        expected !== null,
      ])
      expect([type, opLabel(sample(type))]).toEqual([type, expected ?? 'Edit'])
    }
  })

  it('pins each op type’s coalesce key', () => {
    for (const type of types) {
      expect([type, coalesceKey(sample(type))]).toEqual([type, KEYS[type]])
    }
  })

  it('keys a live rotation and a non-reset adjust only', () => {
    expect(
      coalesceKey(op('rotateFrame', { spreadId: 's', frameId: 'f' })),
    ).toBeUndefined()
    expect(
      coalesceKey(
        op('setFrameAdjust', { spreadId: 's', frameId: 'f', patch: null }),
      ),
    ).toBeUndefined()
  })

  it('names the unlock and static-caption variants', () => {
    expect(
      opLabel(op('setFramesLocked', { frameIds: ['a', 'b'], locked: false })),
    ).toBe('Unlock 2 frames')
    expect(opLabel(op('setTextLive', { live: false }))).toBe(
      'Make caption static',
    )
  })

  it('counts unknown op types as unnamed steps', () => {
    const nope = { type: 'nope' } as unknown as BookOp
    expect(isUndoableOp(nope)).toBe(true)
    expect(opLabel(nope)).toBe('Edit')
    expect(coalesceKey(nope)).toBeUndefined()
  })
})
