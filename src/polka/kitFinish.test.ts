import { describe, expect, it } from 'vitest'
import * as kitFinish from './kitFinish'

// The closed Finish parts and modules the door opens (Designer Spec rd-prod-w6 §3 KF0–KF4).
const modules = import.meta.glob<Record<string, unknown>>(
  [
    '../../uikit/src/finish/CopyLine/CopyLine.tsx',
    '../../uikit/src/finish/FailBlock/FailBlock.tsx',
    '../../uikit/src/finish/FinishSheet/FinishSheet.tsx',
    '../../uikit/src/finish/OutcomeCard/OutcomeCard.tsx',
    '../../uikit/src/finish/ResultFoot/ResultFoot.tsx',
    '../../uikit/src/finish/FinishSheet/grow.ts',
    '../../uikit/src/finish/BookSide/BookSide.tsx',
    '../../uikit/src/finish/CheckList/CheckList.tsx',
    '../../uikit/src/finish/PdfOptions/PdfOptions.tsx',
    '../../uikit/src/finish/RunBlock/RunBlock.tsx',
    '../../uikit/src/finish/words.ts',
    '../../uikit/src/finish/check.ts',
    '../../uikit/src/finish/options.ts',
    '../../uikit/src/finish/run.ts',
    '../../uikit/src/finish/cards.ts',
    '../../uikit/src/finish/hidden.ts',
    '../../uikit/src/finish/FinishSheet/useGrow.ts',
  ],
  { eager: true },
)
/** Modules that export types only (nothing at run time). */
const TYPE_ONLY = ['../../uikit/src/finish/cards.ts']

describe('polka kit Finish door', () => {
  it('resolves each of the 17 Finish modules', () => {
    expect(Object.keys(modules)).toHaveLength(17)
    for (const [file, mod] of Object.entries(modules)) {
      if (TYPE_ONLY.includes(file)) continue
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
