import {
  createElement,
  memo,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type DragEvent as ReactDragEvent,
  type ReactElement,
  type ReactNode,
} from 'react'
import type {
  ResolvedFolio,
  ResolvedItem,
  ResolvedSpread,
  ResolvedText,
} from '../core'

export interface FrameControl {
  label: string
  pressed?: boolean
  /**
   * `event.detail` tells a pointer click (≥ 1) from Enter / Space (0);
   * `shiftKey` is set for Shift+click and Shift+Enter / Space.
   */
  onActivate: (event?: { detail: number; shiftKey?: boolean }) => void
  onDragStart?: (event: ReactDragEvent<HTMLDivElement>) => void
  /** Crop mode: unclipped dim ghost, no drag; the editor owns the gestures. */
  cropActive?: boolean
  /** Crop zoom (1 = cover) shown in the "Crop · N%" tag. */
  cropZoom?: number
  /** Pick mode on this frame: the "Replacing" / "Placing" tag. */
  pickKind?: 'replace' | 'place'
  onDoubleActivate?: (event?: { shiftKey?: boolean }) => void
  /** Text edit mode: the editor overlay types over it (1 px outline, no handles). */
  editing?: boolean
}
import { dropChipLabel } from './dropChip'
import { SwapImg } from './SwapImg'
import { overrideBadgeFit } from './overrideBadge'
import { adjustFilter, frameStyleCss } from './frameLookCss'
import {
  clearPhotoPreview,
  grabberPoint,
  PHOTO_LAYER_ATTR,
  turnedPhotoStyle,
} from './photoLayout'
import {
  drawnWidthMm,
  frameBox,
  imageCropBox,
  pageCutLine,
  SPREAD_PX_PER_MM,
  type PxBox,
} from './frameBox'
import {
  missingAssetId,
  missingPlaceholderClass,
  missingPlaceholderTestId,
  previewUrlUnlessMissing,
  tierUnlessMissing,
} from './spreadMissing'
import { spreadFrameControlStyle } from './spreadChromeStyles'
import { SPREAD_VIEW_TEST_ID } from './spreadViewSelector'
import { PHOTO_CAPTION_SIZE_MM, TEXT_COLOR, textNodeStyle } from './textStyles'
import { CAPTION_COLOR } from '../core/pdf/textLayout'
import { iconGlyph } from './iconGlyphs'
import { PhotoChrome } from './PhotoChrome'
import './SpreadView.css'

/** Responsive source of one frame photo (published site): `<img>` attributes. */
export interface FrameImage {
  src: string
  srcset: string
  sizes: string
  loading?: 'lazy' | 'eager'
}

/** Keeps the crop-mode frame (and its ghost) above neighbouring frames. */
const CROP_Z_BOOST = 1000

/**
 * Parent items: a stacking context at z 0 painted before the spread frames
 * (ops write z ≥ 0), so any parent `z` stays beneath them; clicks fall through.
 */
const PARENT_LAYER_STYLE: CSSProperties = {
  position: 'absolute',
  inset: 0,
  zIndex: 0,
  pointerEvents: 'none',
}

/**
 * The caller's `under` (rd-prod-w3 §5 P24p): a stacking context at z 0 and
 * first in the box, so it lies over the page colour and every frame (z ≥ 0,
 * later in the box) and the parent layer paint over it; clicks fall through.
 */
const UNDER_LAYER_STYLE: CSSProperties = {
  position: 'absolute',
  inset: 0,
  zIndex: 0,
  pointerEvents: 'none',
}

/** Editor overlay (grid, guides, template preview): clicks fall through. */
const OVERLAY_LAYER_STYLE: CSSProperties = {
  position: 'absolute',
  inset: 0,
  pointerEvents: 'none',
}

/** Just above the highest spread frame, never below 1. */
function overlayZ(items: readonly ResolvedItem[]): number {
  return Math.max(0, ...items.map((item) => item.z)) + 1
}

const FULL_CROP = { x: 0, y: 0, width: 1, height: 1 } as const

