import type { Book, Frame, Spread } from '../schema'
import { resolveTextContent } from '../text/resolveText'
import type { GridField, GridPatch } from '../grid/layoutGrid'
import { applyCustomLayout, applyTemplate } from '../templates/apply'
import type { LayoutSlotPct, SavedTemplate } from '../templates/custom'
import type { TemplateId } from '../templates/types'
import {
  addParent,
  hideParentItem,
  overrideParentFrame,
  overrideParentGuide,
  parentPhotosToSpreads,
  removeParent,
  renameParent,
  resetParentItem,
  resetSpreadToParent,
  setDefaultParent,
} from '../parentSpreads'
import { setSpreadBackground, setSpreadParent } from './spreadLook'
import {
  addToGallery,
  forgetRemovedPhotos,
  removeFromGallery,
  removeManyFromGallery,
} from './gallery'
import { resetCrop, setCrop, setFit } from './crop'
import {
  addFrame,
  addTextFrame,
  editText,
  removeFrames,
  setFrameRect,
  setTextAlign,
  setTextAnchor,
  setTextLive,
  setTextStyle,
} from './frames'
import { duplicateFrames, pasteFrames, type FramesPayload } from './clipboard'
import {
  alignFrames,
  distributeFrames,
  moveFrame,
  moveFrames,
  resizeFrame,
  resizeFrameKeepPhoto,
  rotateFrame,
  type AlignEdge,
  type DistributeAxis,
} from './transform'
import {
  reorderFrame,
  reorderFrames,
  setFrameLocked,
  setFramesLocked,
  type ZMove,
} from './arrange'
import { fillBook, fillSpread, insertSpreadWithAssets } from './fill'
import { placeAsset, replaceAsset, swapFrames, unplaceAsset } from './place'
import {
  resetSpreadGrid,
  resetSpreadGridFields,
  setBookGrid,
  setSpreadGrid,
} from './grid'
import {
  removeCoverPhoto,
  setCoverCrop,
  setCoverPhoto,
  setCoverStyle,
  setCoverText,
  setEndpaperCrop,
  setEndpaperPhoto,
  setEndpapersEnabled,
  setEndpapersSame,
  setPageColor,
  type CoverPanelName,
} from '../cover'
import type {
  CoverStyle,
  FrameAdjust,
  FrameStyle,
  PageNumbering,
  TextStyleId,
} from '../schema'
import {
  setBookPageNumbers,
  setPageNumbering,
  setParentPageNumbers,
  syncPageNumbers,
  type BookPageNumbersPatch,
  type PageNumberPosition,
} from '../pageNumbers'
import type { PrintProfile } from '../print/profileSchema'
import { refreshPrintProfile, setPrintProfile, setTrim } from './bookSettings'
import {
  applyFrameStyle,
  editFrameStyle,
  newFrameStyleFromFrame,
  setFrameAdjust,
  setFrameCaption,
} from './frameLook'
import { addGuide, moveGuide, removeGuide } from './guides'
import {
  addSpread,
  duplicateSpread,
  moveSpread,
  removeSpread,
  setPageCount,
} from './spreads'

