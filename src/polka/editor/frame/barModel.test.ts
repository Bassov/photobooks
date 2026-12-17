import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  getSettings,
  pick,
  resetSettingsForTests,
} from '../../settings/settingsStore'
import { closeShortcuts, getShortcuts } from '../../shortcuts/sheet'
import {
  BAR_OFF,
  onMoreRow,
  pagesOfSpreads,
  savingState,
  sizeText,
} from './barModel'

describe('savingState', () => {
  const lib = { libraryOpen: true, dirty: false } as const

  it('follows the save phase, then dirty', () => {
    expect(savingState({ ...lib, savePhase: 'idle' })).toBe('saved')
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
  it('draws Design, Preview, Finish and the size off, and two "…" rows', () => {
    expect(BAR_OFF).toEqual(['preview'])
  })

  it('leaves Finish on, read at the module’s load', async () => {
    vi.resetModules()
    const fresh = await import('./barModel')
    expect(fresh.BAR_OFF).toEqual(['preview'])
    expect(fresh.MORE_OFF).toEqual([])
  })
})

describe('onMoreRow', () => {
  afterEach(() => {
    resetSettingsForTests()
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

  it('other rows open nothing', () => {
    onMoreRow('preview')
    expect(getSettings().open).toBe(false)
    expect(getShortcuts()).toBeNull()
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