/** Kit selection handles: corners + edge midpoints, % of the frame. */
const HANDLE_POINTS = [
  ['nw', '0%', '0%'],
  ['n', '50%', '0%'],
  ['ne', '100%', '0%'],
  ['w', '0%', '50%'],
  ['e', '100%', '50%'],
  ['sw', '0%', '100%'],
  ['s', '50%', '100%'],
  ['se', '100%', '100%'],
] as const

/** §A small frames (screen px): a shorter side drops its mid handles. */
const MID_HANDLE_MIN_PX = 40
/** §A small frames (screen px): either side shorter, no grabber. */
const GRABBER_MIN_PX = 64

/** On-screen frame widths (px) where the kit shows the empty / missing hints. */
const FRAME_ICON_MIN_PX = 46
const FRAME_LABEL_MIN_PX = 110

type GlyphNodes = readonly (readonly [string, Record<string, string>])[]

/** Lucide `image-plus`; the in-repo icon set has no equivalent. */
const IMAGE_PLUS_GLYPH: GlyphNodes = [
  ['path', { d: 'M16 5h6' }],
  ['path', { d: 'M19 2v6' }],
  [
    'path',
    { d: 'M21 11.5V19a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h7.5' },
  ],
  ['path', { d: 'm21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21' }],
  ['circle', { cx: '9', cy: '9', r: '2' }],
]

/** Decorative chrome glyph at an exact px size (the Icon set has no 12). */
function FrameGlyph({
  nodes,
  size,
  name,
}: {
  nodes: GlyphNodes
  size: number
  name: string
}) {
  return (
    <svg
      className="spread-frame-glyph"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      data-glyph={name}
      aria-hidden
      focusable="false"
    >
      {nodes.map(([tag, attrs], i) =>
        createElement(tag, { ...attrs, key: `${tag}-${String(i)}` }),
      )}
    </svg>
  )
}

/**
 * Designer PO3 badge on a local copy: full, icon-only or none by frame size.
 * It carries the frame's layout px, so a live zoom refits it per gesture
 * frame (`data-live-fit`, usePasteboardCamera) and the CSS hides the text or
 * the badge; the attribute clears when the zoom settles.
 */
function OverrideBadge({ width, height }: { width: number; height: number }) {
  const fit = overrideBadgeFit(width, height)
  const iconOnly = fit === 'icon'
  return (
    <span
      className="spread-frame-override"
      data-testid="override-badge"
      data-fit={fit}
      data-badge-w={width}
      data-badge-h={height}
      data-camera-frame=""
      title={iconOnly ? 'Override' : undefined}
      aria-label={iconOnly ? 'Override' : undefined}
    >
      <FrameGlyph nodes={iconGlyph('unlink2')} size={10} name="unlink2" />
      <span className="spread-frame-override-text">override</span>
    </span>
  )
}

/** The old tree's paper white (`--paper`, styles/tokens.css): a book with no page colour. */
export const PAPER_WHITE = '#ffffff'

/**
 * `chrome="none"`: the three old names what prints still reads, with their
 * print values (page colour, folio and caption ink), so the old token file
 * need not be loaded.
 */
function printVars(pageColor: string | undefined): CSSProperties {
  return {
    '--paper': pageColor ?? PAPER_WHITE,
    '--ink': TEXT_COLOR,
    '--muted-foreground': CAPTION_COLOR,
  } as CSSProperties
}

/** Kit spine fold: 3 % of the spread across, centred on the page cut. */
const FOLD_SHARE = '3%'

/** Gap between the frame and its caption (kit: 1.5 mm under the frame). */
const CAPTION_GAP_MM = 1.5

/**
 * Axis-aligned union of the frames as painted (rotated corners included).
 * `.spread-group-box` grows it by 4 screen px per side, live zoom included.
 */