export type BookOp =
  | { type: 'addToGallery'; assetIds: readonly string[] }
  | { type: 'removeFromGallery'; assetId: string }
  | {
      type: 'removeManyFromGallery'
      assetIds: readonly string[]
      /** `false`: the app's own clean-up, the files are not kept out (see `removedPhotos`). */
      keepOut?: boolean
    }
  /** Change photo folder…: the folder's removed files may come back. */
  | { type: 'forgetRemovedPhotos'; sourceRootId: string }
  | {
      type: 'place'
      spreadId: string
      frameId: string
      assetId: string
    }
  | {
      type: 'replace'
      spreadId: string
      frameId: string
      assetId: string
    }
  | { type: 'unplace'; spreadId: string; frameId: string }
  | {
      type: 'fillSpread'
      spreadId: string
      frameId: string
      assetIds: readonly string[]
    }
  | {
      type: 'insertSpreadWithAssets'
      index: number
      assetIds: readonly string[]
      /** The user's saved layouts best fit may pick, in save order. */
      templates: readonly SavedTemplate[]
    }
  | {
      /** Unplaced photos in caller order into empty frames and new spreads. */
      type: 'fillBook'
      assetIds: readonly string[]
      templates: readonly SavedTemplate[]
      /** Page limit new spreads stop at (the print profile's max). */
      maxPages: number
    }
  | {
      type: 'setCrop'
      spreadId: string
      frameId: string
      crop: NonNullable<Frame['crop']>
    }
  | { type: 'resetCrop'; spreadId: string; frameId: string }
  | {
      type: 'setFit'
      spreadId: string
      frameId: string
      fit: NonNullable<Frame['fit']>
    }
  | {
      type: 'swap'
      spreadIdA: string
      frameIdA: string
      spreadIdB: string
      frameIdB: string
    }
  | {
      type: 'applyTemplate'
      spreadId: string
      templateId: TemplateId
    }
  | { type: 'addSpread'; index?: number; id?: string; templateId?: string }
  | { type: 'removeSpread'; spreadId: string }
  | { type: 'setPageCount'; pages: number }
  | { type: 'duplicateSpread'; spreadId: string; id?: string }
  | { type: 'moveSpread'; spreadId: string; toIndex: number }
  | {
      type: 'addFrame'
      spreadId: string
      rect: Frame['rect']
      id?: string
    }
  | {
      type: 'addTextFrame'
      spreadId: string
      rect: Frame['rect']
      id?: string
      /** The new frame's style; caption when absent (Design's Text tool passes body). */
      styleId?: TextStyleId
    }
  | {
      type: 'editText'
      spreadId: string
      frameId: string
      text: string
      /** Whole-line height the text needs; grows the box (capped at the paper). */
      fitHeightMm?: number
    }
  | {
      type: 'setTextStyle'
      spreadId: string
      frameId: string
      styleId: TextStyleId
    }
  | {
      type: 'setTextAlign'
      spreadId: string
      frameId: string
      align: NonNullable<Frame['align']>
    }
  | { type: 'setTextLive'; spreadId: string; frameId: string; live: boolean }
  | {
      type: 'setTextAnchor'
      spreadId: string
      frameId: string
      anchorFrameId: string
    }
  | {
      type: 'removeFrames'
      spreadId: string
      frameIds: readonly string[]
      /** Ctrl+X: only the undo label differs. */
      cut?: true
    }
  | {
      type: 'pasteFrames'
      spreadId: string
      payload: FramesPayload
      inPlace: boolean
      /** The new frames' ids (editor: `nextFrameIds`), so it can select them. */
      ids?: readonly string[]
    }
  | {
      type: 'duplicateFrames'
      spreadId: string
      frameIds: readonly string[]
      dx: number
      dy: number
      ids?: readonly string[]
    }
  | {
      type: 'setFrameRect'
      spreadId: string
      frameId: string
      rect: Frame['rect']
    }
  | {
      type: 'moveFrame'
      spreadId: string
      frameId: string
      dx: number
      dy: number
    }
  | {
      type: 'moveFrames'
      spreadId: string
      frameIds: readonly string[]
      dx: number
      dy: number
    }
  | {
      type: 'resizeFrame'
      spreadId: string
      frameId: string
      rect: Frame['rect']
    }
  | {
      type: 'resizeFrameKeepPhoto'
      spreadId: string
      frameId: string
      rect: Frame['rect']
      /** The shown photo's aspect; absent = the asset record's. */
      aspectRatio?: number
    }
  | {
      type: 'rotateFrame'
      spreadId: string
      frameId: string
      rotationDeg: number
      /** Slider drags: consecutive live rotations of one frame share an undo step. */
      live?: boolean
    }
  | {
      type: 'reorderFrame'
      spreadId: string
      frameId: string
      move: ZMove
    }
  | {
      type: 'reorderFrames'
      spreadId: string
      frameIds: readonly string[]
      move: ZMove
    }
  | {
      type: 'setFrameLocked'
      spreadId: string
      frameId: string
      locked: boolean
    }
  | {
      type: 'setFramesLocked'
      spreadId: string
      frameIds: readonly string[]
      locked: boolean
    }
  | {
      type: 'alignFrames'
      spreadId: string
      frameIds: readonly string[]
      edge: AlignEdge
    }
  | {
      type: 'distributeFrames'
      spreadId: string
      frameIds: readonly string[]
      axis: DistributeAxis
    }
  | { type: 'setTitle'; title: string }
  | { type: 'setCoverText'; panel: CoverPanelName; text: string }
  | { type: 'setCoverPhoto'; assetId: string }
  /**
   * Crop the front cover photo. `gesture`: an id minted on press and kept to
   * release, so one drag is one undo step. `turn`: a quarter turn (the crop's
   * `quarterTurns`, as a frame's), the `Rotate photo` step.
   */
  | {
      type: 'setCoverCrop'
      crop: NonNullable<Frame['crop']>
      gesture?: string
      turn?: boolean
    }
  | { type: 'removeCoverPhoto' }
  | { type: 'setCoverStyle'; patch: Partial<CoverStyle> }
  | { type: 'setTrim'; widthMm: number; heightMm: number }
  | {
      type: 'setPrintProfile'
      id: string
      /** The library's custom profiles (a custom `id` resolves here). */
      customs?: readonly PrintProfile[]
    }
  /** A saved custom profile reaches the book using it (not an undo step). */
  | { type: 'refreshPrintProfile'; profile: PrintProfile }
  | { type: 'setEndpapersEnabled'; enabled: boolean }
  | { type: 'setEndpapersSame'; same: boolean }
  | {
      type: 'setEndpaperPhoto'
      side: 'front' | 'back'
      assetId: string | undefined
    }
  /** Crop one endpaper's photo; `gesture` / `turn` as `setCoverCrop`. */
  | {
      type: 'setEndpaperCrop'
      side: 'front' | 'back'
      crop: NonNullable<Frame['crop']>
      gesture?: string
      turn?: boolean
    }
  | { type: 'setPageColor'; color: string | undefined }
  | {
      type: 'setFrameCaption'
      spreadId: string
      frameId: string
      caption: string
    }
  | {
      type: 'setFrameAdjust'
      spreadId: string
      frameId: string
      /** `null` resets all three. */
      patch: Partial<FrameAdjust> | null
    }
  | {
      type: 'applyFrameStyle'
      spreadId: string
      frameId: string
      styleId: string | undefined
    }
  | { type: 'editFrameStyle'; styleId: string; patch: Partial<FrameStyle> }
  | {
      type: 'newFrameStyle'
      spreadId: string
      frameId: string
      /** A person's name; trimmed, at most 60 letters, blank = none. */
      name?: string
    }
  | { type: 'setBookGrid'; patch: GridPatch }
  | { type: 'setSpreadGrid'; spreadId: string; patch: GridPatch }
  | { type: 'resetSpreadGrid'; spreadId: string }
  | {
      type: 'resetSpreadGridFields'
      spreadId: string
      fields: readonly GridField[]
    }
  | {
      type: 'addGuide'
      spreadId: string
      orientation: 'horizontal' | 'vertical'
      offsetMm: number
      id?: string
    }
  | { type: 'moveGuide'; spreadId: string; guideId: string; offsetMm: number }
  | { type: 'removeGuide'; spreadId: string; guideId: string }
  | {
      type: 'applyCustomLayout'
      spreadId: string
      templateId: string
      slots: readonly LayoutSlotPct[]
      pages: 1 | 2
    }
  | { type: 'setSpreadBackground'; spreadId: string; color: string | undefined }
  | { type: 'setSpreadParent'; spreadId: string; parentId: string | null }
  | { type: 'addParent'; id?: string; name?: string; letter?: true }
  | { type: 'renameParent'; parentId: string; name: string }
  | { type: 'removeParent'; parentId: string; to?: 'default' }
  | { type: 'setDefaultParent'; parentId: string | null }
  | {
      type: 'overrideParentFrame'
      spreadId: string
      parentFrameId: string
      id?: string
    }
  | {
      type: 'overrideParentGuide'
      spreadId: string
      parentGuideId: string
      id?: string
    }
  | { type: 'hideParentItem'; spreadId: string; parentItemId: string }
  | { type: 'resetParentItem'; spreadId: string; parentItemId: string }
  | { type: 'resetSpreadToParent'; spreadId: string }
  /** Parents' photo frames become the spreads' own; nothing moves on a page. */
  | { type: 'moveParentPhotosToSpreads' }
  | {
      type: 'setParentPageNumbers'
      parentId: string
      position: PageNumberPosition | null
    }
  | { type: 'setPageNumbering'; patch: Partial<PageNumbering> }
  | ({ type: 'setBookPageNumbers' } & BookPageNumbersPatch)

