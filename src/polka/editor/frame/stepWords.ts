import type { BookOp } from '../../../core'

/**
 * The word the new tree's Undo / Redo tooltips give each op type's step
 * (Spec rd-prod-w2 §6, Designer decision): the kit's word where a kit
 * scenario names the step, else today's `opLabel`; null for an op that is not
 * a step. A new `BookOp` type does not compile until it has its line here.
 * @public read by its test, the one that fails on a step with no word.
 */
export const STEP_WORDS = {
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
  applyTemplate: 'Change the layout',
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
  removeFrames: 'Delete frames',
  pasteFrames: 'Paste frames',
  duplicateFrames: 'Duplicate frames',
  setFrameRect: 'Edit frame',
  moveFrame: 'Move frame',
  moveFrames: 'Move frames',
  resizeFrame: 'Resize frame',
  resizeFrameKeepPhoto: 'Resize frame',
  rotateFrame: 'Rotate frame',
  reorderFrame: 'Reorder frame',
  reorderFrames: 'Reorder frames',
  setFrameLocked: 'Lock frame',
  setFramesLocked: 'Lock frames',
  alignFrames: 'Align frames',
  distributeFrames: 'Distribute frames',
  setTitle: 'Rename the book',
  setCoverText: 'Edit cover text',
  setCoverPhoto: 'Cover photo',
  setCoverCrop: 'Crop photo',
  removeCoverPhoto: 'Remove photo',
  setCoverStyle: 'Cover style',
  setTrim: 'Page size',
  setPrintProfile: 'Print shop',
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
  applyCustomLayout: 'Change the layout',
  setSpreadBackground: 'Spread background',
  setSpreadParent: 'Apply master',
  addParent: 'New master',
  renameParent: 'Rename master',
  removeParent: 'Delete master',
  setDefaultParent: 'Default master',
  overrideParentFrame: 'Change on this spread',
  overrideParentGuide: 'Change on this spread',
  hideParentItem: 'Hide on this spread',
  resetParentItem: 'Reset to master',
  resetSpreadToParent: 'Reset to master',
  moveParentPhotosToSpreads: null,
  setParentPageNumbers: 'Page numbers',
  setPageNumbering: 'Page numbering',
  setBookPageNumbers: 'Page numbers',
} as const satisfies Readonly<Record<BookOp['type'], string | null>>

/** The history keeps today's labels: those the kit words differently. Every
 *  other label already reads as its type's word, or carries a count or a
 *  caller's own name. */
const KIT_WORD_OF_LABEL: ReadonlyMap<string, string> = new Map([
  ['Rename book', STEP_WORDS.setTitle],
  ['Apply layout', STEP_WORDS.applyTemplate],
  ['Printer', STEP_WORDS.setPrintProfile],
])

/** The tooltip's step name for today's history label; null stays null (nothing to undo or redo). */
export function stepWord(label: string | null): string | null {
  return label && (KIT_WORD_OF_LABEL.get(label) ?? label)
}
