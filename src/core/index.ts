export {
  CURRENT_SCHEMA_VERSION,
  bookSchema,
  type Asset,
  type Book,
  type Cover,
  type CoverPanel,
  type Endpaper,
  type Endpapers,
  type Frame,
  type FrameStyle,
  type Spread,
  type TextContent,
  type TextStyleId,
  TEXT_STYLE_IDS,
} from './schema'
export {
  isTextFrame,
  resolveTextContent,
  resolveTextItems,
  type ResolvedTextItem,
} from './text/resolveText'
export {
  defaultCover,
  defaultCoverPrint,
  defaultCoverStyle,
  defaultEndpapers,
  type CoverPanelName,
} from './cover'
export {
  BARE_PLATE_RATIO,
  coverFront,
  designOf,
  emWidth,
  fitSpine,
  setTitle,
  SPINE_TYPE_MIN,
  spineType,
  titleInk,
  type CoverBox,
  type CoverDesign,
  type CoverFront,
  type CoverFrontInput,
  type CoverTitle,
  type PhotoTone,
  type SpineSet,
} from './coverDesign'
export {
  contrast,
  INK,
  lightOn,
  luminance,
  mixHex,
  ON_INK,
  stampOn,
  tintOf,
  wordsOn,
  type Words,
} from './coverTone'
export {
  bookDpiThresholds,
  bookPrintProfile,
  bookPrintProfileRef,
  defaultPrintProfileRef,
  findPrintProfile,
  printIssues,
  resolvePrintProfile,
  validatePrintSettings,
  type PrintProfileIssue,
  type PrintRangeField,
} from './printProfile'
export {
  DEFAULT_PRINT_PROFILE_ID,
  genericPrintProfile,
} from './print/genericProfile'
export {
  builtInPrintProfiles,
  printShopProfiles,
  type PrintShopProfile,
} from './print/catalog'
export {
  editableProfileIssues,
  printIssueText,
  profileHint,
  profileSummary,
  type EditableProfileField,
  type EditableProfileIssue,
} from './print/profileText'
export {
  bookCoverGeometry,
  coverGeometry,
  spineWidthMm,
  type CoverGeometry,
  type CoverGeometryBook,
  type CoverGeometryRects,
} from './print/coverGeometry'
export {
  PRINT_COLOR_SPACES,
  PRINT_OUTPUTS,
  parsePrintProfile,
  printProfileSchema,
  type PrintOutput,
  type PrintProfile,
  type PrintProfileInput,
  type PrintProfileParseResult,
  type SpineWidthRule,
} from './print/profileSchema'
export {
  PREFLIGHT_FIX_IDS,
  PREFLIGHT_RULE_IDS,
  PREFLIGHT_SEVERITIES,
  photoPages,
  preflight,
  preflightRules,
  type PreflightAssetStatus,
  type PreflightCoverOptions,
  type PreflightFixId,
  type PreflightIssue,
  type PreflightLocation,
  type PreflightOptions,
  type PreflightRuleId,
  type PreflightRuleSpec,
  type PreflightScope,
  type PreflightSeverity,
} from './print/preflight'
export {
  pageList,
  preflightRows,
  type PreflightColorIssue,
  type PreflightRow,
  type PreflightRowId,
  type PreflightRowsInput,
} from './print/preflightText'
export {
  finishRows,
  orderedRows,
  pagesWords,
  type FinishCheckInput,
  type FinishCheckKind,
  type FinishCheckRow,
  type FinishCheckShown,
} from './print/finishCheck'
export {
  PDF_NAME_PRESETS,
  pdfCoverFileName,
  pdfFileName,
  titleSlug,
} from './print/pdfFileName'
export {
  SPINE_WIDTH_SOURCES,
  type CoverPrint,
  type PrintProfileOverrides,
  type PrintProfileRef,
  type SpineWidthSource,
} from './schema'
export {
  COVER_DESIGNS,
  COVER_FINISHES,
  COVER_MATERIALS,
  COVER_TITLE_FONTS,
  SPINE_DIRECTIONS,
  SPINE_WIDTH_MAX_MM,
  SPINE_WIDTH_MIN_MM,
  type CoverStyle,
  type FrameAdjust,
  PAGE_NUMBER_FORMATS,
  type PageNumberFormat,
  type PageNumberItem,
  type PageNumbering,
  type ParentOverrides,
  type ParentSpread,
} from './schema'
export {
  PARENT_SPREAD_INDEX,
  addParent,
  editableSpread,
  ensureDefaultParent,
  nextParentId,
  nextParentLetter,
  parentAsSpread,
  parentLetter,
  parentPhotosToSpreads,
  removeParent,
  renameParent,
  resolveParentFrames,
  resolveParentGrid,
  resolveParentGuides,
  spreadParent,
  viewGuides,
  type AddParentOptions,
  type ParentLayer,
  type ResolvedFrame,
  type ResolvedGuide,
} from './parentSpreads'
export {
  hideParentItem,
  keepOverridesAsOwn,
  overrideParentFrame,
  overrideParentGuide,
  onSpreadPage,
  resetParentItem,
  resetSpreadToParent,
} from './parentSpreads'
export { findBookFrame, findSpreadFrame, spreadFrames } from './update'
export {
  refreshPrintProfile,
  setPrintProfile,
  TRIM_MAX_MM,
  TRIM_MIN_MM,
} from './ops/bookSettings'
export {
  adjustFilter,
  frameStylePresets,
  noAdjust,
  frameStyleName,
  isAdjusted,
} from './ops/frameLook'
export { migrateToCurrent, type MigrateResult } from './migrate'
export {
  checkBookInvariants,
  type InvariantViolation,
  type InvariantsResult,
} from './invariants'
export { parseBook, serializeBook, type ParseResult } from './parse'
export {
  deadAssetIds,
  dropDeadAssetRefs,
  emptiedOnLoad,
  noteEmptiedOnLoad,
  type DeadRefsResult,
} from './deadRefs'
export { updateFrame, updateSpread } from './update'
export {
  GRID_COUNT_MAX,
  GRID_COUNT_MIN,
  GRID_FIELDS,
  effectiveGrid,
  hasGridOverride,
  resolveLayoutGrid,
  type PageGrid,
  type ResolvedLayoutGrid,
  type GridField,
  type GridPatch,
  type GridSource,
  type GridValues,
} from './grid/layoutGrid'

