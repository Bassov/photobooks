import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { makeBook, makeFrame, makeSpread } from '../../../core/testing/fixtures'
import {
  getBookStoreSnapshot,
  resetBookStore,
  type AssetSessionMeta,
} from '../../../editor/bookStore'
import { countLowResAssets } from '../../../editor/pageFillLowRes'
import {
  changePhotoFolder,
  checkForNewPhotos,
} from '../../../editor/session/bookFromFolder'
import { end, getCarry } from '../state/carry'
import { cancelReplace, getReplace, replaceIn } from '../state/replace'
import { clearToasts, editorToasts } from '../state/toasts'
import { getView, resetView } from '../state/view'
import { TRAY_KEY } from './trayPrefs'
import { TrayHost } from './TrayHost'

vi.mock('../../../editor/session/bookFromFolder', () => ({
  checkForNewPhotos: vi.fn(() => Promise.resolve(2)),
  changePhotoFolder: vi.fn(() => Promise.resolve()),
}))

const meta = (name: string, w = 3600, h = 2400): AssetSessionMeta => ({
  name,
  correctedWidth: w,
  correctedHeight: h,
  orientation: 1,
  aspect: w / h,
})

beforeEach(() => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {
        return undefined
      }
      unobserve() {
        return undefined
      }
      disconnect() {
        return undefined
      }
    },
  )
  resetBookStore({
    book: makeBook({
      title: 'Trip',
      assets: {
        a: { widthPx: 3600, heightPx: 2400 },
        b: { widthPx: 120, heightPx: 80 },
        c: { widthPx: 3600, heightPx: 2400 },
        d: { widthPx: 3600, heightPx: 2400 },
      },
      gallery: ['a', 'b', 'c', 'd'],
      spreads: [
        makeSpread({
          id: 's1',
          frames: [
            makeFrame({ id: 'f1', assetId: 'a' }),
            makeFrame({ id: 'f2' }),
          ],
        }),
        makeSpread({
          id: 's2',
          frames: [makeFrame({ id: 'f3', assetId: 'a' })],
        }),
      ],
    }),
    sessionMeta: new Map([
      ['a', meta('d.jpg')],
      ['b', meta('c.jpg', 120, 80)],
      ['c', meta('b.jpg')],
      ['d', meta('a.jpg')],
    ]),
    importRunning: false,
    importExpectedCount: 0,
  })
})

afterEach(() => {
  cleanup()
  end()
  resetView()
  cancelReplace()
  clearToasts()
  resetBookStore()
  localStorage.clear()
  vi.clearAllMocks()
  vi.unstubAllGlobals()
})

function draw() {
  return render(
    <footer className="pk-frame-tray">
      <TrayHost />
    </footer>,
  )
}

const tileOf = (id: string) => {
  const el = document.querySelector<HTMLElement>(`[data-photo="${id}"]`)
  if (el === null) throw new Error(`no tile ${id}`)
  return el
}
const order = () =>
  [...document.querySelectorAll('[data-photo]')].map((el) =>
    el.getAttribute('data-photo'),
  )
const book = () => getBookStoreSnapshot().book