/** A text frame's anchor must name an image frame of its own spread. */
function anchorHolds(spread: Spread, frame: Frame): boolean {
  const anchorId = frame.anchorFrameId
  if (anchorId === undefined) {
    return true
  }
  const anchor = spread.frames.find((candidate) => candidate.id === anchorId)
  return anchor !== undefined && anchor.kind !== 'text'
}

/**
 * `frame` as static text, resolved against its spread in `before` (where the
 * anchor still exists), with the anchor removed.
 */
function frozen(before: Book, spread: Spread, frame: Frame): Frame {
  const was = before.spreads.find((candidate) => candidate.id === spread.id)
  const { text } = resolveTextContent(before, was ?? spread, frame)
  const next: Frame = { ...frame, content: { type: 'static', text } }
  delete next.anchorFrameId
  return next
}

/**
 * Live captions whose anchor the op removed become static with the text
 * they painted before it, so `bad-text-anchor` never fires. Only spreads
 * the op replaced are visited.
 */
function normaliseAnchors(before: Book, after: Book): Book {
  if (after.spreads === before.spreads) {
    return after
  }
  let spreads: Spread[] | undefined
  after.spreads.forEach((spread, index) => {
    if (
      before.spreads[index] === spread ||
      spread.frames.every((f) => anchorHolds(spread, f))
    ) {
      return
    }
    spreads ??= [...after.spreads]
    spreads[index] = {
      ...spread,
      frames: spread.frames.map((frame) =>
        anchorHolds(spread, frame) ? frame : frozen(before, spread, frame),
      ),
    }
  })
  return spreads === undefined ? after : { ...after, spreads }
}

