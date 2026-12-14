import { describe, expect, it } from 'vitest'
import * as kitFrame from './kitFrame'

// The closed frame parts the door opens (Designer Spec rd-prod-w2 §1 row 3, §3 K0).
const modules = import.meta.glob<Record<string, unknown>>(
  [
    '../../uikit/src/frame/BookTitle/BookTitle.tsx',
    '../../uikit/src/frame/LeftOutLink/LeftOutLink.tsx',
    '../../uikit/src/frame/LeftOutPopover/LeftOutPopover.tsx',
    '../../uikit/src/frame/MoreMenu/MoreMenu.tsx',
    '../../uikit/src/frame/Table/Table.tsx',
  ],
  { eager: true },
)

describe('polka kit frame door', () => {
  it('resolves each of the 5 frame modules', () => {
    expect(Object.keys(modules)).toHaveLength(5)
    for (const [file, mod] of Object.entries(modules)) {
      expect(Object.keys(mod).length, file).toBeGreaterThan(0)
    }
  })

  it('re-exports exactly the runtime exports of those modules', () => {
    const expected = Object.assign({}, ...Object.values(modules)) as Record<
      string,
      unknown
    >
    expect(Object.keys(kitFrame).sort()).toEqual(Object.keys(expected).sort())
    for (const [name, value] of Object.entries(expected)) {
      expect(kitFrame[name as keyof typeof kitFrame], name).toBe(value)
    }
  })
})
