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
  ],
  { eager: true },
)

describe('polka kit book door', () => {
  it('resolves each of the 7 book modules', () => {
    expect(Object.keys(modules)).toHaveLength(7)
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