export function applyBookOp(book: Book, op: BookOp): Book {
  return normaliseAnchors(book, applyRaw(book, op))
}

type OpOf<T extends BookOp['type']> = Extract<BookOp, { type: T }>

/** The op a family guard (`opFamily`) lets through. */
type FamilyOp<Guard> = Guard extends (
  op: BookOp,
) => op is OpOf<infer T extends BookOp['type']>
  ? OpOf<T>
  : never

/** A type guard for one family of ops, from the family's op types. */
function opFamily<T extends BookOp['type']>(...types: T[]) {
  const family: ReadonlySet<BookOp['type']> = new Set(types)
  return (op: BookOp): op is OpOf<T> => family.has(op.type)
}

/**
 * Dispatches an op to its family. Each family's switch is exhaustive over
 * its types, and the last one takes every op no family above it claims.
 */
function applyRaw(book: Book, op: BookOp): Book {
  if (isGalleryOp(op)) {
    return applyGalleryOp(book, op)
  }
  if (isPlacementOp(op)) {
    return applyPlacementOp(book, op)
  }
  if (isSpreadOp(op)) {
    return applySpreadOp(book, op)
  }
  if (isCoverOp(op)) {
    return applyCoverOp(book, op)
  }
  if (isBookSettingsOp(op)) {
    return applyBookSettingsOp(book, op)
  }
  if (isFrameLookOp(op)) {
    return applyFrameLookOp(book, op)
  }
  if (isGridOp(op)) {
    return applyGridOp(book, op)
  }
  if (isParentOp(op)) {
    return applyParentOp(book, op)
  }
  if (isFrameContentOp(op)) {
    return applyFrameContentOp(book, op)
  }
  if (isFrameGeometryOp(op)) {
    return applyFrameGeometryOp(book, op)
  }
  return applyFrameArrangeOp(book, op)
}

const isGalleryOp = opFamily(
  'addToGallery',
  'removeFromGallery',
  'removeManyFromGallery',
  'forgetRemovedPhotos',
)

/** The tray's ops: gallery ids, asset records and the removed-files list. */
function applyGalleryOp(book: Book, op: FamilyOp<typeof isGalleryOp>): Book {
  switch (op.type) {
    case 'addToGallery':
      return addToGallery(book, op.assetIds)
    case 'removeFromGallery':
      return removeFromGallery(book, op.assetId)
    case 'removeManyFromGallery':
      return removeManyFromGallery(book, op.assetIds, op)
    case 'forgetRemovedPhotos':
      return forgetRemovedPhotos(book, op.sourceRootId)
  }
}

const isPlacementOp = opFamily(
  'place',
  'replace',
  'unplace',
  'fillSpread',
  'insertSpreadWithAssets',
  'fillBook',
  'setCrop',
  'setFit',
  'resetCrop',
  'swap',
  'applyTemplate',
)

