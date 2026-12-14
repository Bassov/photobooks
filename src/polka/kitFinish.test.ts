import { describe, expect, it } from 'vitest'
import * as kitFinish from './kitFinish'

// The closed Finish parts and FinishSheet/grow the door opens (Designer Spec rd-prod-w6 §3 KF0).
const modules = import.meta.glob<Record<string, unknown>>(
  [
    '../../uikit/src/finish/CopyLine/CopyLine.tsx',
    '../../uikit/src/finish/FailBlock/FailBlock.tsx',
    '../../uikit/src/finish/FinishSheet/FinishSheet.tsx',
    '../../uikit/src/finish/OutcomeCard/OutcomeCard.tsx',
    '../../uikit/src/finish/ResultFoot/ResultFoot.tsx',
    '../../uikit/src/finish/FinishSheet/grow.ts',
  ],
  { eager: true },
)

describe('polka kit Finish door', () => {
  it('resolves each of the 6 Finish modules', () => {
    expect(Object.keys(modules)).toHaveLength(6)
    for (const [file, mod] of Object.entries(modules)) {
      expect(Object.keys(mod).length, file).toBeGreaterThan(0)
    }
  })

  it('re-exports exactly the runtime exports of those modules', () => {
    const expected = Object.assign({}, ...Object.values(modules)) as Record<
      string,
      unknown
    >
    expect(Object.keys(kitFinish).sort()).toEqual(Object.keys(expected).sort())
    for (const [name, value] of Object.entries(expected)) {
      expect(kitFinish[name as keyof typeof kitFinish], name).toBe(value)
    }
  })
})