function groupBoxPx(
  items: readonly Pick<ResolvedItem, 'rectMm' | 'rotation'>[],
  pxPerMm: number,
): PxBox {
  let left = Infinity
  let top = Infinity
  let right = -Infinity
  let bottom = -Infinity
  for (const item of items) {
    const box = frameBox(item.rectMm, pxPerMm)
    const turn = (item.rotation * Math.PI) / 180
    const cos = Math.abs(Math.cos(turn))
    const sin = Math.abs(Math.sin(turn))
    const halfW = (box.width * cos + box.height * sin) / 2
    const halfH = (box.width * sin + box.height * cos) / 2
    const cx = box.left + box.width / 2
    const cy = box.top + box.height / 2
    left = Math.min(left, cx - halfW)
    top = Math.min(top, cy - halfH)
    right = Math.max(right, cx + halfW)
    bottom = Math.max(bottom, cy + halfH)
  }
  return { left, top, width: right - left, height: bottom - top }
}

export function SpreadView({
  spreadId,
  resolved,
  previewUrlFor,
  imageFor,
  tierFor,
  frameControlFor,
  isMissingAsset,
  assetNameFor,
  pxPerMm = SPREAD_PX_PER_MM,
  thumb = false,
  overlay,
  lowDpiBadge = true,
  chrome = 'old',
  under,
}: {
  spreadId: string
  resolved: ResolvedSpread
  previewUrlFor: (assetId: string) => string | undefined
  /**
   * Srcset source per photo; `widthMm` = the width the image is drawn at
   * (frame width × crop scale, `drawnWidthMm`), for the caller's
   * `sizes` (a single page is half of the caller's spread-wide stage).
   * Undefined (or no prop) falls back to `previewUrlFor`.
   */
  imageFor?: (assetId: string, widthMm: number) => FrameImage | undefined
  tierFor?: (assetId: string) => number | undefined
  frameControlFor?: (item: ResolvedItem) => FrameControl
  /** When true, show hatched missing placeholder instead of a stale preview. */
  isMissingAsset?: (assetId: string) => boolean
  /** File name for the "‹name› not found" hint; falls back to "Photo". */
  assetNameFor?: (assetId: string) => string | undefined
  pxPerMm?: number
  /**
   * Inert list thumbnail: no test ids / data ids (so pasteboard selectors and
   * counts never match it) and no pointer events.
   */
  thumb?: boolean
  /** Editor-layer chrome (e.g. the layout grid) painted above the frames. */
  overlay?: ReactNode
  /** Editor-only low-resolution badge on controlled frames (off in Preview). */
  lowDpiBadge?: boolean
  /**
   * `none` (the new tree, rd-prod-w2 §5): what prints only. No frame
   * controls or overlay, no empty / missing placeholder, no fold or page
   * shadow; the names it still reads get their print values on the root.
   */
  chrome?: 'old' | 'none'
  /**
   * Drawn over the page colour and under every frame, across the page box
   * (the new tree's grid, rd-prod-w3 §5 P24p). None by default: no layer.
   */
  under?: ReactNode
}) {
  const bare = chrome === 'none'
  const controlFor = bare ? undefined : frameControlFor
  const parentItems = resolved.items.filter((item) => item.parent === true)
  // Printed page numbers (Designer page-numbers); list thumbnails show none.
  const folios = thumb ? [] : (resolved.folios ?? [])
  const spreadItems = resolved.items.filter((item) => item.parent !== true)
  // Own frames and local copies take the editor controls; inherited items stay inert.
  const editable = resolved.items.filter(
    (item) => item.parent !== true || item.override === true,
  )
  const controls = new Map(
    editable.map((item) => [item.frameId, controlFor?.(item)]),
  )
  const pressedItems = editable.filter(
    (item) => controls.get(item.frameId)?.pressed === true,
  )
  const cropping = editable.some(
    (item) => controls.get(item.frameId)?.cropActive === true,
  )
  // Editor canvas only: thumbs and Preview mount no frame controls.
  const markParents = !thumb && controlFor !== undefined
  // A lone selected copy (the only editable parent item) draws its ring and
  // handles above own frames.
  const lone = pressedItems.length === 1 && !cropping ? pressedItems[0] : null
  const selectedCopy = lone?.parent === true ? lone : null
  const copyControl =
    selectedCopy === null ? undefined : controls.get(selectedCopy.frameId)
  const groupBox =
    pressedItems.length > 1 && !cropping
      ? groupBoxPx(pressedItems, pxPerMm)
      : null
  const paintFrame = (item: ResolvedItem) => {
    const inherited = item.parent === true && item.override !== true
    const inert = thumb || inherited
    const missingId = missingAssetId(item.assetId, isMissingAsset)
    const missing = missingId !== undefined
    const source = previewUrlUnlessMissing(missing, item.assetId, (id) =>
      imageFor?.(
        id,
        drawnWidthMm(
          item.rectMm,
          item.sourceCropRect ?? FULL_CROP,
          item.photoQuarterTurns ?? 0,
        ),
      ),
    )
    return (
      <SpreadFrame
        key={item.frameId}
        item={item}
        pxPerMm={pxPerMm}
        thumb={inert}
        bare={bare}
        lowDpiBadge={lowDpiBadge}
        missing={missing}
        assetName={
          missingId === undefined ? undefined : assetNameFor?.(missingId)
        }
        source={source}
        previewUrl={
          source?.src ??
          previewUrlUnlessMissing(missing, item.assetId, previewUrlFor)
        }
        tier={tierUnlessMissing(missing, item.assetId, tierFor)}
        control={inert ? undefined : controls.get(item.frameId)}
        handles={pressedItems.length === 1 && item !== selectedCopy}
        parentMark={inherited && markParents}
      />
    )
  }
  return (
    <div
      className={thumb ? 'spread-view spread-view--thumb' : 'spread-view'}
      data-testid={thumb ? undefined : SPREAD_VIEW_TEST_ID}
      data-spread-id={thumb ? undefined : spreadId}
      aria-hidden={thumb ? true : undefined}
      data-chrome={bare ? 'none' : undefined}
      style={{
        width: resolved.spreadWidthMm * pxPerMm,
        height: resolved.spreadHeightMm * pxPerMm,
        ...(resolved.backgroundColor === undefined
          ? {}
          : { background: resolved.backgroundColor }),
        ...(bare ? printVars(resolved.backgroundColor) : {}),
      }}
    >
      {under === undefined ? null : (
        <div
          className="spread-view-under"
          data-testid={thumb ? undefined : 'spread-view-under'}
          aria-hidden="true"
          style={UNDER_LAYER_STYLE}
        >
          {under}
        </div>
      )}
      {parentItems.length > 0 || folios.length > 0 ? (
        // Own stacking context below every spread frame. Inherited items are
        // inert markup; only a local copy's button takes the pointer.
        <div
          className="spread-view-parent-layer"
          data-testid={thumb ? undefined : 'parent-layer'}
          style={PARENT_LAYER_STYLE}
        >
          {parentItems.map(paintFrame)}
          {folios.map((folio) => (
            <SpreadFolio key={folio.id} folio={folio} pxPerMm={pxPerMm} />
          ))}
        </div>
      ) : null}
      {spreadItems.map(paintFrame)}
      {(bare ? [] : resolved.pageCuts).map((cut) => {
        const line = pageCutLine(cut, pxPerMm)
        const vertical = line.orientation === 'vertical'
        // Thumbs keep the kit MiniSpread hairline; the canvas draws the kit
        // fold, a world child that scales with the zoom (Owner Must M73).
        const across = thumb ? 1 : FOLD_SHARE
        return (
          <div
            key={`${line.orientation}:${String(line.offsetPx)}`}
            className={thumb ? 'spread-page-cut' : 'spread-fold'}
            data-testid={thumb ? undefined : 'spread-page-cut'}
            data-orientation={line.orientation}
            aria-hidden="true"
            style={
              vertical
                ? {
                    left: line.offsetPx,
                    top: 0,
                    width: across,
                    height: '100%',
                  }
                : {
                    left: 0,
                    top: line.offsetPx,
                    width: '100%',
                    height: across,
                  }
            }
          />
        )
      })}
      {selectedCopy === null || thumb ? null : (
        <CopySelection
          item={selectedCopy}
          pxPerMm={pxPerMm}
          handles={
            selectedCopy.locked !== true && copyControl?.editing !== true
          }
        />
      )}
      {groupBox === null || thumb ? null : (
        <div
          className="spread-group-box"
          data-testid="group-box"
          data-camera-frame=""
          aria-hidden="true"
          style={groupBox}
        />
      )}
      {thumb || bare || overlay === undefined ? null : (
        // One layer above every spread frame (frames paint at their `z`), so
        // the grid shows on both pages, not only beside a z-0 frame. A crop
        // frame (+1000) and the group box (999) stay above it.
        <div
          className="spread-view-overlay"
          data-testid="spread-view-overlay"
          style={{ ...OVERLAY_LAYER_STYLE, zIndex: overlayZ(spreadItems) }}
        >
          {overlay}
        </div>
      )}
    </div>
  )
}

