import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { makeBook, makeFrame, makeSpread } from '../../../core/testing/fixtures'
import { resetBookStore } from '../../../editor/bookStore'
import { setFrameSelection } from '../../../editor/frameSelection'
import { open, pickFrame, resetView } from '../state/view'
import { PanelHost } from './PanelHost'
import { stopTyping, typeIn } from './state/typing'

// the stand-ins draw nothing; here they show which the host puts in the body
vi.mock('./panel/slots/Photo', () => ({ Photo: () => <i>photo slot</i> }))
vi.mock('./panel/slots/Frame', () => ({ Frame: () => <i>frame slot</i> }))
vi.mock('./panel/slots/Caption', () => ({
  Caption: () => <i>caption slot</i>,
}))
vi.mock('./panel/slots/Several', () => ({
  Several: () => <i>several slot</i>,
}))
vi.mock('./panel/slots/Text', () => ({ Text: () => <i>text slot</i> }))
vi.mock('./panel/slots/Spread', () => ({ Spread: () => <i>spread slot</i> }))
vi.mock('../masters/items/ChangedPanel', () => ({
  ChangedPanel: () => <i>changed slot</i>,
}))

beforeEach(() => {
  resetBookStore({
    book: makeBook({
      settings: { trim: { widthMm: 280, heightMm: 210 } },
      assets: { a: {} },
      gallery: ['a'],
      spreads: [
        makeSpread({ id: 's0' }),
        makeSpread({
          id: 's1',
          frames: [
            makeFrame({
              id: 'photo',
              assetId: 'a',
              rect: { x: 0, y: 0, width: 100, height: 100 },
            }),
            makeFrame({
              id: 'text',
              kind: 'text',
              rect: { x: 300, y: 0, width: 100, height: 20 },
            }),
          ],
        }),
        makeSpread({
          id: 's2',
          parentOverrides: {
            frames: [
              {
                ...makeFrame({
                  id: 'copy',
                  kind: 'text',
                  rect: { x: 300, y: 0, width: 100, height: 20 },
                }),
                overridesId: 'head',
              },
            ],
          },
        }),
      ],
    }),
    sessionMeta: new Map(),
    importRunning: false,
    importExpectedCount: 0,
  })
  act(() => {
    open('s1')
  })
})

afterEach(() => {
  cleanup()
  act(() => {
    stopTyping()
    setFrameSelection(null)
    resetView()
  })
})

/** The editor frame's Inspector slot beside the host, as `EditorFrame` draws it in Design. */
function mount(host: ReactNode = <PanelHost spreadId="s1" />) {
  return render(
    <>
      <aside className="pk-frame-insp" aria-label="Inspector" />
      {host}
    </>,
  )
}

const slot = () => screen.getByRole('complementary', { name: 'Inspector' })
const title = () => slot().querySelector('.pk-insp-title')?.textContent
const sub = () => slot().querySelector('.pk-insp-sub')?.textContent
function pressI(init: KeyboardEventInit = {}, on: Element | Window = window) {
  act(() => {
    fireEvent.keyDown(on, { key: 'i', code: 'KeyI', ...init })
  })
}

