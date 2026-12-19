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
import { open, resetView } from '../state/view'
import { spreadBox } from './place'
import { TableArea } from './TableArea'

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
