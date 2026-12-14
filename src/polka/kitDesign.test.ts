import { describe, expect, it } from 'vitest'
import * as kitDesign from './kitDesign'

// The closed Design parts the door opens today (Designer Spec rd-prod-w3 §3 KD0);
// each KD item adds the parts it closes.
const modules = import.meta.glob<Record<string, unknown>>(
  [
    '../../uikit/src/design/SaveStyleDialog/SaveStyleDialog.tsx',
    '../../uikit/src/design/SnapLabel/SnapLabel.tsx',
    '../../uikit/src/design/SnapLine/SnapLine.tsx',
  ],
  { eager: true },
)

describe('polka kit Design door', () => {
  it('resolves each of the 3 Design modules', () => {
    expect(Object.keys(modules)).toHaveLength(3)
    for (const [file, mod] of Object.entries(modules)) {
      expect(Object.keys(mod).length, file).toBeGreaterThan(0)
    }
  })

  it('re-exports exactly the runtime exports of those modules', () => {
    const expected = Object.assign({}, ...Object.values(modules)) as Record<
      string,
      unknown
    >
    expect(Object.keys(kitDesign).sort()).toEqual(Object.keys(expected).sort())
    for (const [name, value] of Object.entries(expected)) {
      expect(kitDesign[name as keyof typeof kitDesign], name).toBe(value)
    }
  })
})
