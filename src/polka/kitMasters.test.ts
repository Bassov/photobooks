import { describe, expect, expectTypeOf, it } from 'vitest'
import * as kitMasters from './kitMasters'

// The closed Masters parts the door opens today (Designer Spec rd-prod-w4 §3 KM0);
// each KM item adds the parts it closes.
const modules = import.meta.glob<Record<string, unknown>>(
  [
    '../../uikit/src/masters/CarriedMaster/useMasterCarry.ts',
    '../../uikit/src/masters/EditBand/EditBand.tsx',
    // the master's page (rd-prod-w4 §7 P32a)
    '../../uikit/src/masters/MasterSurface/MasterBar.tsx',
    '../../uikit/src/masters/MasterMenu/MasterMenu.tsx',
    '../../uikit/src/masters/NameInPlace/NameInPlace.tsx',
    '../../uikit/src/masters/changeWord.ts',
    '../../uikit/src/masters/words.ts',
    // the row, the paper, the tags and the carried master (rd-prod-w4 §6 P31a, P31b; KM5)
    '../../uikit/src/masters/MasterTagButton/MasterTagButton.tsx',
    '../../uikit/src/masters/TagMenu/TagMenu.tsx',
    '../../uikit/src/masters/MasterPaper/MasterPaper.tsx',
    '../../uikit/src/masters/MastersRow/MastersRow.tsx',
    '../../uikit/src/masters/CarriedMaster/CarriedMaster.tsx',
    '../../uikit/src/masters/MasterSurface/insets.ts',
  ],
  { eager: true },
)

describe('polka kit Masters door', () => {
  it('carries the type-only masters/types: its Master is the kit part props type', () => {
    expectTypeOf<kitMasters.Master>().toHaveProperty('letter')
    expectTypeOf<kitMasters.MasterTagButtonProps['master']>().toEqualTypeOf<
      kitMasters.Master | undefined
    >()
  })

  it('resolves each of the 13 Masters modules with runtime exports', () => {
    expect(Object.keys(modules)).toHaveLength(13)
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
