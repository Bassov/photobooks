import { describe, expect, it } from 'vitest'
import * as kitCover from './kitCover'

// The closed Cover parts the door opens (Designer Spec rd-prod-w5 §1 row 1, §3 KC0).
const modules = import.meta.glob<Record<string, unknown>>(
  [
    '../../uikit/src/cover/BarSwitch/BarSwitch.tsx',
    '../../uikit/src/cover/TableNote/TableNote.tsx',
    '../../uikit/src/cover/BookSettings/WarnBlock.tsx',
    '../../uikit/src/cover/BookSettings/parts.tsx',
    '../../uikit/src/cover/CoverSet/layout.ts',
    '../../uikit/src/cover/CoverPhoto/slot.ts',
    // KC2 (#1182): the spine and the cover's text; its CoverFaceView, CoverSetView and
    // CoverPhotoView are held back (the app's strict tsc, T6 via paperSrc).
    '../../uikit/src/cover/SpineField/Spine.tsx',
    '../../uikit/src/cover/SpineField/SpineField.tsx',
    '../../uikit/src/cover/CoverText/CoverText.tsx',
    // P37b: Book settings by props and its values' rules
    '../../uikit/src/cover/BookSettings/BookSettingsView.tsx',
    '../../uikit/src/cover/settings.ts',
    // P34a: the cover's rules, the face, the set and the bar by props
    '../../uikit/src/cover/types.ts',
    '../../uikit/src/cover/designs.ts',
    '../../uikit/src/cover/shop.ts',
    '../../uikit/src/cover/fontWords.ts',
    '../../uikit/src/cover/CoverFace/CoverFaceView.tsx',
    '../../uikit/src/cover/CoverSet/CoverSetView.tsx',
    '../../uikit/src/cover/CoverBar/CoverBarView.tsx',
  ],
  { eager: true },
)

describe('polka kit Cover door', () => {
  it('resolves each of the 18 Cover modules', () => {
    expect(Object.keys(modules)).toHaveLength(18)
    for (const [file, mod] of Object.entries(modules)) {
      expect(Object.keys(mod).length, file).toBeGreaterThan(0)
    }
  })

  it('re-exports exactly the runtime exports of those modules', () => {
    const expected = Object.assign({}, ...Object.values(modules)) as Record<
      string,
      unknown
    >
    expect(Object.keys(kitCover).sort()).toEqual(Object.keys(expected).sort())
    for (const [name, value] of Object.entries(expected)) {
      expect(kitCover[name as keyof typeof kitCover], name).toBe(value)
    }
  })
})
