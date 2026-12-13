import { afterEach, describe, expect, it, vi } from 'vitest'
import { DEFAULT_EDITOR_PANELS } from './editorChromePanels'
import { installEditorChromeKeys } from './installEditorChromeKeys'
import { isSpaceHeld } from './interactionMode'

function space(
  type: 'keydown' | 'keyup',
  target: EventTarget = window,
): KeyboardEvent {
  const e = new KeyboardEvent(type, {
    code: 'Space',
    key: ' ',
    bubbles: true,
    cancelable: true,
  })
  target.dispatchEvent(e)
  return e
}

describe('installEditorChromeKeys', () => {
  let dispose: (() => void) | undefined

  afterEach(() => {
    dispose?.()
    dispose = undefined
  })

  function mount() {
    let panels = { ...DEFAULT_EDITOR_PANELS }
    const setPanels = vi.fn((next) => {
      panels = next
    })
    dispose = installEditorChromeKeys({
      getPanels: () => panels,
      setPanels,
    })
    return { panels: () => panels, setPanels }
  }

  it('toggles each panel key and Cmd+.', () => {
    const { setPanels } = mount()
    window.dispatchEvent(new KeyboardEvent('keydown', { key: '[' }))
    // Default panels are all open (kit: uikit/src/sandbox/chrome.tsx:139).
    expect(setPanels).toHaveBeenCalledWith({ l: false, b: true, r: true })
    setPanels.mockClear()
    window.dispatchEvent(new KeyboardEvent('keydown', { key: '\\' }))
    expect(setPanels).toHaveBeenCalledWith({ l: false, b: false, r: true })
    setPanels.mockClear()
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'i' }))
    expect(setPanels).toHaveBeenCalledWith({ l: false, b: false, r: false })
    setPanels.mockClear()
    // Restore open panels then toggle all
    setPanels({ l: true, b: true, r: true })
    setPanels.mockClear()
    window.dispatchEvent(
      new KeyboardEvent('keydown', { key: '.', metaKey: true }),
    )
    expect(setPanels).toHaveBeenCalledWith({ l: false, b: false, r: false })
  })

  it('leaves Shift + physical brackets to the layout cycle', () => {
    const { setPanels } = mount()
    for (const [code, key] of [
      ['BracketLeft', '['],
      ['BracketRight', ']'],
    ] as const) {
      window.dispatchEvent(
        new KeyboardEvent('keydown', { code, key, shiftKey: true }),
      )
    }
    expect(setPanels).not.toHaveBeenCalled()
    window.dispatchEvent(
      new KeyboardEvent('keydown', { code: 'BracketRight', key: ']' }),
    )
    expect(setPanels).toHaveBeenCalledWith({ l: true, b: true, r: false })
  })

  it('arms and clears Space pan; ignores typing and filmstrip targets', () => {
    const { setPanels } = mount()
    // target defaults to window — Space is taken from the page and held
    expect(space('keydown').defaultPrevented).toBe(true)
    expect(isSpaceHeld()).toBe(true)

    // While Space is held, panel keys are ignored
    window.dispatchEvent(new KeyboardEvent('keydown', { key: '[' }))
    expect(setPanels).not.toHaveBeenCalled()
    space('keyup')
    expect(isSpaceHeld()).toBe(false)
    window.dispatchEvent(new KeyboardEvent('keydown', { key: '[' }))
    expect(setPanels).toHaveBeenCalledOnce()

    // A text field keeps its Space and nothing is held.
    const input = document.createElement('input')
    document.body.appendChild(input)
    expect(space('keydown', input).defaultPrevented).toBe(false)
    expect(isSpaceHeld()).toBe(false)
    input.remove()

    // A filmstrip tile keeps its Space (activation), the pan still holds.
    const film = document.createElement('div')
    film.dataset.testid = 'filmstrip'
    const tile = document.createElement('div')
    tile.setAttribute('role', 'option')
    film.appendChild(tile)
    document.body.appendChild(film)
    expect(space('keydown', tile).defaultPrevented).toBe(false)
    expect(isSpaceHeld()).toBe(true)
    window.dispatchEvent(new Event('blur'))
    expect(isSpaceHeld()).toBe(false)
    film.remove()
  })

  it('ignores panel keys with alt / plain letters', () => {
    const { setPanels } = mount()
    window.dispatchEvent(
      new KeyboardEvent('keydown', { key: '[', altKey: true }),
    )
    expect(setPanels).not.toHaveBeenCalled()
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'x' }))
    expect(setPanels).not.toHaveBeenCalled()
  })

  it('disposes listeners so later keys do nothing', () => {
    const { setPanels } = mount()
    dispose?.()
    dispose = undefined
    setPanels.mockClear()
    window.dispatchEvent(new KeyboardEvent('keydown', { key: '[' }))
    expect(space('keydown').defaultPrevented).toBe(false)
    expect(setPanels).not.toHaveBeenCalled()
    expect(isSpaceHeld()).toBe(false)
  })
})
