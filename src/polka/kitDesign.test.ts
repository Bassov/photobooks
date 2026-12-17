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
// The Design modules the Masters parts import: types, turn, typing, the grid and the text frame
// with the modules it reaches (Designer Spec rd-prod-w4 §3 door rule, KM5).
const mastersUseModules = import.meta.glob<Record<string, unknown>>(
  [
    '../../uikit/src/design/types.ts',
    '../../uikit/src/design/turn.ts',
    '../../uikit/src/design/typing.ts',
    '../../uikit/src/design/GridUnder/GridUnder.tsx',
    '../../uikit/src/design/TextFrame/hidden.ts',
    '../../uikit/src/design/TextFrame/caretAt.ts',
    '../../uikit/src/design/TextFrame/pickRows.ts',
    '../../uikit/src/design/TextFrame/TextMarks.tsx',
    '../../uikit/src/design/TextFrame/TextFrame.tsx',
  ],
  { eager: true },
)
// The Spread panel's Grid and Background and the grid's numbers (Designer Spec rd-prod-w3 §3 KD5, §8 P24a).
const spreadModules = import.meta.glob<Record<string, unknown>>(
  [
    '../../uikit/src/design/Inspector/grid.ts',
    '../../uikit/src/design/Inspector/GridSection.tsx',
    '../../uikit/src/design/Inspector/BackgroundSection.tsx',
  ],
  { eager: true },
)
// The Frame, Caption and Several panels' sections and the frame's numbers (Designer Spec rd-prod-w3 §9 P25b).
const frameModules = import.meta.glob<Record<string, unknown>>(
  [
    '../../uikit/src/design/Inspector/values.ts',
    '../../uikit/src/design/Inspector/FrameSection.tsx',
    '../../uikit/src/design/Inspector/CaptionSection.tsx',
    '../../uikit/src/design/Inspector/SeveralSections.tsx',
  ],
  { eager: true },
)
// The copy carried with Alt over the product's paper (Designer Spec rd-prod-w3 §7 P23c).
const copyModules = import.meta.glob<Record<string, unknown>>(
  ['../../uikit/src/design/CarriedCopy/CarriedCopy.tsx'],
  { eager: true },
)
// The Inspector's rows and the photo's limits the Photo section is drawn from (Designer Spec rd-prod-w3 §11 P28b:
// `PhotoSection` itself reaches the sample through `PhotoInFrame`'s `paperSrc`), and the parts the next items of
// the wave take, opened in the same door so they never touch it: guides and rulers (P24b), the Text section
// (P27d), the frame styles (P25c).
const photoModules = import.meta.glob<Record<string, unknown>>(
  [
    '../../uikit/src/design/Inspector/Inspector.tsx',
    '../../uikit/src/design/Inspector/limits.ts',
    '../../uikit/src/design/GuideLine/GuideLine.tsx',
    '../../uikit/src/design/Rulers/Rulers.tsx',
    '../../uikit/src/design/Inspector/TextSection.tsx',
    '../../uikit/src/design/Inspector/styles.ts',
  ],
  { eager: true },
)
// The frame menu and its rows (Designer Spec rd-prod-w3 §9 P26).
const menuModules = import.meta.glob<Record<string, unknown>>(
  [
    '../../uikit/src/design/FrameMenu/FrameMenu.tsx',
    '../../uikit/src/design/FrameMenu/rows.ts',
  ],
  { eager: true },
)
const modules = {
  ...designModules,
  ...menuModules,
  ...copyModules,
  ...photoModules,
  ...masterModules,
  ...surfaceModules,
  ...mastersUseModules,
  ...spreadModules,
  ...frameModules,
}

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

  it('resolves each of the 9 Design modules the Masters parts import', () => {
    expect(Object.keys(mastersUseModules)).toHaveLength(9)
    resolvesAll(mastersUseModules)
  })

  it('resolves each of the 3 Spread panel modules of Design', () => {
    expect(Object.keys(spreadModules)).toHaveLength(3)
    resolvesAll(spreadModules)
  })

  it('resolves each of the 4 Frame, Caption and Several modules of Design', () => {
    expect(Object.keys(frameModules)).toHaveLength(4)
    resolvesAll(frameModules)
  })

  it('resolves the carried copy module of Design', () => {
    expect(Object.keys(copyModules)).toHaveLength(1)
    resolvesAll(copyModules)
  })

  it('resolves each of the 6 photo, guide, ruler, text and style modules of Design', () => {
    expect(Object.keys(photoModules)).toHaveLength(6)
    resolvesAll(photoModules)
  })

  it('resolves the 2 frame menu modules of Design', () => {
    expect(Object.keys(menuModules)).toHaveLength(2)
    resolvesAll(menuModules)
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
