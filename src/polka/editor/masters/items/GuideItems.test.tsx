import {
  act,
  cleanup,
  fireEvent,
  render,
  renderHook,
  screen,
} from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { dropGuide } from '../../design/guides/useGuides'
import {
  getBookStoreSnapshot,
  resetBookStore,
} from '../../../../editor/bookStore'
import { open, resetView } from '../../state/view'
import { clearToasts, editorToasts } from '../../state/toasts'
import { GuideItems } from './GuideItems'
import { masterBook, run } from './testing/itemsBook'
import { closeGuideMenu, useGuideMenu } from './useGuideItem'

function need<T>(value: T | null | undefined): T {
  if (value === undefined || value === null) throw new Error('missing')
  return value
}

const overrides = () =>
  getBookStoreSnapshot().book.spreads.find((s) => s.id === 's2')
    ?.parentOverrides

function seed(): void {
  resetBookStore({
    book: run(masterBook(), {
      type: 'addGuide',
      spreadId: 'parent-1',
      orientation: 'horizontal',
      offsetMm: 14,
      id: 'm1',
    }),
    sessionMeta: new Map(),
    importRunning: false,
    importExpectedCount: 0,
  })
  act(() => {
    open('s2')
  })
}

/** The slot as Design holds it: in the kit's table, the guide's strip in the over-layer. */
function mount() {
  const view = render(
    <div className="pk-table">
      <div className="pk-design-table">
        <div className="pk-design-stage">
          <div className="pk-design-over">
            <div className="pk-guide" data-guide="m1" />
          </div>
          <GuideItems />
        </div>
      </div>
    </div>,
  )
  const strip = need(view.container.querySelector('[data-guide="m1"]'))
  return { ...view, strip }
}

beforeEach(() => {
  seed()
})

afterEach(() => {
  cleanup()
  dropGuide()
  act(() => {
    closeGuideMenu()
    clearToasts()
    resetView()
  })
})

describe('GuideItems', () => {
  it('draws nothing at rest', () => {
    const { container } = mount()
    expect(container.querySelector('.pk-design-stage')?.children).toHaveLength(
      1,
    )
    expect(screen.queryByRole('menu')).toBeNull()
  })

  it('a right click on a master’s guide opens the kit’s master menu at the pointer; Hide hides it with Undo', async () => {
    const { strip } = mount()
    fireEvent.contextMenu(strip, { clientX: 30, clientY: 40 })
    const menu = await screen.findByRole('menu', { name: 'Master guide' })
    expect(menu.getAttribute('data-item-menu')).toBe('master')
    const point = need(document.querySelector<HTMLElement>('.po-item-menu-at'))
    expect([point.style.left, point.style.top]).toEqual(['30px', '40px'])
    expect(screen.getAllByRole('menuitem').map((r) => r.textContent)).toEqual([
      'Override on this spread',
      'Hide on this spread',
    ])
    fireEvent.click(
      screen.getByRole('menuitem', { name: 'Hide on this spread' }),
    )
    expect(overrides()?.hiddenIds).toEqual(['m1'])
    expect(editorToasts.visible.map((t) => t.text)).toEqual([
      'Guide hidden on pages 2–3',
    ])
    expect(screen.queryByRole('menu')).toBeNull()
  })

  it('Override from the menu makes the spread’s own guide; Esc closes the menu', async () => {
    const { strip } = mount()
    fireEvent.contextMenu(strip, { clientX: 30, clientY: 40 })
    fireEvent.click(
      await screen.findByRole('menuitem', { name: 'Override on this spread' }),
    )
    expect(overrides()?.guides?.[0]?.overridesId).toBe('m1')
    fireEvent.contextMenu(strip)
    // the guide is the spread's own now: a right click opens no master menu
    expect(screen.queryByRole('menu')).toBeNull()
  })

  it('Esc closes the menu and leaving the table closes it too', async () => {
    const { strip, unmount } = mount()
    fireEvent.contextMenu(strip)
    const menu = await screen.findByRole('menu')
    fireEvent.keyDown(menu, { key: 'Escape' })
    expect(screen.queryByRole('menu')).toBeNull()
    fireEvent.contextMenu(strip)
    await screen.findByRole('menu')
    unmount()
    expect(screen.queryByRole('menu')).toBeNull()
  })

  it('takes the strip’s right click and Ctrl Shift press before anything under it or after it on the table', () => {
    const { strip, container } = mount()
    const table = need(container.querySelector('.pk-design-table'))
    const below = vi.fn()
    const after = vi.fn()
    strip.addEventListener('contextmenu', below)
    strip.addEventListener('pointerdown', below)
    table.addEventListener('contextmenu', after, true)
    table.addEventListener('pointerdown', after, true)
    fireEvent.contextMenu(strip)
    act(() => {
      closeGuideMenu()
    })
    strip.dispatchEvent(
      new PointerEvent('pointerdown', {
        bubbles: true,
        button: 0,
        ctrlKey: true,
        shiftKey: true,
      }),
    )
    expect(below).not.toHaveBeenCalled()
    expect(after).not.toHaveBeenCalled()
    expect(overrides()?.guides?.[0]?.overridesId).toBe('m1')
  })

  it('a contextmenu or a pointerdown that is no mouse’s or pointer’s is left alone', () => {
    const { strip } = mount()
    const menu = renderHook(() => useGuideMenu())
    strip.dispatchEvent(new Event('contextmenu', { bubbles: true }))
    const down = new MouseEvent('pointerdown', {
      bubbles: true,
      button: 0,
      ctrlKey: true,
      shiftKey: true,
    })
    strip.dispatchEvent(down)
    expect(menu.result.current).toBeNull()
    expect(overrides()).toBeUndefined()
  })

  it('follows the view’s spread; once gone it takes nothing and its menu closes', () => {
    const table = document.createElement('div')
    table.className = 'pk-design-table'
    const strip = document.createElement('div')
    strip.dataset.guide = 'm1'
    table.append(strip)
    document.body.append(table)
    const menu = renderHook(() => useGuideMenu())
    const { unmount } = render(<GuideItems />)
    act(() => {
      open('s3')
    })
    fireEvent.contextMenu(strip, { clientX: 1, clientY: 2 })
    expect(menu.result.current?.guide).toMatchObject({
      spreadId: 's3',
      pages: '4–5',
    })
    unmount()
    expect(menu.result.current).toBeNull()
    fireEvent.contextMenu(strip)
    expect(menu.result.current).toBeNull()
    table.remove()
  })

  it('takes nothing outside a table', () => {
    render(<GuideItems />)
    expect(screen.queryByRole('menu')).toBeNull()
  })
})
