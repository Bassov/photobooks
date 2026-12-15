import { describe, expect, it } from 'vitest'
import * as kitShelf from './kitShelf'

// The closed Preview parts the polka tree's Shelf door opens (Designer Spec rd-prod-w8 §3, P50a).
const modules = import.meta.glob<Record<string, unknown>>(
  [
    '../../uikit/src/frame/Preview/Preview.tsx',
    '../../uikit/src/shelf/PreviewBook/preview.ts',
  ],
  { eager: true },
)

describe('polka kit Shelf door', () => {
  it('resolves each of the 2 Preview modules', () => {
    expect(Object.keys(modules)).toHaveLength(2)
    for (const [file, mod] of Object.entries(modules)) {
      expect(Object.keys(mod).length, file).toBeGreaterThan(0)
    }
  })

  it('re-exports exactly the runtime exports of those modules', () => {
    const expected = Object.assign({}, ...Object.values(modules)) as Record<
      string,
      unknown
    >
    expect(Object.keys(kitShelf).sort()).toEqual(Object.keys(expected).sort())
    for (const [name, value] of Object.entries(expected)) {
      expect(kitShelf[name as keyof typeof kitShelf], name).toBe(value)
    }
  })
})
