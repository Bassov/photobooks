import { describe, expect, it } from 'vitest'
import * as kitBook from './kitBook'

// The closed book parts the door opens (Designer Spec rd-prod-w2 §1 row 3, §3 K0).
const modules = import.meta.glob<Record<string, unknown>>(
  [
    '../../uikit/src/book/DropWord/DropWord.tsx',
    '../../uikit/src/book/InsertLine/InsertLine.tsx',
    '../../uikit/src/book/MissRow/MissRow.tsx',
    '../../uikit/src/book/MissingReview/MissingReview.tsx',
    '../../uikit/src/book/RemovePhotosDialog/RemovePhotosDialog.tsx',
    '../../uikit/src/book/SpreadMenu/SpreadMenu.tsx',
    '../../uikit/src/book/TemplateCell/TemplateCell.tsx',
    // K6 (#1181): the layouts sheet and the making screen.
    '../../uikit/src/book/LayoutsSheet/LayoutsSheet.tsx',
    '../../uikit/src/book/LayoutsSheet/sheet.ts',
    '../../uikit/src/book/LayoutsSheet/words.ts',
    '../../uikit/src/book/Making/Making.tsx',
    '../../uikit/src/book/Making/timing.ts',
    // P12 (polka-spread-arrange): the spread on the table, its paper box and slots, the caption field.
    '../../uikit/src/book/SpreadPaper/PaperBox.tsx',
    '../../uikit/src/book/SpreadPaper/Slot.tsx',
    '../../uikit/src/book/SpreadOnTable/OnTable.tsx',
    '../../uikit/src/book/CaptionField/CaptionField.tsx',
    // P11b (polka-whole-book): the whole book.
    '../../uikit/src/book/Flatplan/Plan.tsx',
    // P31b (polka-master-tags): the whole book's take of a carried master.
    '../../uikit/src/book/Flatplan/take.ts',
    // P13 (polka-place-replace): the carried photos and the white of a page.
    '../../uikit/src/book/Carried/Carried.tsx',
    '../../uikit/src/book/PageDrop/PageDrop.tsx',
    // e2e-import-polka: the tray's line and button while the photo folder waits for access.
    '../../uikit/src/book/TrayNotice/TrayNotice.tsx',
  ],
  { eager: true },
)

describe('polka kit book door', () => {
  it('resolves each of the 21 book modules', () => {
    expect(Object.keys(modules)).toHaveLength(21)
    for (const [file, mod] of Object.entries(modules)) {
      expect(Object.keys(mod).length, file).toBeGreaterThan(0)
    }
  })

  it('re-exports exactly the runtime exports of those modules', () => {
    const expected = Object.assign({}, ...Object.values(modules)) as Record<
      string,
      unknown
    >
    expect(Object.keys(kitBook).sort()).toEqual(Object.keys(expected).sort())
    for (const [name, value] of Object.entries(expected)) {
      expect(kitBook[name as keyof typeof kitBook], name).toBe(value)
    }
  })
})