/** Photos into frames, their crop and fit, and whole-spread fills. */
function applyPlacementOp(
  book: Book,
  op: FamilyOp<typeof isPlacementOp>,
): Book {
  switch (op.type) {
    case 'place':
      return placeAsset(book, op.spreadId, op.frameId, op.assetId)
    case 'replace':
      return replaceAsset(book, op.spreadId, op.frameId, op.assetId)
    case 'unplace':
      return unplaceAsset(book, op.spreadId, op.frameId)
    case 'fillSpread':
      return fillSpread(book, op.spreadId, op.frameId, op.assetIds)
    case 'insertSpreadWithAssets':
      return insertSpreadWithAssets(book, op.index, op.assetIds, op.templates)
    case 'fillBook':
      return fillBook(book, op.assetIds, op.templates, op.maxPages)
    case 'setCrop':
      return setCrop(book, op.spreadId, op.frameId, op.crop)
    case 'setFit':
      return setFit(book, op.spreadId, op.frameId, op.fit)
    case 'resetCrop':
      return resetCrop(book, op.spreadId, op.frameId)
    case 'swap':
      return swapFrames(
        book,
        op.spreadIdA,
        op.frameIdA,
        op.spreadIdB,
        op.frameIdB,
      )
    case 'applyTemplate':
      return applyTemplate(book, op.spreadId, op.templateId)
  }
}

const isSpreadOp = opFamily(
  'addSpread',
  'removeSpread',
  'setPageCount',
  'duplicateSpread',
  'moveSpread',
)

/** Spreads added, removed, duplicated or moved; the page count. */
function applySpreadOp(book: Book, op: FamilyOp<typeof isSpreadOp>): Book {
  switch (op.type) {
    case 'addSpread': {
      const options: { index?: number; id?: string; templateId?: string } = {}
      if (op.index !== undefined) {
        options.index = op.index
      }
      if (op.id !== undefined) {
        options.id = op.id
      }
      if (op.templateId !== undefined) {
        options.templateId = op.templateId
      }
      return addSpread(book, options)
    }
    case 'removeSpread':
      return removeSpread(book, op.spreadId)
    case 'setPageCount':
      return setPageCount(book, op.pages)
    case 'duplicateSpread':
      return duplicateSpread(
        book,
        op.spreadId,
        op.id === undefined ? {} : { id: op.id },
      )
    case 'moveSpread':
      return moveSpread(book, op.spreadId, op.toIndex)
  }
}

const isCoverOp = opFamily(
  'setCoverText',
  'setCoverPhoto',
  'setCoverCrop',
  'removeCoverPhoto',
  'setCoverStyle',
)

function applyCoverOp(book: Book, op: FamilyOp<typeof isCoverOp>): Book {
  switch (op.type) {
    case 'setCoverText':
      return setCoverText(book, op.panel, op.text)
    case 'setCoverPhoto':
      return setCoverPhoto(book, op.assetId)
    case 'setCoverCrop':
      return setCoverCrop(book, op.crop)
    case 'removeCoverPhoto':
      return removeCoverPhoto(book)
    case 'setCoverStyle':
      return setCoverStyle(book, op.patch)
  }
}

const isBookSettingsOp = opFamily(
  'setTrim',
  'setPrintProfile',
  'refreshPrintProfile',
  'setEndpapersEnabled',
  'setEndpapersSame',
  'setEndpaperPhoto',
  'setEndpaperCrop',
  'setPageColor',
  'setPageNumbering',
  'setBookPageNumbers',
  'setTitle',
)

/** Book-wide settings: trim, print profile, endpapers, page look, title. */
function applyBookSettingsOp(
  book: Book,
  op: FamilyOp<typeof isBookSettingsOp>,
): Book {
  switch (op.type) {
    case 'setTrim':
      return syncPageNumbers(
        setTrim(book, { widthMm: op.widthMm, heightMm: op.heightMm }),
      )
    case 'setPrintProfile':
      return setPrintProfile(book, op.id, op.customs)
    case 'refreshPrintProfile':
      return refreshPrintProfile(book, op.profile)
    case 'setEndpapersEnabled':
      return setEndpapersEnabled(book, op.enabled)
    case 'setEndpapersSame':
      return setEndpapersSame(book, op.same)
    case 'setEndpaperPhoto':
      return setEndpaperPhoto(book, op.side, op.assetId)
    case 'setEndpaperCrop':
      return setEndpaperCrop(book, op.side, op.crop)
    case 'setPageColor':
      return setPageColor(book, op.color)
    case 'setPageNumbering':
      return setPageNumbering(book, op.patch)
    case 'setBookPageNumbers':
      return setBookPageNumbers(book, op)
    case 'setTitle': {
      if (book.title === op.title) {
        return book
      }
      return { ...book, title: op.title }
    }
  }
}