describe('PanelHost', () => {
  it("draws the spread's panel in the frame's Inspector slot: the header, then the Spread slot", () => {
    mount()
    expect(slot().querySelector('.pk-insp > .pk-insp-h')).not.toBeNull()
    expect(title()).toBe('Spread')
    expect(sub()).toBe('Pages 2–3')
    expect(slot().querySelector('.pk-insp-h svg')).not.toBeNull()
    expect(slot().querySelector('.pk-insp-body')?.textContent).toBe(
      'spread slot',
    )
  })

  it('a picked photo frame: Photo with its page over the Photo, Frame and Caption slots', () => {
    act(() => {
      pickFrame('photo')
    })
    mount()
    expect(title()).toBe('Photo')
    expect(sub()).toBe('Page 2')
    expect(slot().querySelector('.pk-insp-body')?.textContent).toBe(
      'photo slotframe slotcaption slot',
    )
  })

  it('a picked text frame: the Text then the Frame slot; several picked: the Several slot', () => {
    act(() => {
      pickFrame('text')
    })
    mount()
    expect(title()).toBe('Text')
    expect(sub()).toBe('Page 3')
    expect(slot().querySelector('.pk-insp-body')?.textContent).toBe(
      'text slotframe slot',
    )
    act(() => {
      setFrameSelection({ spreadId: 's1', frameIds: ['photo', 'text'] })
    })
    expect(title()).toBe('2 frames')
    expect(sub()).toBe('1 photo, 1 text')
    expect(screen.getByText('several slot')).toBeTruthy()
  })

  it("a picked copy of a master's item: its own Text header over the changed item's slot (M327)", () => {
    act(() => {
      open('s2')
      setFrameSelection({ spreadId: 's2', frameIds: ['copy'] })
    })
    mount(<PanelHost spreadId="s2" />)
    expect(title()).toBe('Text')
    expect(sub()).toBe('Page 4')
    expect(slot().querySelector('.pk-insp-body')?.textContent).toBe(
      'changed slot',
    )
  })

  it('follows the view: another spread, another header', () => {
    mount(<PanelHost spreadId="s2" />)
    expect(sub()).toBe('Pages 4, 1 empty frame')
  })

  it("wave 4's rest and header words replace the Spread slot and the kit's words", () => {
    mount(
      <PanelHost
        spreadId="s1"
        panelRest={<p>the master panel</p>}
        headerOf={(panel) => ({ ...panel.header, title: 'Master A' })}
      />,
    )
    expect(title()).toBe('Master A')
    expect(screen.getByText('the master panel')).toBeTruthy()
    expect(screen.queryByText('spread slot')).toBeNull()
  })

  it('a spread the book lacks: only the rest, no header', () => {
    mount(<PanelHost spreadId="gone" panelRest={<p>rest</p>} />)
    expect(slot().textContent).toBe('rest')
    expect(slot().querySelector('.pk-insp-h')).toBeNull()
    cleanup()
    mount(<PanelHost spreadId="gone" />)
    expect(slot().childElementCount).toBe(0)
  })

  it('no Inspector slot (Arrange): nothing drawn', () => {
    render(<PanelHost spreadId="s1" />)
    expect(document.querySelector('.pk-insp')).toBeNull()
  })

  it('I closes and opens it at once; held for the session across mounts', () => {
    mount()
    pressI()
    expect(slot().childElementCount).toBe(0)
    cleanup()
    mount()
    expect(slot().childElementCount).toBe(0)
    pressI()
    expect(title()).toBe('Spread')
  })

  it('I in a field, with a modifier, held down or while a text frame is typed in does nothing', () => {
    mount()
    const field = document.createElement('input')
    document.body.append(field)
    pressI({}, field)
    pressI({ ctrlKey: true })
    pressI({ metaKey: true })
    pressI({ repeat: true })
    act(() => {
      typeIn({ frameId: 'text', at: 0, from: 0, key: 'k' })
    })
    pressI()
    expect(title()).toBe('Spread')
    field.remove()
  })

  it('I that acts takes the key (its default prevented); I while typing leaves it to the frame', () => {
    mount()
    let free = true
    act(() => {
      free = fireEvent.keyDown(window, { key: 'i', code: 'KeyI' })
    })
    expect(free).toBe(false)
    pressI()
    act(() => {
      typeIn({ frameId: 'text', at: 0, from: 0, key: 'k' })
    })
    act(() => {
      free = fireEvent.keyDown(window, { key: 'i', code: 'KeyI' })
    })
    expect(free).toBe(true)
    expect(title()).toBe('Spread')
  })

  it('no Inspector slot: I is nobody’s key', () => {
    render(<PanelHost spreadId="s1" />)
    let free = false
    act(() => {
      free = fireEvent.keyDown(window, { key: 'i', code: 'KeyI' })
    })
    expect(free).toBe(true)
  })

  it('a session starts with the panel open', async () => {
    vi.resetModules()
    const fresh = await import('./PanelHost')
    // the fresh module has its own (empty) book store: the rest shows when the panel is open
    mount(<fresh.PanelHost spreadId="s1" panelRest={<p>rest</p>} />)
    expect(slot().textContent).toBe('rest')
  })

  it('stops listening for I once unmounted', () => {
    const { unmount } = mount()
    unmount()
    pressI()
    mount()
    expect(title()).toBe('Spread')
  })
})