export {
  getPageCuts,
  getSinglePageSide,
  getSpreadPageCount,
  getSpreadSizeMm,
  getSpreadSlotPageCount,
} from './geometry/spreadSize'
export {
  DPI_MIN,
  DPI_WARN,
  frameDpi,
  lowDpi,
  type DpiThresholds,
} from './geometry/dpi'
export {
  clampCrop,
  MAX_CROP_ZOOM,
  shownCropRect,
  sourceCropRect,
} from './geometry/cropRect'
export { COVER_CROP, resetCrop, setCrop, setFit } from './ops/crop'
export {
  resolveSpread,
  type ResolveSpreadOptions,
} from './geometry/resolveSpread'
export type {
  AspectRatioLookup,
  NormalizedRect,
  PageCut,
  RectMm,
  ResolvedFrameStyle,
  ResolvedItem,
  ResolvedSpread,
  ResolvedText,
} from './geometry/types'
export type { ResolvedFolio } from './geometry/types'
export {
  FOLIO_HEIGHT_MM,
  FOLIO_WIDTH_MM,
  PAGE_NUMBER_START_MAX,
  PAGE_NUMBER_START_MIN,
  folioText,
  formatPageNumber,
  pageNumberItems,
  pageNumberPosition,
  pageNumberingOf,
  setPageNumbering,
  setParentPageNumbers,
  spreadFolios,
  syncPageNumbers,
  type PageNumberPosition,
} from './pageNumbers'

export {
  TEMPLATE_IDS,
  CONTACT_MAX_COLS,
  CONTACT_MAX_ROWS,
  contactSheetId,
  isTemplateId,
  parseContactSheetId,
  type FixedTemplateId,
  type TemplateId,
} from './templates/types'
export {
  photoAspectClass,
  slotAspect,
  templateSlotAspects,
  type AspectClass,
} from './templates/aspect'
export { bestTemplateId, layoutId, type Layout } from './templates/best'
export { layoutsThatSuit } from './templates/suits'
export { nextShuffle } from './templates/shuffle'
export { generateTemplateFrames, frameIdFor } from './templates/catalog'
export { applyCustomLayout, applyTemplate } from './templates/apply'
export {
  customLayoutRects,
  isCustomLayoutId,
  spreadLayoutSlots,
  type LayoutSlotPct,
} from './templates/custom'
export type { SavedTemplate } from './templates/custom'
export { isCustom } from './templates/customState'
export { setSpreadBackground, setSpreadParent } from './ops/spreadLook'

export {
  addToGallery,
  removedPhotoMatcher,
  removeFromGallery,
  removeManyFromGallery,
} from './ops/gallery'
export { placeAsset, replaceAsset, unplaceAsset, swapFrames } from './ops/place'
export {
  addSpread,
  removeSpread,
  duplicateSpread,
  moveSpread,
  resolveAddSpreadTemplateId,
  setPageCount,
} from './ops/spreads'
export {
  bookSpineWidthMm,
  clampPageCount,
  pageCountRange,
  type PageCountRange,
  PAGE_MAX,
  PAGE_MIN,
  PAGE_STEP,
  pageLabel,
  pagesOf,
  pagesText,
} from './pages'
export {
  MIN_FRAME_EDGE_MM,
  MIN_TEXT_FRAME_MM,
  addFrame,
  addTextFrame,
  editText,
  nextFrameId,
  removeFrames,
  setFrameRect,
  setTextAlign,
  setTextStyle,
} from './ops/frames'
export {
  FRAMES_PAYLOAD_TYPE,
  PASTE_STEP_MM,
  PASTE_STEPS,
  duplicateFrames,
  framesPayload,
  nextFrameIds,
  pasteFrames,
  pastedRects,
  stepRepeatOffset,
  unmatchedPhotoCount,
  type FramesPayload,
  type LastDuplicate,
  type PasteOptions,
  type PayloadAsset,
} from './ops/clipboard'
export {
  layerOf,
  reorderFrame,
  reorderFrames,
  setFrameLocked,
  setFramesLocked,
  type ZMove,
} from './ops/arrange'
export {
  alignFrames,
  distributeFrames,
  moveFrame,
  resizeFrame,
  resizeFrameKeepPhoto,
  rotateFrame,
  type AlignEdge,
  type DistributeAxis,
} from './ops/transform'
export {
  fillBook,
  fillSpread,
  insertSpreadWithAssets,
  planFillBook,
  type FillBookPlan,
} from './ops/fill'
export {
  GUIDE_OVERSHOOT_MM,
  addGuide,
  moveGuide,
  nextGuideId,
  removeGuide,
  type Guide,
} from './ops/guides'
export { applyBookOp, type BookOp } from './ops/applyBookOp'

export {
  bookHasAnyPlacement,
  placementCountByAsset,
  placementsOfAsset,
  unplacedAssetIds,
  type Place,
} from './selectors/placements'