/**
 * `chrome="none"`: a frame with no picture (empty, missing, on its way) paints no ground either, so the kit's Slot
 * under its z-index shows (`data-unpainted`); a text frame is transparent already (`[data-kind='text']`).
 */
function unpaintedAttr(
  bare: boolean,
  previewUrl: string | undefined,
): '' | undefined {
  return bare && previewUrl === undefined ? '' : undefined
}

/**
 * Kind markers on the frame node: text frames take no photo, so they carry no
 * fill state or drop label (pasteboard selectors never treat them as slots).
 */
function kindAttrs(
  item: ResolvedItem,
  thumb: boolean,
): Record<string, string | undefined> {
  if (item.text) {
    return { 'data-kind': 'text' }
  }
  const filled = item.assetId !== undefined
  return {
    'data-filled': filled ? 'true' : 'false',
    'data-drop-label': thumb ? undefined : dropChipLabel(filled),
    'data-asset-id': thumb ? undefined : item.assetId,
  }
}

/**
 * Printed page number (Designer page-numbers): its 20 × 4.34 mm box in the
 * caption type, 3.1 mm × px/mm so it scales with the zoom; never hit-tested.
 */
function SpreadFolio({
  folio,
  pxPerMm,
}: {
  folio: ResolvedFolio
  pxPerMm: number
}) {
  const box = frameBox(folio.rectMm, pxPerMm)
  return (
    <span
      className="spread-view-folio"
      data-testid="page-number"
      data-align={folio.align}
      style={{
        ...box,
        fontSize: PHOTO_CAPTION_SIZE_MM * pxPerMm,
        textAlign: folio.align,
      }}
    >
      {folio.text}
    </span>
  )
}