const isFrameLookOp = opFamily(
  'setFrameCaption',
  'setFrameAdjust',
  'applyFrameStyle',
  'editFrameStyle',
  'newFrameStyle',
)

/** A frame's caption, adjustments and frame styles. */
function applyFrameLookOp(
  book: Book,
  op: FamilyOp<typeof isFrameLookOp>,
): Book {
  switch (op.type) {
    case 'setFrameCaption':
      return setFrameCaption(book, op.spreadId, op.frameId, op.caption)
    case 'setFrameAdjust':
      return setFrameAdjust(book, op.spreadId, op.frameId, op.patch)
    case 'applyFrameStyle':
      return applyFrameStyle(book, op.spreadId, op.frameId, op.styleId)
    case 'editFrameStyle':
      return editFrameStyle(book, op.styleId, op.patch)
    case 'newFrameStyle':
      return newFrameStyleFromFrame(book, op.spreadId, op.frameId, op.name)
  }
}

const isGridOp = opFamily(
  'setBookGrid',
  'setSpreadGrid',
  'resetSpreadGrid',
  'resetSpreadGridFields',
  'addGuide',
  'moveGuide',
  'removeGuide',
  'applyCustomLayout',
  'setSpreadBackground',
)

/** Layout grids, guides, custom layouts and the spread background. */
function applyGridOp(book: Book, op: FamilyOp<typeof isGridOp>): Book {
  switch (op.type) {
    // Grid edits reaching a parent move its folios with the margins.
    case 'setBookGrid':
      return syncPageNumbers(setBookGrid(book, op.patch))
    case 'setSpreadGrid':
      return syncPageNumbers(setSpreadGrid(book, op.spreadId, op.patch))
    case 'resetSpreadGrid':
      return syncPageNumbers(resetSpreadGrid(book, op.spreadId))
    case 'resetSpreadGridFields':
      return syncPageNumbers(
        resetSpreadGridFields(book, op.spreadId, op.fields),
      )
    case 'addGuide':
      return addGuide(book, op.spreadId, {
        orientation: op.orientation,
        offsetMm: op.offsetMm,
        id: op.id,
      })
    case 'moveGuide':
      return moveGuide(book, op.spreadId, op.guideId, op.offsetMm)
    case 'removeGuide':
      return removeGuide(book, op.spreadId, op.guideId)
    case 'applyCustomLayout':
      return applyCustomLayout(
        book,
        op.spreadId,
        op.templateId,
        op.slots,
        op.pages,
      )
    case 'setSpreadBackground':
      return setSpreadBackground(book, op.spreadId, op.color)
  }
}

const isParentOp = opFamily(
  'setSpreadParent',
  'addParent',
  'renameParent',
  'removeParent',
  'setDefaultParent',
  'overrideParentFrame',
  'overrideParentGuide',
  'hideParentItem',
  'resetParentItem',
  'resetSpreadToParent',
  'moveParentPhotosToSpreads',
  'setParentPageNumbers',
)

/** Parents, their items on spreads, and spreads tied to them. */
function applyParentOp(book: Book, op: FamilyOp<typeof isParentOp>): Book {
  switch (op.type) {
    case 'setSpreadParent':
      return setSpreadParent(book, op.spreadId, op.parentId)
    case 'addParent':
      return addParent(book, op.id, op)
    case 'renameParent':
      return renameParent(book, op.parentId, op.name)
    case 'removeParent':
      return removeParent(book, op.parentId, op.to)
    case 'setDefaultParent':
      return setDefaultParent(book, op.parentId)
    case 'overrideParentFrame':
      return overrideParentFrame(book, op.spreadId, op.parentFrameId, op.id)
    case 'overrideParentGuide':
      return overrideParentGuide(book, op.spreadId, op.parentGuideId, op.id)
    case 'hideParentItem':
      return hideParentItem(book, op.spreadId, op.parentItemId)
    case 'resetParentItem':
      return resetParentItem(book, op.spreadId, op.parentItemId)
    case 'resetSpreadToParent':
      return resetSpreadToParent(book, op.spreadId)
    case 'moveParentPhotosToSpreads':
      return parentPhotosToSpreads(book)
    case 'setParentPageNumbers':
      return setParentPageNumbers(book, op.parentId, op.position)
  }
}

