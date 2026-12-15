import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  close,
  getSettings,
  open,
  pick,
  resetSettingsForTests,
  subscribeSettings,
} from './settingsStore'

afterEach(() => {
  resetSettingsForTests()
})

describe('settingsStore', () => {
  it('starts closed on Library, Back to the books', () => {
    expect(getSettings()).toEqual({
      open: false,
      section: 'Library',
      back: 'books',
    })
  })

  it('opens on the section asked for, with where Back leads', () => {
    open('Hosting', 'book')

    expect(getSettings()).toEqual({
      open: true,
      section: 'Hosting',
      back: 'book',
    })
  })

  it('holds the section last picked for the next opening', () => {
    open(undefined, 'books')
    pick('Site')
    close()

    expect(getSettings().open).toBe(false)
    open(undefined, 'book')

    expect(getSettings()).toEqual({ open: true, section: 'Site', back: 'book' })
  })

  it('tells its listeners, and not after they leave; closing a closed one tells no one', () => {
    const heard = vi.fn()
    const leave = subscribeSettings(heard)

    open(undefined, 'books')
    expect(heard).toHaveBeenCalledOnce()

    close()
    close()
    expect(heard).toHaveBeenCalledTimes(2)

    leave()
    pick('Site')
    expect(heard).toHaveBeenCalledTimes(2)
  })
})
