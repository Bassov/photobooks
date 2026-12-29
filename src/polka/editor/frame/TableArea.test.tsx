import { act, cleanup, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { makeBook } from '../../../core/testing/fixtures'
import { resetBookStore } from '../../../editor/bookStore'
import {
  flashEditorStatus,
  setEditorStatus,
  STATUS_FRAME_DRAG,
  STATUS_OUT_MS,
} from '../../../editor/editorStatus'
import type { SheetSaid } from '../layouts/useSheet'
import { open, resetView } from '../state/view'
import { spreadBox } from './place'
import { TableArea } from './TableArea'

/** The Layouts sheet's line (M351): what `useSheetSaid` gives the table. */
const sheet = vi.hoisted(() => ({ said: null as SheetSaid | null }))
vi.mock('../layouts/useSheet', () => ({
  useSheetSaid: () => sheet.said,
}))

const TRIM = { widthMm: 280, heightMm: 210 }
const LOCKED = 'This frame is locked. Ctrl L unlocks it'

beforeEach(() => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {
        return undefined
      }
      disconnect() {
        return undefined
      }
    },
  )
  resetBookStore({
    book: makeBook({ settings: { trim: TRIM } }),
    sessionMeta: new Map(),
    importRunning: false,
    importExpectedCount: 0,
  })
})

afterEach(() => {
  cleanup()
  resetView()
  resetBookStore()
  setEditorStatus('')
  sheet.said = null
  vi.unstubAllGlobals()
})

const view = () => document.querySelector<HTMLElement>('.pk-table-view')

function draw() {
  return render(
    <TableArea over={<p>Over the table</p>}>
      <p>On the table</p>
    </TableArea>,
  )
}

describe('TableArea', () => {
  it('a spread opened with the focus lost (its cell gone with the whole book): the table takes it; a kept focus stays', () => {
    const focus = vi.spyOn(HTMLElement.prototype, 'focus')
    const { rerender } = draw()
    expect(focus).not.toHaveBeenCalled()
    act(() => {
      open('s1')
    })
    rerender(
      <TableArea over={<p>Over the table</p>}>
        <p>On the table</p>
      </TableArea>,
    )
    const table = document.querySelector<HTMLElement>('.po-table-spread')
    expect(document.activeElement).toBe(table)
    expect(table?.tabIndex).toBe(-1)
    // the camera's view does not scroll to it
    expect(focus).toHaveBeenCalledWith({ preventScroll: true })
    cleanup()
    resetView()
    const pager = document.createElement('button')
    document.body.append(pager)
    pager.focus()
    draw()
    act(() => {
      open('s2')
    })
    expect(document.activeElement).toBe(pager)
    pager.remove()
    focus.mockRestore()
  })

  it("Design's spread table is never focusable: a lost focus goes to the design table, a press inside lands on it", () => {
    const design = document.createElement('div')
    design.className = 'pk-design-table'
    design.tabIndex = 0
    document.body.append(design)
    act(() => {
      open('s1')
    })
    render(
      <TableArea spread turn="s1">
        <button type="button">Handle</button>
      </TableArea>,
      { container: design },
    )
    const table = document.querySelector<HTMLElement>('.po-table-spread')
    expect(table?.hasAttribute('tabindex')).toBe(false)
    expect(document.activeElement).toBe(design)
    // the nearest focusable parent of what sits on the spread is the design table (TypingField's refocus rule)
    const handle = screen.getByText('Handle').parentElement
    expect(handle?.closest('[tabindex]')).toBe(design)
    cleanup()
    design.remove()
  })

  it('the Layouts sheet’s sentence stands on the status line when no gesture speaks; a gesture’s line comes first', () => {
    sheet.said = { text: 'Already in My templates as “Trip”', id: 1 }
    const { rerender } = draw()
    const line = screen.getByRole('status')
    expect(line.textContent).toBe('Already in My templates as “Trip”')
    expect(line.className).toBe('pk-status pk-table-status')
    act(() => {
      setEditorStatus(LOCKED)
    })
    expect(screen.getByRole('status').textContent).toBe(LOCKED)
    act(() => {
      setEditorStatus('')
    })
    sheet.said = null
    rerender(
      <TableArea over={<p>Over the table</p>}>
        <p>On the table</p>
      </TableArea>,
    )
    expect(screen.queryByRole('status')).toBeNull()
  })

  it("puts the status line where it is asked (M338: 34 under Design's rulers), the kit's 12 by default", () => {
    const top = () =>
      document
        .querySelector<HTMLElement>('.pk-table')
        ?.style.getPropertyValue('--pk-status-top')
    const { rerender } = render(
      <TableArea spread statusTop={34}>
        <p>On the table</p>
      </TableArea>,
    )
    expect(top()).toBe('34px')
    rerender(
      <TableArea spread>
        <p>On the table</p>
      </TableArea>,
    )
    expect(top()).toBe('12px')
  })

  it('the whole book stands still and fills the table; what floats is outside the content', () => {
    draw()
    expect(view()?.hasAttribute('data-camera')).toBe(false)
    expect(view()?.querySelector('.pk-table-content')?.textContent).toBe(
      'On the table',
    )
    expect(screen.getByText('Over the table').closest('.pk-table-view')).toBe(
      null,
    )
    expect(document.querySelector('.po-table-spread')).toBeNull()
  })

  it('a spread stands under the camera at its own size', () => {
    draw()
    act(() => {
      open('s1')
    })
    expect(view()?.hasAttribute('data-camera')).toBe(true)
    const spread = document.querySelector<HTMLElement>('.po-table-spread')
    const box = spreadBox(TRIM)
    expect(parseFloat(spread?.style.width ?? '')).toBeCloseTo(box.width, 4)
    expect(parseFloat(spread?.style.height ?? '')).toBeCloseTo(box.height, 4)
    expect(spread?.textContent).toBe('On the table')
  })

  it('the status line says today’s pill sentences in the tray’s words, and nothing else', () => {
    draw()
    expect(screen.queryByRole('status')).toBeNull()
    act(() => {
      setEditorStatus(STATUS_FRAME_DRAG)
    })
    expect(screen.getByRole('status').textContent).toBe(
      'Drag onto another frame to swap, or onto the tray to take the photo back',
    )
    act(() => {
      setEditorStatus('Vertical guide at 62.6 mm on the left page')
    })
    expect(screen.getByRole('status').querySelector('b')?.textContent).toBe(
      '62.6 mm',
    )
    act(() => {
      setEditorStatus('Book renamed')
    })
    expect(screen.queryByRole('status')).toBeNull()
  })

  it('a flashed sentence fades out (is-out), and a new one replaces the fading one at once', () => {
    vi.useFakeTimers()
    try {
      draw()
      act(() => {
        flashEditorStatus(LOCKED, 2500)
      })
      const first = screen.getByRole('status')
      expect(first.className).toBe('pk-status pk-table-status')
      expect(first.querySelector('b')?.textContent).toBe('Ctrl L')
      act(() => {
        vi.advanceTimersByTime(2500)
      })
      expect(screen.getByRole('status').className).toBe(
        'pk-status pk-table-status is-out',
      )
      act(() => {
        flashEditorStatus(LOCKED, 2500)
      })
      const again = screen.getByRole('status')
      expect(again).not.toBe(first)
      expect(again.className).toBe('pk-status pk-table-status')
      act(() => {
        vi.advanceTimersByTime(2500 + STATUS_OUT_MS)
      })
      expect(screen.queryByRole('status')).toBeNull()
    } finally {
      vi.useRealTimers()
    }
  })
})
