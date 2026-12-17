import { describe, expect, it } from 'vitest'
import * as kitFrame from './kitFrame'
import type { EditorFrameProps, TopBarViewProps } from './kitFrame'

// The closed frame parts the door opens (Designer Spec rd-prod-w2 §1 row 3, §3 K0, K1b).
const modules = import.meta.glob<Record<string, unknown>>(
  [
    '../../uikit/src/frame/BookTitle/BookTitle.tsx',
    '../../uikit/src/frame/LeftOutLink/LeftOutLink.tsx',
    '../../uikit/src/frame/LeftOutPopover/LeftOutPopover.tsx',
    '../../uikit/src/frame/MoreMenu/MoreMenu.tsx',
    '../../uikit/src/frame/Table/Table.tsx',
    '../../uikit/src/frame/types.ts',
    '../../uikit/src/frame/BackButton/BackButton.tsx',
    '../../uikit/src/frame/FinishButton/FinishButton.tsx',
    '../../uikit/src/frame/SavingWord/SavingWord.tsx',
    '../../uikit/src/frame/SizeButton/SizeButton.tsx',
    '../../uikit/src/frame/TopBar/HistoryButton.tsx',
    '../../uikit/src/frame/TopBar/TopBarView.tsx',
    '../../uikit/src/frame/EditorFrame/EditorFrame.tsx',
    '../../uikit/src/frame/SpreadBar/SpreadBar.tsx',
    '../../uikit/src/frame/ZoomItem/ZoomItem.tsx',
    '../../uikit/src/frame/PhotoBar/PhotoBar.tsx',
    '../../uikit/src/frame/PhotoBar/placePhotoBar.ts',
    '../../uikit/src/frame/Tray/Tray.tsx',
    '../../uikit/src/frame/Tray/trayModel.ts',
    '../../uikit/src/frame/Tray/trayFolder.ts',
    '../../uikit/src/frame/ShortcutsSheet/shortcuts.ts',
    '../../uikit/src/frame/ShortcutsSheet/ShortcutsSheet.tsx',
  ],
  { eager: true },
)

describe('polka kit frame door', () => {
  it('resolves each of the 22 frame modules', () => {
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
    expect(Object.keys(kitFrame).sort()).toEqual(Object.keys(expected).sort())
    for (const [name, value] of Object.entries(expected)) {
      expect(kitFrame[name as keyof typeof kitFrame], name).toBe(value)
    }
  })

  it('opens the top bar and the editor frame with their prop types', () => {
    // exactOptionalPropertyTypes: a holder passes its own optional values through
    const onBack: (() => void) | undefined = undefined
    const bar: Partial<TopBarViewProps> = { onBack }
    const frame: EditorFrameProps = {
      mode: 'arrange',
      view: 'book',
      bar: null,
      table: undefined,
    }
    expect(typeof kitFrame.TopBarView).toBe('function')
    expect(typeof kitFrame.EditorFrame).toBe('function')
    expect(bar.onBack).toBeUndefined()
    expect(frame.mode).toBe('arrange')
  })
})
