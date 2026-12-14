import { getSpreadPageCount } from '../geometry/spreadSize'
import type { RectMm } from '../geometry/types'
import type { Book, Spread } from '../schema'
import { isTextFrame } from '../text/resolveText'
import { generateTemplateFrames } from './catalog'
import { customLayoutRects, type SavedTemplate } from './custom'
import { isTemplateId } from './types'

/** A frame side may sit this far from its slot and still be the layout. */
const TOLERANCE_MM = 0.5
/** Float sums of mm values; keeps exactly 0.5 mm on the layout side. */
const EPS = 2 ** -20

/**
 * Whether the spread's own photo frames left its layout: a frame count other
 * than the layout's slots, or a frame (paired with the slot of its index)
 * more than 0.5 mm from that slot on any side. Text frames do not count. No
 * layout means no slots; a saved layout missing from `saved` reads custom.
 */
export function isCustom(
  book: Book,
  spreadId: string,
  saved?: readonly SavedTemplate[],
): boolean {
  const spreadIndex = book.spreads.findIndex((spread) => spread.id === spreadId)
  const spread = book.spreads[spreadIndex]
  if (spread === undefined) {
    return false
  }
  const slots = layoutSlots(book, spreadIndex, spread, saved)
  if (slots === null) {
    return true
  }
  const frames = spread.frames.filter((frame) => !isTextFrame(frame))
  // A missing frame fails its slot; a frame past the slots fails the count.
  return (
    frames.length > slots.length ||
    slots.some((slot, index) => {
      const frame = frames[index]
      return frame === undefined || offSlot(frame.rect, slot)
    })
  )
}

/** The layout's slot boxes in mm; null when the layout cannot be found. */
function layoutSlots(
  book: Book,
  spreadIndex: number,
  spread: Spread,
  saved: readonly SavedTemplate[] | undefined,
): RectMm[] | null {
  const { templateId } = spread
  if (templateId === undefined) {
    return []
  }
  if (isTemplateId(templateId)) {
    return generateTemplateFrames(templateId, book, spreadIndex, spread).map(
      (frame) => frame.rect,
    )
  }
  const pages = getSpreadPageCount(spreadIndex, book.spreads.length)
  const template = saved?.find(
    (entry) => entry.id === templateId && entry.pages === pages,
  )
  return template === undefined
    ? null
    : customLayoutRects(book, spreadIndex, template.slots)
}

function offSlot(rect: RectMm, slot: RectMm): boolean {
  return [
    rect.x - slot.x,
    rect.y - slot.y,
    rect.x + rect.width - (slot.x + slot.width),
    rect.y + rect.height - (slot.y + slot.height),
  ].some((delta) => Math.abs(delta) > TOLERANCE_MM + EPS)
}
