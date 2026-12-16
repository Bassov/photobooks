import {
  getSpreadPageCount,
  isCustom,
  isTemplateId,
  pageLabel,
  parseContactSheetId,
  spreadLayoutSlots,
  type Book,
  type SavedTemplate,
} from '../../../core'
import { dispatchBookOp, getBookStoreSnapshot } from '../../../editor/bookStore'
import { setEditorStatus } from '../../../editor/editorStatus'
import {
  addSavedTemplate,
  findSameSavedTemplate,
  findSavedTemplate,
  getSavedTemplates,
} from '../../../editor/savedTemplates'
import { customName } from '../../kitBook'
import { thumbOf, type ThumbLayout } from './thumbs'

/** The id of the spread's own arrangement in the bar's row (no layout has it). */
export const CUSTOM_ID = 'custom'

/** The toast's key: the arrangement a layout change took away (rd-book-1 2.4). */
export const GONE_KEY = 'layout-gone'

/**
 * The spread's own arrangement (Spec rd-prod-w2 §10 P16b, rd-book-1 2.1): its photo frames, as fractions of the
 * spread or, on a single page, of the page (rd-prod-w2-2 P16b), named `Custom, N frames`, while core `isCustom`
 * says they left the layout; null otherwise, and for a spread with no photo frame (nothing to keep).
 */
export function customOf(
  book: Book,
  spreadId: string,
  saved: readonly SavedTemplate[],
): ThumbLayout | null {
  const index = book.spreads.findIndex((s) => s.id === spreadId)
  const slots = spreadLayoutSlots(book, spreadId)
  if (slots.length === 0 || !isCustom(book, spreadId, saved)) return null
  const pages = getSpreadPageCount(index, book.spreads.length)
  const { frames } = thumbOf(book, index, {
    id: CUSTOM_ID,
    name: '',
    pages,
    slots,
  })
  return { id: CUSTOM_ID, name: customName(slots.length), frames }
}

/** The kit's `nextTemplateName` over the templates of one page shape: `Template N`, N one past their count. */
export function templateNameFor(
  saved: readonly SavedTemplate[],
  pages: 1 | 2,
): string {
  const shape = saved.filter((t) => t.pages === pages)
  const taken = new Set(shape.map((t) => t.name))
  let n = shape.length + 1
  while (taken.has(`Template ${String(n)}`)) n++
  return `Template ${String(n)}`
}

/** What `Save as template` did: a template added, or the same one found (nothing added). */
export type SaveResult = { added: string } | { same: string }

/**
 * `Save as template` on spread `spreadId` (Spec rd-prod-w2 §10 P16b): its photo frames go to `My templates`
 * (`library.json`) as `Template N` of its page shape (`pages: 1` on a single page). A spread on its own arrangement
 * is tied to the new template in one undo step (`templateId`; its frames stay where they are). A template with the
 * same frames already saved: nothing is added and nothing tied. Null with no photo frame.
 */
export function saveAsTemplate(spreadId: string): SaveResult | null {
  const { book } = getBookStoreSnapshot()
  const index = book.spreads.findIndex((s) => s.id === spreadId)
  const slots = spreadLayoutSlots(book, spreadId)
  if (slots.length === 0) return null
  const pages = getSpreadPageCount(index, book.spreads.length)
  const same = findSameSavedTemplate(pages, slots)
  if (same !== undefined) {
    // Designer spec `user-templates` UT2: the flash is announced too (live region)
    setEditorStatus(`Already in My templates as “${same.name}”`)
    return { same: same.id }
  }
  const saved = getSavedTemplates()
  const own = isCustom(book, spreadId, saved)
  const template = addSavedTemplate(templateNameFor(saved, pages), slots, pages)
  if (own) {
    dispatchBookOp(
      {
        type: 'applyCustomLayout',
        spreadId,
        templateId: template.id,
        slots,
        pages,
      },
      undefined,
      'Save as template',
    )
  }
  return { added: template.id }
}

/** A layout's name in the toast's sentence: a template's own, the kit's, or `a contact sheet`. */
function layoutWords(book: Book, index: number, id: string): string {
  if (parseContactSheetId(id) !== null) return 'a contact sheet'
  const saved = findSavedTemplate(id)
  if (saved !== undefined) return saved.name
  return isTemplateId(id) ? thumbOf(book, index, id).name : id
}

/**
 * rd-book-1 2.1 `goneWords`: `Pages 7–8 use Hero + grid. The arrangement you made is gone` (`Page 20 uses …` on a
 * single page) for layout `id` taken on spread `index` of `book`.
 */
export function goneWords(book: Book, index: number, id: string): string {
  const label = pageLabel(index, book.spreads.length)
  const pages = label.includes('–')
    ? `Pages ${label} use`
    : `Page ${label} uses`
  return `${pages} ${layoutWords(book, index, id)}. The arrangement you made is gone`
}