const isFrameContentOp = opFamily(
  'addFrame',
  'addTextFrame',
  'editText',
  'setTextLive',
  'setTextAnchor',
  'setTextStyle',
  'setTextAlign',
)

/** New frames and the text of text frames. */
function applyFrameContentOp(
  book: Book,
  op: FamilyOp<typeof isFrameContentOp>,
): Book {
  switch (op.type) {
    case 'addFrame':
      return addFrame(book, op.spreadId, op.rect, op.id)
    case 'addTextFrame':
      return addTextFrame(book, op.spreadId, op.rect, op.id, op.styleId)
    case 'editText':
      return editText(book, op.spreadId, op.frameId, op.text, op.fitHeightMm)
    case 'setTextLive':
      return setTextLive(book, op.spreadId, op.frameId, op.live)
    case 'setTextAnchor':
      return setTextAnchor(book, op.spreadId, op.frameId, op.anchorFrameId)
    case 'setTextStyle':
      return setTextStyle(book, op.spreadId, op.frameId, op.styleId)
    case 'setTextAlign':
      return setTextAlign(book, op.spreadId, op.frameId, op.align)
  }
}

const isFrameGeometryOp = opFamily(
  'removeFrames',
  'pasteFrames',
  'duplicateFrames',
  'setFrameRect',
  'moveFrame',
  'moveFrames',
  'resizeFrame',
  'resizeFrameKeepPhoto',
  'rotateFrame',
)

/** Frames removed, pasted, duplicated, moved, resized or rotated. */
function applyFrameGeometryOp(
  book: Book,
  op: FamilyOp<typeof isFrameGeometryOp>,
): Book {
  switch (op.type) {
    case 'removeFrames':
      return removeFrames(book, op.spreadId, op.frameIds)
    case 'pasteFrames':
      return pasteFrames(
        book,
        op.spreadId,
        op.payload,
        { inPlace: op.inPlace },
        op.ids,
      )
    case 'duplicateFrames':
      return duplicateFrames(
        book,
        op.spreadId,
        op.frameIds,
        op.dx,
        op.dy,
        op.ids,
      )
    case 'setFrameRect':
      return setFrameRect(book, op.spreadId, op.frameId, op.rect)
    case 'moveFrame':
      return moveFrame(book, op.spreadId, op.frameId, op.dx, op.dy)
    case 'moveFrames':
      return moveFrames(book, op.spreadId, op.frameIds, op.dx, op.dy)
    case 'resizeFrame':
      return resizeFrame(book, op.spreadId, op.frameId, op.rect)
    case 'resizeFrameKeepPhoto':
      return resizeFrameKeepPhoto(
        book,
        op.spreadId,
        op.frameId,
        op.rect,
        op.aspectRatio,
      )
    case 'rotateFrame':
      return rotateFrame(book, op.spreadId, op.frameId, op.rotationDeg)
  }
}

/** The ops no family above claims: frame order, locks, align, distribute. */
type FrameArrangeOp = Exclude<
  BookOp,
  FamilyOp<
    | typeof isGalleryOp
    | typeof isPlacementOp
    | typeof isSpreadOp
    | typeof isCoverOp
    | typeof isBookSettingsOp
    | typeof isFrameLookOp
    | typeof isGridOp
    | typeof isParentOp
    | typeof isFrameContentOp
    | typeof isFrameGeometryOp
  >
>

function applyFrameArrangeOp(book: Book, op: FrameArrangeOp): Book {
  switch (op.type) {
    case 'reorderFrame':
      return reorderFrame(book, op.spreadId, op.frameId, op.move)
    case 'reorderFrames':
      return reorderFrames(book, op.spreadId, op.frameIds, op.move)
    case 'setFrameLocked':
      return setFrameLocked(book, op.spreadId, op.frameId, op.locked)
    case 'setFramesLocked':
      return setFramesLocked(book, op.spreadId, op.frameIds, op.locked)
    case 'alignFrames':
      return alignFrames(book, op.spreadId, op.frameIds, op.edge)
    case 'distributeFrames':
      return distributeFrames(book, op.spreadId, op.frameIds, op.axis)
  }
}
