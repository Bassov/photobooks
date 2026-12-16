import { describe, expect, it } from 'vitest'
import * as kitSettings from './kitSettings'

// The closed Settings parts the door opens (Designer Spec rd-prod-w7 §1 row 1, §3 KS0),
// but the two the app's strict tsc refuses (AddressField, SetupSteps); P43a opens
// LibraryRows, SectionList, SettingsPage and words; P43b opens SiteFields; P44a
// opens ShopList, shops and shopRules; KS4 opens KeysWayView (SetupWayView waits
// on AddressField and SetupSteps); P44b opens ShopCard; P45b opens hosting, HelpCard
// and KeptKey; P45c opens SetupWayView (AddressField and SetupSteps pass the app's
// tsc since then, through it).
const modules = import.meta.glob<Record<string, unknown>>(
  [
    '../../uikit/src/settings/Hosting/SetupWayView.tsx',
    '../../uikit/src/settings/hosting.ts',
    '../../uikit/src/settings/HelpCard/HelpCard.tsx',
    '../../uikit/src/settings/KeptKey/KeptKey.tsx',
    '../../uikit/src/settings/Site/SiteFields.tsx',
    '../../uikit/src/settings/ShopList/ShopList.tsx',
    '../../uikit/src/settings/shops.ts',
    '../../uikit/src/settings/shopRules.ts',
    '../../uikit/src/settings/Library/LibraryRows.tsx',
    '../../uikit/src/settings/SectionList/SectionList.tsx',
    '../../uikit/src/settings/SettingsPage/SettingsPage.tsx',
    '../../uikit/src/settings/words.ts',
    '../../uikit/src/settings/CopyBlock/CopyBlock.tsx',
    '../../uikit/src/settings/CutText/CutText.tsx',
    '../../uikit/src/settings/FormFoot/FormFoot.tsx',
    '../../uikit/src/settings/ReadRows/ReadRows.tsx',
    '../../uikit/src/settings/SettingsBar/SettingsBar.tsx',
    '../../uikit/src/settings/SettingsCard/SettingsCard.tsx',
    '../../uikit/src/settings/SettingsRows/SettingsRows.tsx',
    '../../uikit/src/settings/SetupRun/SetupRun.tsx',
    '../../uikit/src/settings/Hosting/KeysWayView.tsx',
    '../../uikit/src/settings/ShopCard/ShopCard.tsx',
  ],
  { eager: true },
)

describe('polka kit Settings door', () => {
  it('resolves each of the 22 Settings modules', () => {
    expect(Object.keys(modules)).toHaveLength(22)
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
