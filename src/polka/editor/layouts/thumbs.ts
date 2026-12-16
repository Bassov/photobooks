import {
  customLayoutRects,
  generateTemplateFrames,
  getSpreadSizeMm,
  layoutId,
  type Book,
  type Layout,
  type RectMm,
} from '../../../core'
import { templateName } from '../../../editor/layoutCatalog'
import type { LayoutSlot } from '../../kit'

/** The kit's layout: a name and its frames as fractions of the thumb (`uikit/src/book/types.ts` `Layout`). */
export interface ThumbLayout {
  id: string
  name: string
  frames: readonly LayoutSlot[]
}

/**
 * The kit's words where the old editor's differ (rd-prod-w2-2 §2): the new tree keeps its own names beside the
 * fractions; `TEMPLATE_NAMES` stays the old editor's.
 */
const KIT_NAMES: Readonly<Record<string, string>> = {
  'landscape-two-portraits': 'Landscape + two portraits',
}

function unit(v: number): number {
  return Math.min(1, Math.max(0, v))
}

/** A slot (mm) as fractions of the paper, cut to the paper (a full bleed's bleed is not drawn). */
function fraction(rect: RectMm, widthMm: number, heightMm: number) {
  const x = unit(rect.x / widthMm)
  const y = unit(rect.y / heightMm)
  return {
    x,
    y,
    w: unit((rect.x + rect.width) / widthMm) - x,
    h: unit((rect.y + rect.height) / heightMm) - y,
  }
}

/**
 * An engine layout on spread `spreadIndex` as the kit's thumb draws it (Spec rd-prod-w2 §10 P15b): its slots as
 * fractions of the spread; a single page's are fractions of its page (rd-prod-w2-1 §3.4), as the engine places a
 * single page's slots on that page.
 */
export function thumbOf(
  book: Book,
  spreadIndex: number,
  layout: Layout,
): ThumbLayout {
  const { widthMm, heightMm, pageCount } = getSpreadSizeMm(book, spreadIndex)
  const spread = book.spreads[spreadIndex]
  const rects =
    typeof layout === 'string'
      ? generateTemplateFrames(layout, book, spreadIndex, spread).map(
          (frame) => frame.rect,
        )
      : customLayoutRects(book, spreadIndex, layout.slots)
  const id = layoutId(layout)
  return {
    id,
    name:
      typeof layout === 'string'
        ? (KIT_NAMES[layout] ?? templateName(layout, pageCount) ?? id)
        : layout.name,
    frames: rects.map((rect) => fraction(rect, widthMm, heightMm)),
  }
}