interface TextNodeProps {
  text: ResolvedText
  heightMm: number
  pxPerMm: number
  editor: boolean
  thumb: boolean
}

/**
 * Live captions resolve to a fresh object on every book change; a swap only
 * repaints the captions whose string (or look) changed. `editor` follows the
 * frame control, whose toggle swaps the frame element and remounts the node.
 */
function sameTextNode(a: TextNodeProps, b: TextNodeProps): boolean {
  return (
    a.text.text === b.text.text &&
    a.text.styleId === b.text.styleId &&
    a.text.align === b.text.align &&
    a.heightMm === b.heightMm &&
    a.pxPerMm === b.pxPerMm &&
    a.thumb === b.thumb
  )
}

/** Text in its book style, whole lines only; `Empty text` is editor chrome. */
const TextNode = memo(function TextNode({
  text,
  heightMm,
  pxPerMm,
  editor,
  thumb,
}: TextNodeProps) {
  const placeholder = editor && text.text === ''
  return (
    <div
      className="spread-frame-text"
      data-testid={thumb ? undefined : 'frame-text'}
      data-placeholder={placeholder ? 'true' : undefined}
      style={textNodeStyle(text, heightMm, pxPerMm)}
    >
      {placeholder ? 'Empty text' : text.text}
    </div>
  )
}, sameTextNode)

