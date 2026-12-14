import { describe, expect, it } from 'vitest'
import * as kitStart from './kitStart'

/** Start modules opened beside the folder ones (Designer Spec rd-prod-w1 §3). */
const EXTRAS = [
  'start/BookTile/line.ts',
  'start/BooksHead/sort.ts',
  'start/BooksHead/search.ts',
  'start/UnsupportedScreen/texts.ts',
  'start/useFolderDrop.ts',
  'start/float.ts',
  'book/NoPhotosScreen/NoPhotosScreen.tsx',
]

// Every Start part module: uikit/src/start/<Name>/<Name>.{ts,tsx} outside demo/
// and scenarios/, plus the extras. Kit tests stay out of the eager glob.
const modules = Object.fromEntries(
  Object.entries(
    import.meta.glob<Record<string, unknown>>(
      [
        '../../uikit/src/start/*/*.{ts,tsx}',
        '../../uikit/src/start/*.ts',
        '../../uikit/src/book/NoPhotosScreen/NoPhotosScreen.tsx',
        '!../../uikit/src/start/{demo,scenarios}/**',
        '!**/*.test.{ts,tsx}',
      ],
      { eager: true },
    ),
  ).filter(([file]) => {
    const [folder, name] = file.split('/').slice(-2)
    return (
      name?.replace(/\.tsx?$/, '') === folder ||
      EXTRAS.some((e) => file.endsWith(`/uikit/src/${e}`))
    )
  }),
)

describe('polka kit Start door', () => {
  it('covers the 21 Start folders and the 7 extra modules', () => {
    expect(Object.keys(modules)).toHaveLength(28)
  })

  it('re-exports exactly the runtime exports of those modules', () => {
    const expected = Object.assign({}, ...Object.values(modules)) as Record<
      string,
      unknown
    >
    expect(Object.keys(kitStart).sort()).toEqual(Object.keys(expected).sort())
    for (const [name, value] of Object.entries(expected)) {
      expect(kitStart[name as keyof typeof kitStart], name).toBe(value)
    }
  })
})
