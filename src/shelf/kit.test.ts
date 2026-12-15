import { describe, expect, it } from 'vitest'
import * as kit from './kit'

// The closed site modules the shelf door opens (Designer Spec rd-prod-w8 §3 KH0), but the four whose
// closure still reaches the kit's demo or sample (map, reader, reading, shelf) and the two the app's
// strict tsc refuses (row, zoom).
const modules = import.meta.glob<Record<string, unknown>>(
  [
    '../../uikit/src/shelf/site/arrive.ts',
    '../../uikit/src/shelf/site/brand.ts',
    '../../uikit/src/shelf/site/fullscreen.ts',
    '../../uikit/src/shelf/site/page.ts',
    '../../uikit/src/shelf/site/play.ts',
    '../../uikit/src/shelf/site/root.ts',
    '../../uikit/src/shelf/site/toast.ts',
  ],
  { eager: true },
)

describe('shelf kit door', () => {
  it('resolves each of the 7 site modules', () => {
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
    expect(Object.keys(kit).sort()).toEqual(Object.keys(expected).sort())
    for (const [name, value] of Object.entries(expected)) {
      expect(kit[name as keyof typeof kit], name).toBe(value)
    }
  })
})