function SpreadFrame({
  item,
  source,
  previewUrl,
  tier,
  pxPerMm,
  control,
  missing,
  assetName,
  thumb,
  bare,
  lowDpiBadge,
  handles,
  parentMark,
}: {
  /** `chrome="none"`: a frame with no picture draws nothing (the kit's Slot lies over it). */
  bare: boolean
  /** False while 2 or more frames are selected: the group box replaces handles. */
  handles: boolean
  /** Inherited parent item on the editor canvas: the dashed outline. */
  parentMark: boolean
  assetName: string | undefined
  thumb: boolean
  lowDpiBadge: boolean
  item: ResolvedItem
  /** Srcset source; `previewUrl` is its `src` when set. */
  source: FrameImage | undefined
  previewUrl: string | undefined
  tier: number | undefined
  pxPerMm: number
  control: FrameControl | undefined
  missing: boolean
}) {
  const box = frameBox(item.rectMm, pxPerMm)
  const crop = imageCropBox(item.sourceCropRect ?? FULL_CROP)
  const cropActive = control?.cropActive === true
  // The hover photo layer (§A) lifts the frame like the pinned crop.
  const [layerShown, setLayerShown] = useState(false)
  const bodyRef = useRef<HTMLDivElement>(null)
  // The committed crop replaces the rAF preview transform.
  const quarterTurns = item.photoQuarterTurns ?? 0
  const straightenDeg = item.straightenDeg ?? 0
  const flipH = item.photoFlipH === true
  const flipV = item.photoFlipV === true
  const turned = quarterTurns > 0 || straightenDeg !== 0 || flipH || flipV
  useLayoutEffect(() => {
    if (bodyRef.current !== null) {
      clearPhotoPreview(bodyRef.current)
    }
  }, [
    crop.left,
    crop.top,
    crop.width,
    crop.height,
    quarterTurns,
    straightenDeg,
    flipH,
    flipV,
  ])
  const style = {
    left: box.left,
    top: box.top,
    width: box.width,
    height: box.height,
    zIndex: cropActive || layerShown ? item.z + CROP_Z_BOOST : item.z,
    ...(item.rotation === 0
      ? {}
      : { transform: `rotate(${String(item.rotation)}deg)` }),
  }
  const selected = control?.pressed === true && !cropActive
  const unpainted = unpaintedAttr(bare, previewUrl)
  // A direct photo frame (§A): photo layer, grabber and rotate knob.
  const direct = previewUrl !== undefined && item.text === undefined
  const filter = adjustFilter(item.adjust)
  const photoBox: CSSProperties = turned
    ? turnedPhotoStyle(
        { width: box.width, height: box.height },
        item.sourceCropRect ?? FULL_CROP,
        quarterTurns,
        straightenDeg,
        { h: flipH, v: flipV },
      )
    : {
        left: crop.left,
        top: crop.top,
        width: crop.width,
        height: crop.height,
      }
  const imageStyle: CSSProperties = {
    ...photoBox,
    ...(filter === undefined ? {} : { filter }),
  }
  // A turned photo's transform is its layout; previews go on a wrapper.
  const layer = (img: ReactElement): ReactElement =>
    turned ? (
      <div className="spread-frame-layer" {...{ [PHOTO_LAYER_ATTR]: '' }}>
        {img}
      </div>
    ) : (
      img
    )
  // Kit hints are editor chrome: only frames with a control (never thumbs).
  const showHints = control !== undefined
  const showIcon = showHints && box.width > FRAME_ICON_MIN_PX
  const showLabel = showHints && box.width > FRAME_LABEL_MIN_PX
  const hints = missing ? (
    <>
      <FrameGlyph nodes={iconGlyph('warning')} size={16} name="warning" />
      {showLabel ? (
        <span
          className="spread-frame-hint spread-frame-hint--missing"
          data-testid="frame-missing-label"
        >
          {assetName ?? 'Photo'} not found
        </span>
      ) : null}
    </>
  ) : (
    <>
      {showIcon ? (
        <FrameGlyph nodes={IMAGE_PLUS_GLYPH} size={16} name="image-plus" />
      ) : null}
      {showLabel ? (
        <span className="spread-frame-hint" data-testid="frame-empty-label">
          Drop photo
        </span>
      ) : null}
    </>
  )
  const image =
    previewUrl === undefined ? (
      bare ? null : (
        <div
          className={missingPlaceholderClass(missing)}
          data-testid={thumb ? undefined : missingPlaceholderTestId(missing)}
        >
          {(missing ? showHints : showIcon) ? (
            <span
              className="spread-frame-hints"
              data-testid="frame-hints"
              data-camera-frame=""
            >
              {hints}
            </span>
          ) : null}
        </div>
      )
    ) : (
      layer(
        // a tier swap keeps the drawn picture until the next one is decoded in its own element
        <SwapImg
          className="spread-frame-image"
          data-testid={thumb ? undefined : 'spread-frame-image'}
          alt=""
          // no native image drag: its dragstart cancels the pointer gestures on the frame (M323); a draggable
          // body above still drags
          draggable={false}
          decoding="async"
          source={{
            src: previewUrl,
            srcSet: source?.srcset,
            sizes: source?.sizes,
            loading: source?.loading,
            tier,
          }}
          style={imageStyle}
        />,
      )
    )
  // Stay mounted when a frame empties mid-drop so dragend still reaches document.
  // A draggable element inside a button is invalid HTML; Chromium still drags it.
  const body = item.text ? (
    <div className="spread-frame-body">
      <TextNode
        text={item.text}
        heightMm={item.rectMm.height}
        pxPerMm={pxPerMm}
        editor={control !== undefined}
        thumb={thumb}
      />
    </div>
  ) : (
    <div
      ref={bodyRef}
      className="spread-frame-body"
      style={frameStyleCss(item.style, pxPerMm)}
      data-frame-style={item.style === undefined ? undefined : 'true'}
      draggable={!cropActive && control?.onDragStart !== undefined}
      onDragStart={control?.onDragStart}
    >
      {cropActive && previewUrl !== undefined ? (
        <>
          {layer(
            <img
              className="spread-frame-image spread-frame-ghost"
              data-testid="spread-frame-ghost"
              alt=""
              draggable={false}
              aria-hidden
              src={previewUrl}
              style={imageStyle}
            />,
          )}
          <div className="spread-frame-clip">{image}</div>
        </>
      ) : (
        image
      )}
    </div>
  )
  const captionNode =
    item.caption === undefined ? null : (
      <span
        className="spread-frame-caption"
        data-testid={thumb ? undefined : 'frame-caption'}
        style={{
          top: `calc(100% + ${String(CAPTION_GAP_MM * pxPerMm)}px)`,
          fontSize: PHOTO_CAPTION_SIZE_MM * pxPerMm,
        }}
      >
        {item.caption}
      </span>
    )
  if (control === undefined) {
    return (
      <div
        className="spread-frame"
        data-testid={thumb ? undefined : 'spread-frame'}
        data-frame-id={thumb ? undefined : item.frameId}
        {...kindAttrs(item, thumb)}
        data-unpainted={unpainted}
        {...(parentMark
          ? { 'data-parent-item': 'true', 'data-camera-frame': '' }
          : {})}
        style={style}
      >
        {body}
        {captionNode}
      </div>
    )
  }
  return (
    <button
      type="button"
      className="spread-frame"
      data-testid="spread-frame"
      data-frame-id={item.frameId}
      {...kindAttrs(item, false)}
      data-unpainted={unpainted}
      data-crop-active={cropActive ? 'true' : undefined}
      data-locked={item.locked === true ? 'true' : undefined}
      data-override={item.override === true ? 'true' : undefined}
      data-editing={control.editing === true ? 'true' : undefined}
      // The button name hides the badge text, so a copy says it in its name.
      aria-label={
        item.override === true ? `${control.label}, override` : control.label
      }
      aria-pressed={control.pressed === true ? true : undefined}
      style={spreadFrameControlStyle(style, control.pressed === true)}
      onClick={control.onActivate}
      onDoubleClick={control.onDoubleActivate}
    >
      {body}
      {captionNode}
      {cropActive ? (
        <span
          className="spread-frame-crop-tag"
          data-testid="crop-overlay-tag"
          data-camera-frame=""
        >
          Crop · {Math.round((control.cropZoom ?? 1) * 100)}%
        </span>
      ) : null}
      {control.pickKind === undefined ? null : (
        <span
          className="spread-frame-crop-tag"
          data-testid="pick-tag"
          data-camera-frame=""
        >
          {control.pickKind === 'replace' ? 'Replacing' : 'Placing'}
        </span>
      )}
      {item.locked === true ? (
        <span
          className="spread-frame-lock"
          data-testid="frame-lock-badge"
          data-camera-frame=""
          aria-hidden
        >
          <FrameGlyph nodes={iconGlyph('lock')} size={12} name="lock" />
        </span>
      ) : null}
      {item.override === true && !cropActive ? (
        <OverrideBadge width={box.width} height={box.height} />
      ) : null}
      {item.lowDpi !== undefined && !missing && !thumb && lowDpiBadge ? (
        <span
          className="spread-frame-dpi"
          data-testid="dpi-badge"
          data-level={item.lowDpi.level}
          data-camera-frame=""
          aria-label={`Low resolution, ${String(item.lowDpi.dpi)} dpi`}
        >
          <FrameGlyph nodes={iconGlyph('warning')} size={10} name="warning" />
          {item.lowDpi.dpi} dpi
        </span>
      ) : null}
      {/* Crop mode clears the selection: pinned chrome needs no `handles`. */}
      {((selected && handles) || cropActive) &&
      item.locked !== true &&
      control.editing !== true ? (
        <>
          {direct ? (
            <PhotoChrome
              src={previewUrl}
              box={photoBox}
              pinned={cropActive}
              onShownChange={setLayerShown}
              grabber={
                box.width < GRABBER_MIN_PX || box.height < GRABBER_MIN_PX
                  ? null
                  : grabberPoint(item.sourceCropRect ?? FULL_CROP, turned)
              }
            />
          ) : null}
          {/* Pinned crop (§A): the photo handles replace the frame handles. */}
          {selected ? (
            <SelectionHandles
              rotate={direct}
              wide={box.width >= MID_HANDLE_MIN_PX}
              tall={box.height >= MID_HANDLE_MIN_PX}
            />
          ) : null}
        </>
      ) : null}
    </button>
  )
}

