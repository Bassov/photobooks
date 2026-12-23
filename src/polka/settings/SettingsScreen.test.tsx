import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

// Library reads the session; its own tests cover it.
// Library reads the session; here it shows what the screen gives its sections.
vi.mock('./sections/Library', async () => {
  const { useSettingsHost } = await import('./settingsHost')
  return {
    Library: () => {
      const { ask, toasts } = useSettingsHost()
      const holder = ask?.matches('.po-settings-ask.pk-start') === true
      return (
        <p>{`Library column, ${holder ? 'the holder' : 'no holder'}, ${typeof toasts.add}`}</p>
      )
    },
  }
})

// A section not built yet: Hosting stands in for one (its own tests cover the built one).
vi.mock('./sections/Hosting', () => ({ Hosting: null }))

const { SettingsScreen } = await import('./SettingsScreen')
const { clearToasts, editorToasts, say } =
  await import('../editor/state/toasts')
const store = await import('./settingsStore')
const gate = await import('../../editor/editorKeysGate')

afterEach(() => {
  cleanup()
  document.body.replaceChildren()
  store.resetSettingsForTests()
})

function openOn(back: 'book' | 'books' = 'book') {
  store.open('Library', back)
  return render(<SettingsScreen section="Library" back={back} />)
}

const esc = (target: Element | Window = window) =>
  fireEvent.keyDown(target, { key: 'Escape' })

describe('SettingsScreen', () => {
  it('draws the kit’s bar, the built sections’ list, the title, the lead and the column', () => {
    const { container } = openOn()

    expect(container.querySelector('.pk-set-bar-title')?.textContent).toBe(
      'Settings',
    )
    // jsdom lays out no width: the kit's `one` form, the `Section` select in the list's place
    const pick = container.querySelector('.pk-set-pick')
    expect(pick?.textContent).toContain('Library')
    expect(pick?.textContent).not.toContain('Hosting')
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(
      'Library',
    )
    expect(container.querySelector('.pk-set-lead')?.textContent).toBe(
      'Polka keeps every book in one folder on this computer.',
    )
    // the column gets the screen's own toast queue and question holder
    expect(
      screen.getByText('Library column, the holder, function'),
    ).toBeTruthy()
    expect(container.querySelector('.po-settings-ask.pk-start')).toBeTruthy()
    expect(document.body.textContent).not.toContain('Interface')
  })

  it('shows the first built section for a section not built yet', () => {
    store.open('Hosting', 'book')
    render(<SettingsScreen section="Hosting" back="book" />)

    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(
      'Library',
    )
  })

  it('Back closes', () => {
    const { container } = openOn('books')
    const back = container.querySelector<HTMLElement>('.pk-set-bar .pk-back')
    expect(back?.textContent).toBe('Books')

    fireEvent.click(back ?? document.body)

    expect(store.getSettings().open).toBe(false)
  })

  it('Esc closes with nothing in hand', () => {
    openOn()
    const key = new KeyboardEvent('keydown', {
      key: 'Escape',
      cancelable: true,
    })

    window.dispatchEvent(key)

    expect(store.getSettings().open).toBe(false)
    expect(key.defaultPrevented).toBe(true)
  })

  it('Esc is a field’s, a layer’s, or taken already; another key does nothing', () => {
    openOn()
    const field = document.body.appendChild(document.createElement('input'))
    esc(field)
    expect(store.getSettings().open).toBe(true)

    const layer = document.body.appendChild(document.createElement('div'))
    layer.setAttribute('role', 'dialog')
    esc()
    expect(store.getSettings().open).toBe(true)
    layer.remove()

    const taken = new KeyboardEvent('keydown', {
      key: 'Escape',
      cancelable: true,
    })
    taken.preventDefault()
    window.dispatchEvent(taken)
    expect(store.getSettings().open).toBe(true)

    fireEvent.keyDown(window, { key: 'Enter' })
    expect(store.getSettings().open).toBe(true)
  })

  it('Esc closes past a layer of the inert screen under', () => {
    openOn()
    const under = document.body.appendChild(document.createElement('div'))
    under.setAttribute('inert', '')
    under
      .appendChild(document.createElement('div'))
      .setAttribute('role', 'menu')

    esc()

    expect(store.getSettings().open).toBe(false)
  })

  it('stops listening for Esc once gone', () => {
    const view = openOn()
    view.unmount()
    store.open('Library', 'book')

    esc()

    expect(store.getSettings().open).toBe(true)
  })

  it('holds the editor’s keys while it stands, gives them back once gone', () => {
    expect(gate.editorKeysSuspended()).toBe(false)
    const { unmount } = openOn()
    expect(gate.editorKeysSuspended()).toBe(true)
    unmount()
    expect(gate.editorKeysSuspended()).toBe(false)
  })

  it('the editor’s toasts leave as it opens and stay away until it is gone (M341)', () => {
    say({ key: 'spread-deleted', text: 'Spread deleted.', undo: vi.fn() })
    const { unmount } = openOn()

    expect(editorToasts.visible).toEqual([])
    say({ key: 'making', text: '91 photos from Thailand, summer 2026' })
    expect(editorToasts.visible).toEqual([])

    unmount()
    say({ key: 'making', text: 'Back' })
    expect(editorToasts.visible.map((t) => t.text)).toEqual(['Back'])
    clearToasts()
  })
})
