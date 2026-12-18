import { act, cleanup, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  makeBook,
  makeFrame,
  makeSpread,
} from '../../../../core/testing/fixtures'
import { resetBookStore } from '../../../../editor/bookStore'
import type { TrayRun } from '../../../kitFrame'
import { open, resetView } from '../../state/view'
import { useTrayRun } from '../../tray/useTrayRun'
import { TrayLine } from '../slots/TrayLine'
import { watchFill } from './fill'
import { cancelReplace, replaceIn } from '../../state/replace'
import { placePhoto, usePlace, type DesignHand } from './usePlace'

vi.mock('../../tray/TrayHost', () => ({
  TrayHost: () => <div data-testid="tray-host" />,
}))
vi.mock('../../tray/useTrayRun', () => ({
  useTrayRun: vi.fn(() => ({
    run: null,
    leftOut: [],
    onLeftOut: () => undefined,
  })),
}))
const unwatch = vi.fn()
vi.mock('./fill', () => ({ watchFill: vi.fn(() => unwatch) }))
const settle = vi.fn()
vi.mock('./usePlace', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./usePlace')>()),
  usePlace: vi.fn(() => ({ hand: null, settle })),
}))

const HAND: DesignHand = {
  assetIds: ['c'],
  photos: [{ src: 'blob:c' }],
  x: 300,
  y: 200,
  width: 120,
  height: 80,
  grow: 1,
  frameId: null,
  back: null,
}

const withRun = (run: TrayRun | null) => {
  vi.mocked(useTrayRun).mockReturnValue({
    run,
    leftOut: [],
    onLeftOut: () => undefined,
  })
}

const NO_SESSION = {
  sessionMeta: new Map(),
  importRunning: false,
  importExpectedCount: 0,
}

beforeEach(() => {
  resetBookStore({
    book: makeBook({
      assets: { a: {}, b: {}, c: {}, d: {} },
      gallery: ['a', 'b', 'c', 'd'],
      spreads: [
        makeSpread({
          id: 's1',
          frames: [
            makeFrame({ id: 'f1', assetId: 'a' }),
            makeFrame({ id: 'f2', assetId: 'b' }),
          ],
        }),
        // a photo twice is counted once
        makeSpread({
          id: 's2',
          frames: [makeFrame({ id: 'f3', assetId: 'a' })],
        }),
      ],
    }),
    ...NO_SESSION,
  })
  withRun(null)
  vi.mocked(usePlace).mockReturnValue({ hand: null, settle })
})

afterEach(() => {
  cleanup()
  resetView()
  cancelReplace()
  resetBookStore()
  vi.clearAllMocks()
})

const footer = () =>
  render(
    <footer>
      <TrayLine />
    </footer>,
  ).container.firstElementChild

// Spec rd-prod-w3 §11 P28a "One line", "Photos shown".
describe("Design's tray", () => {
  it('stands as one line: Photos, the counts and Show photos, as direct parts of the footer', () => {
    const root = footer()
    expect(
      Array.from(root?.children ?? [], (el) => [el.className, el.textContent]),
    ).toEqual([
      ['pk-trayline-word', 'Photos'],
      ['pk-trayline-counts', '2 of 4 placed2 unplaced'],
      ['pk-trayline-show', 'Show photos'],
    ])
    expect(root?.querySelector('.pk-trayline-show svg')).not.toBeNull()
    expect(screen.queryByRole('progressbar')).toBeNull()
    expect(screen.queryByTestId('tray-host')).toBeNull()
  })

  it("shows the folder's run with its line", () => {
    withRun({ kind: 'check', done: 1, all: 4, step: 1 })
    footer()
    const bar = screen.getByRole('progressbar', { name: 'Checking photos' })
    expect(bar.getAttribute('aria-valuenow')).toBe('25')
    expect(bar.getAttribute('style')).toContain('--v: 25%')
    expect(bar.className).toBe('pk-prog-t pk-trayline-run-t')
    expect(bar.previousElementSibling?.className).toBe(
      'pk-trayline-counts pk-trayline-run',
    )
    expect(bar.previousElementSibling?.textContent).toBe(
      'Checking photos1 of 4',
    )
  })

  it('opens the full tray on Show photos', () => {
    footer()
    act(() => {
      screen.getByRole('button', { name: 'Show photos' }).click()
    })
    expect(screen.getByTestId('tray-host')).not.toBeNull()
    expect(screen.queryByText('Photos')).toBeNull()
  })

  // Designer parity rd-prod-w3 M308 (the kit's `usePicking`)
  it('shows the tray while a frame waits for its photo and hides it again when the choosing ends', () => {
    footer()
    act(() => {
      placePhoto('s1', 'f1')
    })
    expect(screen.getByTestId('tray-host')).not.toBeNull()
    act(() => {
      cancelReplace()
    })
    expect(screen.queryByTestId('tray-host')).toBeNull()
    expect(screen.getByRole('button', { name: 'Show photos' })).not.toBeNull()
  })

  it('keeps a tray shown before the choosing, and the cover’s choosing leaves the line alone', () => {
    footer()
    // a choosing that showed the tray and hid it again leaves nothing behind
    act(() => {
      placePhoto('s1', 'f2')
    })
    act(() => {
      cancelReplace()
    })
    act(() => {
      replaceIn({ cover: true })
    })
    expect(screen.queryByTestId('tray-host')).toBeNull()
    act(() => {
      cancelReplace()
      screen.getByRole('button', { name: 'Show photos' }).click()
    })
    act(() => {
      placePhoto('s1', 'f1')
    })
    act(() => {
      cancelReplace()
    })
    expect(screen.getByTestId('tray-host')).not.toBeNull()
  })

  it('counts again as the book changes', () => {
    footer()
    act(() => {
      resetBookStore({
        book: makeBook({ assets: { a: {} }, gallery: ['a'], spreads: [] }),
        ...NO_SESSION,
      })
    })
    expect(document.querySelector('.pk-trayline-counts')?.textContent).toBe(
      '0 of 1 placed1 unplaced',
    )
  })

  it("hangs the carried photo on the pointer, the kit's Carried", () => {
    vi.mocked(usePlace).mockReturnValue({ hand: HAND, settle })
    render(<TrayLine />)
    const hung = document.querySelector<HTMLElement>('.pk-carried')
    // centred on the pointer: 300 − 120 / 2
    expect(hung?.style.left).toBe('240px')
    expect(hung?.querySelector('img')?.getAttribute('src')).toBe('blob:c')
  })

  it('places on the open spread and follows the fill while it stands', () => {
    const { unmount } = render(<TrayLine />)
    expect(document.querySelector('.pk-carried')).toBeNull()
    expect(usePlace).toHaveBeenLastCalledWith(null)
    act(() => {
      open('s2')
    })
    expect(usePlace).toHaveBeenLastCalledWith('s2')
    // the fill button stands only in the full tray
    expect(watchFill).not.toHaveBeenCalled()
    act(() => {
      screen.getByRole('button', { name: 'Show photos' }).click()
    })
    expect(watchFill).toHaveBeenCalledTimes(1)
    act(() => {
      open('s1')
    })
    expect(watchFill).toHaveBeenCalledTimes(1)
    expect(unwatch).not.toHaveBeenCalled()
    unmount()
    expect(unwatch).toHaveBeenCalledTimes(1)
  })
})