function SelectionHandles({
  rotate = false,
  wide = true,
  tall = true,
}: {
  /** Rotate knob + angle chip (direct photo frame, §A). */
  rotate?: boolean
  /** Width ≥ 40 screen px: n / s mid handles. */
  wide?: boolean
  /** Height ≥ 40 screen px: w / e mid handles. */
  tall?: boolean
}) {
  const points = HANDLE_POINTS.filter(
    ([id]) =>
      (wide || (id !== 'n' && id !== 's')) &&
      (tall || (id !== 'w' && id !== 'e')),
  )
  return (
    <span
      className="spread-frame-handles"
      data-testid="spread-frame-handles"
      aria-hidden
    >
      {points.map(([id, x, y]) => (
        <span
          key={id}
          className="spread-frame-handle"
          data-handle={id}
          data-testid="sel-handle"
          style={{ left: x, top: y }}
        />
      ))}
      {rotate ? (
        <>
          <span
            className="spread-frame-rotate-line"
            data-testid="rotate-stem"
            data-camera-frame=""
          />
          <span
            className="spread-frame-handle spread-frame-rotate"
            data-handle="rotate"
            data-testid="rotate-knob"
            data-camera-frame=""
            title="Drag to rotate, Shift for 15° steps"
          />
          {/* Text written by src/editor/frameHandleGesture.ts while rotating. */}
          <span
            className="spread-frame-crop-tag spread-frame-rotate-chip"
            data-testid="rotate-chip"
            data-rotate-chip=""
            data-camera-frame=""
          />
        </>
      ) : null}
    </span>
  )
}

/**
 * Designer PO3: a selected copy paints in the parent layer, under own frames;
 * its ring and handles sit here, above every frame, visible and grabbable.
 * The box itself takes no pointer, so presses inside it reach the frames.
 */
function CopySelection({
  item,
  pxPerMm,
  handles,
}: {
  item: ResolvedItem
  pxPerMm: number
  handles: boolean
}) {
  const box = frameBox(item.rectMm, pxPerMm)
  return (
    <div
      className="spread-copy-selection"
      data-testid="copy-selection"
      data-selection-for={item.frameId}
      style={{
        left: box.left,
        top: box.top,
        width: box.width,
        height: box.height,
        ...(item.rotation === 0
          ? {}
          : { transform: `rotate(${String(item.rotation)}deg)` }),
      }}
    >
      {handles ? <SelectionHandles /> : null}
    </div>
  )
}
