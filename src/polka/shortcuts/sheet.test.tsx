import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  editorKeysSuspended,
  suspendEditorKeys,
} from '../../editor/editorKeysGate'
import { ShortcutsHost } from './ShortcutsHost'
import {
  closeShortcuts,
  getShortcuts,
  installShortcutsKey,
  openShortcuts,
  subscribeShortcuts,
  withShortcuts,
} from './sheet'

afterEach(() => {
  cleanup()
  act(() => {
    closeShortcuts()
  })
  document.body.innerHTML = ''
})

/** A keydown on `target`; whether something took it (its default prevented). */
function press(init: KeyboardEventInit, target: EventTarget = window): boolean {
  const e = new KeyboardEvent('keydown', {
    bubbles: true,
    cancelable: true,
    ...init,
  })
  target.dispatchEvent(e)
  return e.defaultPrevented
}

describe('the sheet store', () => {
  it('opens once, the editor keys stand down until it closes', () => {
    const a = document.createElement('button')
    openShortcuts(a)
    openShortcuts(null)
    expect(getShortcuts()).toEqual({ opener: a })
    expect(editorKeysSuspended()).toBe(true)
    closeShortcuts()
    closeShortcuts()
    expect(getShortcuts()).toBeNull()
    expect(editorKeysSuspended()).toBe(false)
  })

  it('tells its listeners until they leave', () => {
    const heard = vi.fn()
    const off = subscribeShortcuts(heard)
    openShortcuts(null)
    expect(heard).toHaveBeenCalledOnce()
    off()
    closeShortcuts()
    expect(heard).toHaveBeenCalledOnce()
  })

  it('a "…" row handler opens it from Shortcuts with the bar\'s "…"', () => {
    const more = document.createElement('button')
    more.setAttribute('aria-label', 'More')
    const bar = document.createElement('header')
    bar.className = 'pk-startbar'
    bar.append(more)
    document.body.append(bar)
    const onMenu = vi.fn()
    const choose = withShortcuts(onMenu)
    choose('settings')
    expect(getShortcuts()).toBeNull()
    expect(onMenu).toHaveBeenLastCalledWith('settings')
    choose('shortcuts')
    expect(getShortcuts()).toEqual({ opener: more })
    expect(onMenu).toHaveBeenLastCalledWith('shortcuts')
  })
})

describe('?', () => {
  it('opens the sheet with the focused element as its opener', () => {
    const off = installShortcutsKey()
    const b = document.createElement('button')
    document.body.append(b)
    b.focus()
    expect(press({ key: '?', shiftKey: true })).toBe(true)
    expect(getShortcuts()).toEqual({ opener: b })
    off()
  })

  it('opens with no opener when nothing on the page has the focus', () => {
    const off = installShortcutsKey()
    const blur = vi
      .spyOn(document, 'activeElement', 'get')
      .mockReturnValue(null)
    expect(press({ key: '?' })).toBe(true)
    expect(getShortcuts()).toEqual({ opener: null })
    blur.mockRestore()
    off()
  })

  it('takes no other key, no chord, no field, no layer; uninstalled, nothing', () => {
    const off = installShortcutsKey()
    const field = document.createElement('input')
    document.body.append(field)
    expect(press({ key: '/' })).toBe(false)
    expect(press({ key: '?', ctrlKey: true })).toBe(false)
    expect(press({ key: '?', metaKey: true })).toBe(false)
    expect(press({ key: '?', altKey: true })).toBe(false)
    expect(press({ key: '?' }, field)).toBe(false)
    const resume = suspendEditorKeys()
    expect(press({ key: '?' })).toBe(false)
    resume()
    expect(getShortcuts()).toBeNull()
    off()
    expect(press({ key: '?' })).toBe(false)
    expect(getShortcuts()).toBeNull()
  })
})

describe('ShortcutsHost', () => {
  function screenOf(holder: string, keys: boolean) {
    return (
      <div className="pk-frame">
        <header className="pk-topbar">
          <button type="button" aria-label="More" />
        </header>
        <button type="button">Elsewhere</button>
        <ShortcutsHost holder={holder} keys={keys} />
      </div>
    )
  }
  function frame(keys = false) {
    return render(screenOf('.pk-frame', keys))
  }
  const sheet = () => screen.queryByRole('dialog', { name: 'Shortcuts' })
  const more = () => screen.getByRole('button', { name: 'More' })

  it('draws nothing while closed', () => {
    frame()
    expect(sheet()).toBeNull()
  })

  it('draws the kit sheet in its holder with the kept rows only', () => {
    frame()
    act(() => {
      openShortcuts(null)
    })
    expect(sheet()?.closest('.pk-frame')).not.toBeNull()
    const heads = [...document.querySelectorAll('.pk-keyhead')].map(
      (h) => h.textContent,
    )
    expect(heads).toEqual([
      'Anywhere',
      'View',
      'Whole book and spreads',
      'Photos',
      'Design',
    ])
    expect(sheet()?.textContent).toContain('Undo')
    expect(sheet()?.textContent).not.toContain('Shuffle the spread')
  })

  it('× gives the focus back to the opener', () => {
    frame()
    const elsewhere = screen.getByRole('button', { name: 'Elsewhere' })
    act(() => {
      openShortcuts(elsewhere)
    })
    act(() => {
      fireEvent.click(screen.getByRole('button', { name: 'Close' }))
    })
    expect(sheet()).toBeNull()
    expect(document.activeElement).toBe(elsewhere)
  })

  it('Esc gives it to the "…" when the opener is gone or the page itself', () => {
    frame()
    const gone = document.createElement('button')
    act(() => {
      openShortcuts(gone)
    })
    act(() => {
      press({ key: 'Escape' })
    })
    expect(sheet()).toBeNull()
    expect(document.activeElement).toBe(more())
    screen.getByRole('button', { name: 'Elsewhere' }).focus()
    act(() => {
      openShortcuts(document.body)
    })
    act(() => {
      press({ key: 'Escape' })
    })
    expect(document.activeElement).toBe(more())
  })

  it('with no opener, × gives the focus to the "…"', () => {
    frame()
    act(() => {
      openShortcuts(null)
    })
    act(() => {
      fireEvent.click(screen.getByRole('button', { name: 'Close' }))
    })
    expect(document.activeElement).toBe(more())
  })

  it('? opens it only while it holds the keys', () => {
    const { rerender } = frame()
    press({ key: '?' })
    expect(sheet()).toBeNull()
    rerender(screenOf('.pk-frame', true))
    act(() => {
      press({ key: '?' })
    })
    expect(sheet()).not.toBeNull()
    act(() => {
      closeShortcuts()
    })
    rerender(screenOf('.pk-frame', false))
    press({ key: '?' })
    expect(sheet()).toBeNull()
  })

  it('another screen closes it', () => {
    const { rerender } = frame()
    act(() => {
      openShortcuts(null)
    })
    rerender(screenOf('.pk-start', false))
    expect(getShortcuts()).toBeNull()
  })

  it('with no holder around it draws nothing; leaving closes the sheet', () => {
    const { unmount } = render(<ShortcutsHost holder=".pk-start" />)
    // `keys` off by default: ? is the editor's
    expect(press({ key: '?' })).toBe(false)
    act(() => {
      openShortcuts(null)
    })
    expect(sheet()).toBeNull()
    unmount()
    expect(getShortcuts()).toBeNull()
  })
})
