import { act, cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('./SettingsScreen', () => ({
  SettingsScreen: ({ back }: { back: string }) => <p>{`Settings ${back}`}</p>,
}))

const { SettingsLayer } = await import('./SettingsLayer')
const store = await import('./settingsStore')

afterEach(() => {
  cleanup()
  store.resetSettingsForTests()
})

function Standing() {
  return (
    <>
      <header>
        <button type="button" aria-label="More">
          …
        </button>
      </header>
      <button type="button" aria-label="More">
        tile
      </button>
    </>
  )
}

describe('SettingsLayer', () => {
  it('keeps the screen under mounted and plain while closed', () => {
    const { container } = render(
      <SettingsLayer surface="editor">
        <Standing />
      </SettingsLayer>,
    )

    const under = container.querySelector('.po-settings-under')
    expect(under?.hasAttribute('inert')).toBe(false)
    expect(screen.queryByText(/^Settings/)).toBeNull()
    expect(document.activeElement).toBe(document.body)
  })

  it('puts the focus on the bar’s "…" once Settings closes', () => {
    render(
      <SettingsLayer surface="editor">
        <Standing />
      </SettingsLayer>,
    )
    act(() => {
      store.open(undefined, 'book')
    })
    expect(screen.getByText('Settings book')).toBeTruthy()

    act(() => {
      store.close()
    })

    expect(document.activeElement).toBe(document.querySelector('header button'))
  })

  it('leads Back to the books off the editor', () => {
    render(
      <SettingsLayer surface="library">
        <Standing />
      </SettingsLayer>,
    )
    act(() => {
      store.open(undefined, 'book')
    })

    expect(screen.getByText('Settings books')).toBeTruthy()
  })

  it('draws nothing and closes on the unsupported surface', () => {
    store.open(undefined, 'books')
    const { container } = render(
      <SettingsLayer surface="unsupported">
        <Standing />
      </SettingsLayer>,
    )

    expect(screen.queryByText(/^Settings/)).toBeNull()
    expect(
      container.querySelector('.po-settings-under')?.hasAttribute('inert'),
    ).toBe(false)
    expect(store.getSettings().open).toBe(false)
  })
})
