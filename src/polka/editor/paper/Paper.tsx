import type { ComponentType, CSSProperties, ReactNode } from 'react'
import { PAPER_WHITE, SpreadView } from '../../../render/SpreadView'
import {
  paperFrames,
  slotFrames,
  type PaperBoxFraction,
  type PaperFrameKind,
} from './frames'
import { usePaper, type PaperSide } from './usePaper'
import './paper.css'

/** The kit's `PaperBox` props the paper passes (`uikit/src/book/SpreadPaper/PaperBox`). */
export interface PaperBoxPart {
  pages: string
  side?: PaperSide
  style?: CSSProperties | undefined
  children?: ReactNode
}

/** The kit's `SlotPhoto` as the paper fills it: no file, no tone. */
export interface PaperSlotPhoto {
  src: string
  alt: string
  focus: { x: number; y: number }
  missing?: boolean | undefined
}

/** The kit's `Slot` props the paper passes (`uikit/src/book/SpreadPaper/Slot`). */
export interface PaperSlotPart {
  frame: PaperBoxFraction
  photo: PaperSlotPhoto | null
  angle?: number | undefined
}

/**
 * The kit's parts the paper lies on and under. `kitBook.ts` opens neither
 * yet, so the caller passes them (the kit's `PaperBox` and `Slot`).
 */
export interface PaperParts {
  Box: ComponentType<PaperBoxPart>
  Slot: ComponentType<PaperSlotPart>
}

const CENTRE = { x: 0.5, y: 0.5 }

/**
 * The kit's photo of a slot: none for an empty frame, the triangle for a
 * missing file, the `Picture`'s own waiting ground (no tone) for a picture on
 * its way.
 */
function slotPhoto(kind: PaperFrameKind): PaperSlotPhoto | null {
  if (kind === 'empty') {
    return null
  }
  return kind === 'missing'
    ? { src: '', alt: '', focus: CENTRE, missing: true }
    : { src: '', alt: '', focus: CENTRE }
}

/**
 * One spread on the kit's paper box (rd-prod-w2 §5): the engine paints what
 * prints (`SpreadView chrome="none"`); a kit `Slot` lies over each empty,
 * missing or waiting frame at its box. `width` is a pair's width in px: a
 * single page is half of it, on its own side of the fold.
 */
export function Paper({
  spreadId,
  width,
  parts,
  thumb = false,
  alone = false,
  under,
}: {
  spreadId: string
  width: number
  parts: PaperParts
  /** A single page drawn alone at its own width, with no room for the other half (Design, M326); its px per mm stay
   *  the pair `width`'s. */
  alone?: boolean
  /** A cell of the whole book: the engine's thumb form. */
  thumb?: boolean
  /** Over the page colour, under every frame (`SpreadView`'s `under`). */
  under?: ReactNode
}) {
  const paper = usePaper(spreadId, width)
  if (paper === undefined) {
    return null
  }
  const { resolved, pxPerMm, side, pages } = paper
  const { Box, Slot } = parts
  const boxWidth = resolved.spreadWidthMm * pxPerMm
  const boxHeight = resolved.spreadHeightMm * pxPerMm
  const frames = paperFrames(resolved, {
    isMissing: paper.isMissingAsset,
    hasPicture: (assetId) => paper.previewUrlFor(assetId) !== undefined,
  })
  const boxStyle = {
    width: boxWidth,
    height: boxHeight,
    '--page': resolved.backgroundColor ?? PAPER_WHITE,
  } as CSSProperties
  return (
    <div
      className="po-paper"
      data-side={alone ? undefined : side}
      style={{ width: alone ? boxWidth : width, height: boxHeight }}
    >
      <Box pages={pages} side={side} style={boxStyle}>
        <div className="po-paper-print">
          <SpreadView
            chrome="none"
            thumb={thumb}
            spreadId={spreadId}
            resolved={resolved}
            pxPerMm={pxPerMm}
            previewUrlFor={paper.previewUrlFor}
            tierFor={paper.tierFor}
            isMissingAsset={paper.isMissingAsset}
            under={under}
          />
        </div>
        {slotFrames(frames).map((frame) => (
          <Slot
            key={frame.frameId}
            frame={frame.frame}
            photo={slotPhoto(frame.kind)}
            angle={frame.angle === 0 ? undefined : frame.angle}
          />
        ))}
      </Box>
    </div>
  )
}