describe('TrayHost', () => {
  it('draws the gallery with spread-only ticks, the counts and one low-res counter', () => {
    draw()
    expect(order()).toEqual(['b', 'c', 'd', 'a'])
    expect(tileOf('a').hasAttribute('data-placed')).toBe(true)
    expect(tileOf('b').hasAttribute('data-placed')).toBe(false)
    expect(screen.getByText('1 of 4 placed')).toBeTruthy()
    expect(
      screen.getByText(`${String(countLowResAssets(book().gallery))} low-res`),
    ).toBeTruthy()
  })

  it('a tick click opens the photo frame on its spread, the next one on the next click', () => {
    draw()
    fireEvent.pointerDown(tileOf('a'), { button: 0, pointerId: 1 })
    fireEvent.click(tileOf('a'))
    expect(getView()).toMatchObject({
      view: 'spread',
      spreadId: 's1',
      pickedFrame: 'f1',
    })
    fireEvent.pointerDown(tileOf('a'), { button: 0, pointerId: 1 })
    fireEvent.click(tileOf('a'))
    expect(getView()).toMatchObject({ spreadId: 's2', pickedFrame: 'f3' })
  })

  it('a press that moves carries the photo; the release puts it down', () => {
    draw()
    fireEvent.pointerDown(tileOf('c'), {
      button: 0,
      pointerId: 3,
      clientX: 10,
      clientY: 10,
    })
    fireEvent.pointerMove(window, { pointerId: 3, clientX: 11, clientY: 11 })
    expect(getCarry().what).toBeNull()
    act(() => {
      fireEvent.pointerMove(window, { pointerId: 3, clientX: 30, clientY: 10 })
    })
    expect(getCarry().what).toEqual({ kind: 'photos', assetIds: ['c'] })
    expect(tileOf('c').classList.contains('pk-tray-source')).toBe(true)
    act(() => {
      fireEvent.pointerUp(window, { pointerId: 3 })
    })
    expect(getCarry().what).toBeNull()
  })

  it('a click with Replace on chooses the photo for the frame', () => {
    act(() => {
      replaceIn({ spreadId: 's1', frameId: 'f2' })
    })
    draw()
    act(() => {
      fireEvent.pointerDown(tileOf('c'), { button: 0, pointerId: 1 })
      fireEvent.pointerUp(tileOf('c'), { button: 0, pointerId: 1 })
      fireEvent.click(tileOf('c'))
    })
    expect(getReplace().on).toBeNull()
    expect(book().spreads[0]?.frames[1]?.assetId).toBe('c')
  })

  it('Fill empty frames places the unplaced photos in the sort the tray shows', () => {
    draw()
    fireEvent.click(screen.getByRole('button', { name: 'Sort: Added order' }))
    fireEvent.click(screen.getByRole('menuitemradio', { name: 'File name' }))
    fireEvent.click(screen.getByRole('button', { name: 'Fill empty frames' }))
    // a.jpg (d) first into the one empty frame
    expect(book().spreads[0]?.frames[1]?.assetId).toBe('d')
  })

  it('Fill empty frames is off once every photo is placed', () => {
    resetBookStore({
      ...getBookStoreSnapshot(),
      book: makeBook({
        assets: { a: {} },
        gallery: ['a'],
        spreads: [makeSpread({ frames: [makeFrame({ assetId: 'a' })] })],
      }),
    })
    draw()
    expect(
      screen
        .getByRole('button', { name: 'Fill empty frames' })
        .getAttribute('aria-disabled'),
    ).toBe('true')
  })

  it('Check for new photos notes the number found', async () => {
    draw()
    // a second check while the first runs waits for it
    for (let i = 0; i < 2; i++) {
      fireEvent.click(screen.getByRole('button', { name: 'Trip' }))
      fireEvent.click(
        screen.getByRole('menuitem', { name: 'Check for new photos' }),
      )
    }
    await act(async () => {
      await Promise.resolve()
    })
    expect(checkForNewPhotos).toHaveBeenCalledTimes(1)
    expect(editorToasts.visible.map((t) => t.text)).toEqual(['2 new photos'])
  })

  it('Change photo folder asks, then opens the folder dialog and changes the folder', async () => {
    const dir = { name: 'Other' } as FileSystemDirectoryHandle
    const picker = vi
      .fn()
      .mockRejectedValueOnce(new DOMException('closed', 'AbortError'))
      .mockResolvedValueOnce(dir)
    vi.stubGlobal('showDirectoryPicker', picker)
    draw()
    const ask = async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Trip' }))
      fireEvent.click(
        screen.getByRole('menuitem', { name: 'Change photo folder…' }),
      )
      expect(screen.getByRole('dialog').textContent).toContain(
        'The tray shows the photos of Trip.',
      )
      await act(async () => {
        fireEvent.click(
          screen.getByRole('button', { name: 'Choose a folder…' }),
        )
        await Promise.resolve()
        await Promise.resolve()
      })
    }
    await ask()
    expect(changePhotoFolder).not.toHaveBeenCalled()
    await ask()
    expect(changePhotoFolder).toHaveBeenCalledWith(dir, {
      onImportProgress: expect.any(Function) as unknown,
    })
  })

  it('keeps the tray height under its key and forgets it on a double click', async () => {
    localStorage.setItem(TRAY_KEY, JSON.stringify({ tile: 80 }))
    const { container } = draw()
    const footer = container.querySelector<HTMLElement>('.pk-frame-tray')
    const handle = screen.getByRole('separator', { name: 'Tray height' })
    expect(handle.getAttribute('aria-valuenow')).toBe('80')
    expect(footer?.style.getPropertyValue('--pk-win-h')).toMatch(/^1126\.7/)
    await act(async () => {
      fireEvent.keyDown(handle, { key: 'ArrowUp' })
      await Promise.resolve()
    })
    expect(JSON.parse(localStorage.getItem(TRAY_KEY) ?? '{}')).toEqual({
      tile: 88,
    })
    act(() => {
      fireEvent.doubleClick(handle)
    })
    expect(localStorage.getItem(TRAY_KEY)).toBeNull()
    expect(footer?.style.getPropertyValue('--pk-win-h')).toBe('')
  })
})
