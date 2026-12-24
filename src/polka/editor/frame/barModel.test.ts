import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  getSettings,
  pick,
  resetSettingsForTests,
} from '../../settings/settingsStore'
import { closePreview, getPreview } from '../../preview/previewStore'
import { closeShortcuts, getShortcuts } from '../../shortcuts/sheet'
import {
  BAR_OFF,
  moreOff,
  onMoreRow,
  onPreview,
  pagesOfSpreads,
  savingState,
  sizeText,
} from './barModel'

describe('savingState', () => {
  const lib = { libraryOpen: true, dirty: false } as const

  it('follows the save phase, then dirty', () => {
    expect(savingState({ ...lib, savePhase: 'idle' })).toBe('saved')
    // typed text not in the book yet is not saved
    expect(savingState({ ...lib, savePhase: 'idle', typing: true })).toBe(
      'unsaved',
    )
    expect(savingState({ ...lib, savePhase: 'idle', typing: false })).toBe(
      'saved',
    )
    expect(savingState({ ...lib, savePhase: 'saving', dirty: true })).toBe(
      'saving',
    )
    expect(savingState({ ...lib, savePhase: 'error', dirty: true })).toBe(
      'failed',
    )
    expect(savingState({ ...lib, savePhase: 'pending' })).toBe('unsaved')
    expect(savingState({ ...lib, savePhase: 'idle', dirty: true })).toBe(
      'unsaved',
    )
  })

  it('draws no word with no library (the sample trip)', () => {
    expect(
      savingState({ libraryOpen: false, savePhase: 'error', dirty: true }),
    ).toBeNull()
  })
})

describe('size button', () => {
  it('writes centimetres with at most one decimal', () => {
    expect(sizeText({ widthMm: 280, heightMm: 210 })).toBe('28 × 21 cm')
    expect(sizeText({ widthMm: 205, heightMm: 297 })).toBe('20.5 × 29.7 cm')
  })

  it('counts pages from spreads', () => {
    expect(pagesOfSpreads(1)).toBe('1 page')
    expect(pagesOfSpreads(14)).toBe('26 pages')
  })
})

describe('parts not built yet', () => {
  // the name predates P39a (Finish is `useFinishButton()` now); kept for the test ratchet
  // the name predates P50b (no part is off now: Preview opens the Preview); kept for the test ratchet
  it('draws Design, Preview, Finish and the size off, and two "…" rows', () => {
    expect(BAR_OFF).toEqual([])
  })

  it('leaves Finish on, read at the module’s load', async () => {
    vi.resetModules()
    const fresh = await import('./barModel')
    expect(fresh.BAR_OFF).toEqual([])
    expect(fresh.MORE_OFF).toEqual([])
    expect(
      fresh.moreOff({
        libraryOpen: false,
        accessPhase: 'idle',
        libraryMissing: false,
      }),
    ).toEqual(['settings'])
  })
})

describe('moreOff', () => {
  const open = {
    libraryOpen: true,
    accessPhase: 'idle',
    libraryMissing: false,
  } as const

  it('leaves every "…" row on with a library folder', () => {
    expect(moreOff(open)).toEqual([])
  })

  it('draws Settings off on the sample trip: no folder chosen (M297)', () => {
    expect(moreOff({ ...open, libraryOpen: false })).toEqual(['settings'])
  })
})

describe('onPreview', () => {
  afterEach(() => {
    closePreview()
  })

  it('opens the Preview, no opener: the focus goes back to the bar’s Preview', () => {
    expect(getPreview().open).toBe(false)
    onPreview()
    expect(getPreview()).toEqual({ open: true, opener: null })
  })
})

describe('onMoreRow', () => {
  afterEach(() => {
    resetSettingsForTests()
    closePreview()
  })

  it('Settings opens Settings on the last section, Back to the book', () => {
    pick('Hosting')
    onMoreRow('settings')
    expect(getSettings()).toEqual({
      open: true,
      section: 'Hosting',
      back: 'book',
    })
  })

  // the name predates P50b (Preview opens the Preview, the "…" its opener); kept for the test ratchet
  it('other rows open nothing', () => {
    const more = document.createElement('button')
    onMoreRow('preview', more)
    expect(getPreview()).toEqual({ open: true, opener: more })
    expect(getSettings().open).toBe(false)
    expect(getShortcuts()).toBeNull()
    closePreview()
    onMoreRow('preview')
    expect(getPreview()).toEqual({ open: true, opener: null })
  })

  it('Shortcuts opens the sheet, the "…" its opener', () => {
    const more = document.createElement('button')
    onMoreRow('shortcuts', more)
    expect(getShortcuts()).toEqual({ opener: more })
    expect(getSettings().open).toBe(false)
    closeShortcuts()
    onMoreRow('shortcuts')
    expect(getShortcuts()).toEqual({ opener: null })
    closeShortcuts()
  })
})
