import { describe, expect, it } from 'vitest'
import * as kitMasters from './kitMasters'

// The closed Masters parts the door opens today (Designer Spec rd-prod-w4 §3 KM0);
// each KM item adds the parts it closes.
const modules = import.meta.glob<Record<string, unknown>>(
  [
    '../../uikit/src/masters/CarriedMaster/useMasterCarry.ts',
    '../../uikit/src/masters/EditBand/EditBand.tsx',
    '../../uikit/src/masters/MasterMenu/MasterMenu.tsx',
    '../../uikit/src/masters/NameInPlace/NameInPlace.tsx',
    '../../uikit/src/masters/changeWord.ts',
    '../../uikit/src/masters/words.ts',
  ],
  { eager: true },
)

describe('polka kit Masters door', () => {
  it('resolves each of the 6 Masters modules', () => {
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
    expect(Object.keys(kitMasters).sort()).toEqual(Object.keys(expected).sort())
    for (const [name, value] of Object.entries(expected)) {
      expect(kitMasters[name as keyof typeof kitMasters], name).toBe(value)
    }
  })
})
