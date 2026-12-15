import { describe, expect, it } from 'vitest'
import * as kitDesign from './kitDesign'

// The closed Design parts the door opens today (Designer Spec rd-prod-w3 §3 KD0);
// each KD item adds the parts it closes.
const designModules = import.meta.glob<Record<string, unknown>>(
  [
    '../../uikit/src/design/SaveStyleDialog/SaveStyleDialog.tsx',
    '../../uikit/src/design/SnapLabel/SnapLabel.tsx',
    '../../uikit/src/design/SnapLine/SnapLine.tsx',
  ],
  { eager: true },
)
// The master's parts of Design (Designer Spec rd-prod-w4 §3 KM4).
const masterModules = import.meta.glob<Record<string, unknown>>(
  [
    '../../uikit/src/design/Inspector/MasterSection.tsx',
    '../../uikit/src/design/Inspector/master.ts',
    '../../uikit/src/design/MasterItem/MasterItem.tsx',
    '../../uikit/src/design/MasterItem/live.ts',
  ],
  { eager: true },
)
// Design's table and its layers over the product's paper (Designer Spec rd-prod-w3 §3 KD2, §6 P22a).
const surfaceModules = import.meta.glob<Record<string, unknown>>(
  [
    '../../uikit/src/design/DesignSurface/Layers.tsx',
    '../../uikit/src/design/DesignSurface/DesignTable.tsx',
  ],
  { eager: true },
)
const modules = { ...designModules, ...masterModules, ...surfaceModules }

const resolvesAll = (mods: Record<string, Record<string, unknown>>) => {
  for (const [file, mod] of Object.entries(mods)) {
    expect(Object.keys(mod).length, file).toBeGreaterThan(0)
  }
}

describe('polka kit Design door', () => {
  it('resolves each of the 3 Design modules', () => {
    expect(Object.keys(designModules)).toHaveLength(3)
    resolvesAll(designModules)
  })

  it('resolves each of the 4 master modules of Design', () => {
    expect(Object.keys(masterModules)).toHaveLength(4)
    resolvesAll(masterModules)
  })

  it('resolves each of the 2 Design surface modules', () => {
    expect(Object.keys(surfaceModules)).toHaveLength(2)
    resolvesAll(surfaceModules)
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
