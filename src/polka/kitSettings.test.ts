import { describe, expect, it } from 'vitest'
import * as kitSettings from './kitSettings'

// The closed Settings parts the door opens (Designer Spec rd-prod-w7 §1 row 1, §3 KS0),
// but the four the app's strict tsc refuses (AddressField, SectionList, SettingsPage, SetupSteps).
const modules = import.meta.glob<Record<string, unknown>>(
  [
    '../../uikit/src/settings/CopyBlock/CopyBlock.tsx',
    '../../uikit/src/settings/CutText/CutText.tsx',
    '../../uikit/src/settings/FormFoot/FormFoot.tsx',
    '../../uikit/src/settings/ReadRows/ReadRows.tsx',
    '../../uikit/src/settings/SettingsBar/SettingsBar.tsx',
    '../../uikit/src/settings/SettingsCard/SettingsCard.tsx',
    '../../uikit/src/settings/SettingsRows/SettingsRows.tsx',
    '../../uikit/src/settings/SetupRun/SetupRun.tsx',
  ],
  { eager: true },
)

describe('polka kit Settings door', () => {
  it('resolves each of the 8 Settings modules', () => {
    expect(Object.keys(modules)).toHaveLength(8)
    for (const [file, mod] of Object.entries(modules)) {
      expect(Object.keys(mod).length, file).toBeGreaterThan(0)
    }
  })

  it('re-exports exactly the runtime exports of those modules', () => {
    const expected = Object.assign({}, ...Object.values(modules)) as Record<
      string,
      unknown
    >
    expect(Object.keys(kitSettings).sort()).toEqual(
      Object.keys(expected).sort(),
    )
    for (const [name, value] of Object.entries(expected)) {
      expect(kitSettings[name as keyof typeof kitSettings], name).toBe(value)
    }
  })
})
