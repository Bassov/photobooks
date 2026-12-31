import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { makeBook, makeFrame, makeSpread } from '../../../core/testing/fixtures'
import {
  getBookStoreSnapshot,
  resetBookStore,
  patchAssetRecord,
  setAssetSessionMeta,
  type AssetSessionMeta,
} from '../../../editor/bookStore'
import { countLowResAssets } from '../../../editor/pageFillLowRes'
import {
  resetImportProgressForTests,
  setImportProgress,
} from '../../../editor/importProgressStore'
import {
  resetFolderRescanForTests,
  resetPhotoRootSessionForTests,
  setFolderRescanProgressForTests,
  setPhotoAccessPhaseForTests,
} from '../../../editor/photoRootSession'
import { regrantPhotoFolder } from '../../../editor/projectSession'
import {
  changePhotoFolder,
  checkForNewPhotos,
} from '../../../editor/session/bookFromFolder'
import {
  appendImportErrors,
  resetImportErrorsStoreForTests,
} from '../../../editor/importErrorsStore'
import {
  replaceRelinkStatuses,
  resetRelinkStore,
} from '../../../editor/relink/statusStore'
import { installThumbBackgroundWarm } from '../../../editor/thumbBackgroundWarm'
import {
  ensureThumb,
  getThumbPublishGeneration,
  noteFilmstripScroll,
  resetThumbCache,
  setThumbUrl,
} from '../../../editor/thumbCache'
import { createImportFileError } from '../../../photo/assetPool'
import { defaultTile } from '../../kitFrame'
import { CALM_MS, resetCalmForTests } from '../state/useCalm'
import { end, getCarry, start } from '../state/carry'
import { cancelReplace, getReplace, replaceIn } from '../state/replace'
import { clearToasts, editorToasts } from '../state/toasts'
import { resetMode, setMode } from '../state/mode'
import { back, getView, open, openCover, resetView } from '../state/view'
import { TRAY_KEY } from './trayPrefs'
import { TrayHost } from './TrayHost'

vi.mock('../../../editor/session/bookFromFolder', () => ({
  checkForNewPhotos: vi.fn(() => Promise.resolve(2)),
  changePhotoFolder: vi.fn(() => Promise.resolve()),
}))
vi.mock('../../../editor/projectSession', () => ({
  regrantPhotoFolder: vi.fn(() => Promise.resolve('granted')),
}))
vi.mock('../../../editor/thumbCache', async (load) => ({
  ...(await load<typeof import('../../../editor/thumbCache')>()),
  ensureThumb: vi.fn(),
  noteFilmstripScroll: vi.fn(),
}))
// each list the tray makes passes this spy: its calls are the lists made, its results the lists given
const { trayPhotos, trayRenders } = vi.hoisted(() => ({
  trayPhotos:
    vi.fn<ReturnType<typeof import('./trayPhotos').trayPhotoKeeper>>(),
  // `TrayHost` reads its fill check's first photo once per render: its calls are the tray's renders
  trayRenders: vi.fn(),
}))
vi.mock('./trayPhotos', async (load) => {
  const real = await load<typeof import('./trayPhotos')>()
  return {
    ...real,
    firstFillPhoto: (...args: Parameters<typeof real.firstFillPhoto>) => {
      trayRenders()
      return real.firstFillPhoto(...args)
    },
    trayPhotoKeeper: () => {
      const keep = real.trayPhotoKeeper()
      return (...args: Parameters<typeof keep>) => {
        trayPhotos.mockImplementationOnce(keep)
        return trayPhotos(...args)
      }
    },
  }
})
// the kit's tray as it is, its photos noted per render: which list each drawing of the tray was handed
const { trayDrawn } = vi.hoisted(() => ({
  trayDrawn: vi.fn<(photos: readonly { missing?: boolean }[]) => void>(),
}))
vi.mock('../../kitFrame', async (load) => {
  const real = await load<typeof import('../../kitFrame')>()
  const Tray = (props: Parameters<typeof real.Tray>[0]) => {
    trayDrawn(props.photos)
    return real.Tray(props)
  }
  return { ...real, Tray }
})
const { offWarm } = vi.hoisted(() => ({ offWarm: vi.fn() }))
vi.mock('../../../editor/thumbBackgroundWarm', () => ({
  installThumbBackgroundWarm: vi.fn(() => offWarm),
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
  resetRelinkStore()
  resetImportErrorsStoreForTests()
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
function need<T>(value: T | null | undefined): T {
  if (value === null || value === undefined) throw new Error('missing')
  return value
}

describe('TrayHost', () => {
  it('runs the warm lane while the book has photos, and its strip scroll quiets the thumb pipeline, no other scroll', () => {
    const gallery = book().gallery
    const withGallery = (next: readonly string[]) => {
      act(() => {
        resetBookStore({
          ...getBookStoreSnapshot(),
          book: { ...book(), gallery: [...next] },
        })
      })
    }
    // a strip that stays in the document whatever the tray draws
    const strip = document.createElement('div')
    strip.className = 'pk-tray-strip'
    document.body.append(strip)
    const listen = vi.spyOn(document, 'addEventListener')
    withGallery([])
    const { unmount } = draw()
    expect(installThumbBackgroundWarm).not.toHaveBeenCalled()
    fireEvent.scroll(strip)
    expect(noteFilmstripScroll).not.toHaveBeenCalled()

    withGallery(gallery)
    expect(installThumbBackgroundWarm).toHaveBeenCalledTimes(1)
    // a photo the lane fails to decode goes to its import, which names it not added: the drawn tiles alone ask, so
    // the lane is how a file far from the view is named (thumbs-for-drawn-tiles)
    expect(installThumbBackgroundWarm).toHaveBeenCalledWith()
    // passive: the listener never holds a fling back
    expect(listen).toHaveBeenCalledWith('scroll', expect.any(Function), {
      capture: true,
      passive: true,
    })
    fireEvent.scroll(strip)
    expect(noteFilmstripScroll).toHaveBeenCalledTimes(1)
    // a scroll elsewhere (the page, the table) is not the strip's
    fireEvent.scroll(document.body)
    fireEvent.scroll(document)
    expect(noteFilmstripScroll).toHaveBeenCalledTimes(1)
    // another photo keeps the one lane
    withGallery([...gallery, 'e'])
    expect(installThumbBackgroundWarm).toHaveBeenCalledTimes(1)
    expect(offWarm).not.toHaveBeenCalled()

    const unlisten = vi.spyOn(document, 'removeEventListener')
    withGallery([])
    expect(offWarm).toHaveBeenCalledTimes(1)
    // the capture listener goes as it came (a DOM matches a removal on its capture flag)
    expect(unlisten).toHaveBeenCalledWith('scroll', expect.any(Function), {
      capture: true,
    })
    unlisten.mockRestore()
    fireEvent.scroll(strip)
    expect(noteFilmstripScroll).toHaveBeenCalledTimes(1)
    unmount()
    expect(offWarm).toHaveBeenCalledTimes(1)
    strip.remove()
    listen.mockRestore()
  })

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

  it('names the folder button by the book’s title with no folder, `Untitled book` for an empty title', () => {
    draw()
    expect(document.querySelector('.pk-tray-folder')?.textContent.trim()).toBe(
      'Trip',
    )
    cleanup()
    resetBookStore({
      book: makeBook({ title: '  ' }),
      sessionMeta: new Map(),
      importRunning: false,
      importExpectedCount: 0,
    })
    draw()
    const button = need(document.querySelector('.pk-tray-folder'))
    expect(button.textContent.trim()).toBe('Untitled book')
  })

  it('recounts low-res photos when a decoded size lands without a book change', async () => {
    draw()
    expect(screen.getByText('1 low-res')).toBeTruthy()
    const before = book()
    await act(async () => {
      setAssetSessionMeta('c', meta('b.jpg', 120, 80))
      await new Promise((done) => setTimeout(done, 80))
    })
    expect(book()).toBe(before)
    expect(screen.getByText('2 low-res')).toBeTruthy()
  })

  it('the grid follows a new list through its deferred render and keeps the tiles that stay', () => {
    draw()
    const kept = tileOf('a')
    act(() => {
      resetBookStore({
        ...getBookStoreSnapshot(),
        book: { ...book(), gallery: [...book().gallery, 'e'] },
      })
    })
    expect(tileOf('e')).toBeTruthy()
    expect(tileOf('a')).toBe(kept)
  })

  it('a publish of aspects alone does not make the tray again; a new name does', async () => {
    draw()
    const lists = vi.mocked(trayPhotos).mock.calls.length
    await act(async () => {
      setAssetSessionMeta('c', {
        ...meta('b.jpg'),
        orientation: 6,
        aspect: 0.5,
      })
      await new Promise((done) => setTimeout(done, 80))
    })
    expect(vi.mocked(trayPhotos).mock.calls.length).toBe(lists)
    await act(async () => {
      setAssetSessionMeta('c', meta('renamed.jpg'))
      await new Promise((done) => setTimeout(done, 80))
    })
    expect(vi.mocked(trayPhotos).mock.calls.length).toBeGreaterThan(lists)
    const last = vi.mocked(trayPhotos).mock.results.at(-1)?.value as
      ReturnType<typeof trayPhotos> | undefined
    expect(last?.find((p) => p.id === 'c')?.file).toBe('renamed.jpg')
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

  it('carries only for its own pointer, from four pixels, until release or cancel', () => {
    draw()
    const press = (pointerId: number) => {
      fireEvent.pointerDown(tileOf('c'), {
        button: 0,
        pointerId,
        clientX: 10,
        clientY: 10,
      })
    }
    const fire = {
      pointermove: fireEvent.pointerMove,
      pointerup: fireEvent.pointerUp,
      pointercancel: fireEvent.pointerCancel,
    }
    const on = (type: keyof typeof fire, pointerId: number, clientX = 10) => {
      act(() => {
        fire[type](window, { pointerId, clientX, clientY: 10 })
      })
    }
    press(3)
    on('pointermove', 4, 40)
    expect(getCarry().what).toBeNull()
    on('pointermove', 3, 14)
    expect(getCarry().what).toEqual({ kind: 'photos', assetIds: ['c'] })
    on('pointerup', 4)
    expect(getCarry().what).not.toBeNull()
    on('pointercancel', 3)
    expect(getCarry().what).toBeNull()
    // done with: its pointer no longer reaches the carry
    act(() => {
      start({ kind: 'spread', spreadId: 's1' })
    })
    on('pointerup', 3)
    on('pointercancel', 3)
    expect(getCarry().what).toEqual({ kind: 'spread', spreadId: 's1' })
    // a press let go where it was puts down nothing it did not carry
    press(5)
    on('pointerup', 5)
    expect(getCarry().what).toEqual({ kind: 'spread', spreadId: 's1' })
    act(() => {
      end()
    })
    on('pointermove', 5, 40)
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
    // the tray follows the book: ticks on, the fill off
    expect(tileOf('d').hasAttribute('data-placed')).toBe(true)
    expect(
      screen
        .getByRole('button', { name: 'Fill empty frames' })
        .getAttribute('aria-disabled'),
    ).toBe('true')
  })

  it('has no Fill empty frames on the cover', () => {
    draw()
    expect(
      screen.queryByRole('button', { name: 'Fill empty frames' }),
    ).not.toBeNull()
    act(() => {
      openCover()
    })
    expect(
      screen.queryByRole('button', { name: 'Fill empty frames' }),
    ).toBeNull()
  })

  it('a folder Chrome asks for again stands as the notice; Allow access re-grants it', () => {
    act(() => {
      setPhotoAccessPhaseForTests('permission-required', 'Trip')
    })
    draw()
    expect(
      screen.getByText('Chrome asks again before Polka can read Trip.'),
    ).not.toBeNull()
    expect(
      screen.queryByRole('button', { name: 'Fill empty frames' }),
    ).toBeNull()
    fireEvent.click(
      screen.getByRole('button', { name: 'Allow access to Trip' }),
    )
    expect(regrantPhotoFolder).toHaveBeenCalledTimes(1)
    act(() => {
      resetPhotoRootSessionForTests()
    })
    expect(
      screen.queryByRole('button', { name: 'Allow access to Trip' }),
    ).toBeNull()
    expect(
      screen.queryByRole('button', { name: 'Fill empty frames' }),
    ).not.toBeNull()
  })

  it('a refused ask says so and keeps Allow access; Check for new photos asks again instead of reading', async () => {
    act(() => {
      setPhotoAccessPhaseForTests('permission-required', 'Trip', true)
    })
    draw()
    expect(screen.getByText('Access to Trip was refused.')).not.toBeNull()
    expect(
      screen.getByText('The files are still there. Allow access to read them.'),
    ).not.toBeNull()
    expect(
      screen.getByRole('button', { name: 'Allow access to Trip' }),
    ).not.toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Trip' }))
    fireEvent.click(
      screen.getByRole('menuitem', { name: 'Check for new photos' }),
    )
    await act(async () => {
      await Promise.resolve()
    })
    expect(regrantPhotoFolder).toHaveBeenCalledTimes(1)
    expect(checkForNewPhotos).not.toHaveBeenCalled()
    expect(editorToasts.visible).toEqual([])
    act(() => {
      resetPhotoRootSessionForTests()
    })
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
    expect(screen.queryByRole('dialog')).toBeNull()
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
    expect(picker).toHaveBeenCalledWith({ mode: 'read' })
    expect(changePhotoFolder).toHaveBeenCalledWith(dir, {
      onImportProgress: expect.any(Function) as unknown,
    })
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('changes nothing in a browser with no folder dialog', async () => {
    draw()
    fireEvent.click(screen.getByRole('button', { name: 'Trip' }))
    fireEvent.click(
      screen.getByRole('menuitem', { name: 'Change photo folder…' }),
    )
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Choose a folder…' }))
      await Promise.resolve()
      await Promise.resolve()
    })
    expect(changePhotoFolder).not.toHaveBeenCalled()
  })

  it('lists the files not added once their link opens it', () => {
    appendImportErrors([
      createImportFileError({
        name: 'scan.tiff',
        message: 'x',
        reason: 'unsupported-type',
      }),
    ])
    draw()
    expect(screen.queryByRole('dialog')).toBeNull()
    fireEvent.click(screen.getByText('1 not added'))
    expect(screen.getByRole('dialog').textContent).toContain('scan.tiff')
  })

  it('marks a photo whose file is missing and leaves it out of the fill', () => {
    draw()
    expect(screen.queryByText('1 missing')).toBeNull()
    act(() => {
      replaceRelinkStatuses(new Map([['b', 'missing']]))
    })
    expect(tileOf('b').getAttribute('data-status')).toBe('missing')
    expect(screen.getByText('1 missing')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Fill empty frames' }))
    expect(book().spreads[0]?.frames[1]?.assetId).toBe('c')
  })

  it('the first photo marked missing, and the last one found again, reach the tray in the same render, never deferred', () => {
    draw()
    const missingOf = () =>
      trayDrawn.mock.calls.map(
        ([photos]) => photos.filter((p) => p.missing === true).length,
      )
    trayDrawn.mockClear()
    act(() => {
      replaceRelinkStatuses(new Map([['b', 'missing']]))
    })
    // before: the urgent render drew the old list (0 missing) and the deferred one, later, the mark
    expect(missingOf()).not.toContain(0)
    expect(screen.getByText('1 missing')).toBeTruthy()
    trayDrawn.mockClear()
    act(() => {
      replaceRelinkStatuses(new Map())
    })
    expect(missingOf()).not.toContain(1)
    expect(screen.queryByText('1 missing')).toBeNull()
  })

  it('a second missing photo goes with the deferred list, as any other change of it', () => {
    draw()
    act(() => {
      replaceRelinkStatuses(new Map([['b', 'missing']]))
    })
    trayDrawn.mockClear()
    act(() => {
      replaceRelinkStatuses(
        new Map([
          ['b', 'missing'],
          ['c', 'missing'],
        ]),
      )
    })
    const missing = trayDrawn.mock.calls.map(
      ([photos]) => photos.filter((p) => p.missing === true).length,
    )
    // the urgent render keeps the list drawn (1 missing), the deferred render brings the second
    expect(missing[0]).toBe(1)
    expect(missing.at(-1)).toBe(2)
    expect(screen.getByText('2 missing')).toBeTruthy()
  })

  it('opens the review of missing files from the link', () => {
    draw()
    act(() => {
      replaceRelinkStatuses(new Map([['b', 'missing']]))
    })
    expect(screen.queryByRole('dialog', { name: 'Missing files' })).toBeNull()
    fireEvent.click(screen.getByText('1 missing'))
    expect(
      screen.getByRole('dialog', { name: 'Missing files' }).textContent,
    ).toContain('1 photo is not in')
  })

  it('each drawn tile asks for its own thumb and shows one that lands', async () => {
    Object.assign(URL, {
      createObjectURL: () => 'blob:thumb-b',
      revokeObjectURL: () => undefined,
    })
    const { unmount } = draw()
    expect(
      vi
        .mocked(ensureThumb)
        .mock.calls.map(([id]) => id)
        .sort(),
    ).toEqual(['a', 'b', 'c', 'd'])
    act(() => {
      setThumbUrl('b', new ArrayBuffer(4), 'image/jpeg')
    })
    await vi.waitFor(() => {
      expect(tileOf('b').querySelector('img')?.getAttribute('src')).toBe(
        'blob:thumb-b',
      )
    })
    act(() => {
      resetBookStore({
        ...getBookStoreSnapshot(),
        book: { ...book(), gallery: [...book().gallery, 'e'] },
      })
    })
    expect(vi.mocked(ensureThumb).mock.calls.map(([id]) => id)).toContain('e')
    // a thumb that lands draws its tile: the tray's photos are not made again, the other tiles keep their pictures
    const lists = vi.mocked(trayPhotos).mock.calls.length
    const other = tileOf('a').querySelector('img')
    act(() => {
      setThumbUrl('d', new ArrayBuffer(4), 'image/jpeg')
    })
    await vi.waitFor(() => {
      expect(tileOf('d').querySelector('img')?.getAttribute('src')).toBe(
        'blob:thumb-b',
      )
    })
    expect(vi.mocked(trayPhotos).mock.calls.length).toBe(lists)
    expect(tileOf('a').querySelector('img')).toBe(other)
    // gone, the tray no longer watches its photos
    unmount()
    const before = getThumbPublishGeneration()
    setThumbUrl('c', new ArrayBuffer(4), 'image/jpeg')
    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(getThumbPublishGeneration()).toBe(before)
    resetThumbCache()
  })

  it('with 1,000 photos fewer than 100 thumbs are asked for before the strip scrolls (thumbs-for-drawn-tiles)', () => {
    const ids = Array.from({ length: 1000 }, (_, i) => `p${String(i)}`)
    resetBookStore({
      ...getBookStoreSnapshot(),
      book: makeBook({
        assets: Object.fromEntries(
          ids.map((id) => [id, { widthPx: 3600, heightPx: 2400 }]),
        ),
        gallery: ids,
      }),
      sessionMeta: new Map(ids.map((id) => [id, meta(`${id}.jpg`)])),
    })
    draw()
    const asked = new Set(vi.mocked(ensureThumb).mock.calls.map(([id]) => id))
    // the tiles drawn ask, each for its own photo; the warm lane, not the tray, makes the others in idle time
    expect(asked.size).toBeGreaterThan(0)
    expect(asked.size).toBeLessThan(100)
    expect(vi.mocked(ensureThumb).mock.calls.length).toBeLessThan(100)
    for (const id of asked)
      expect(document.querySelector(`[data-photo="${id}"]`)).not.toBeNull()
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
    expect(handle.getAttribute('aria-valuenow')).toBe(
      String(Math.round(defaultTile(window.innerHeight))),
    )
  })

  it('without a kept height the tray takes the window’s; only the handle forgets', async () => {
    vi.stubGlobal('innerHeight', 1200)
    const { container, unmount } = draw()
    const handle = screen.getByRole('separator', { name: 'Tray height' })
    const tray = need(container.querySelector<HTMLElement>('.pk-tray'))
    expect(handle.getAttribute('aria-valuenow')).toBe(
      String(Math.round(defaultTile(1200))),
    )
    localStorage.setItem(TRAY_KEY, JSON.stringify({ tile: 70 }))
    // a style with no tile keeps what is kept; a double click off the handle too
    await act(async () => {
      tray.style.setProperty('color', 'red')
      await Promise.resolve()
    })
    fireEvent.doubleClick(tileOf('b'))
    expect(localStorage.getItem(TRAY_KEY)).not.toBeNull()
    // gone, the tray no longer saves nor forgets
    unmount()
    await act(async () => {
      tray.style.setProperty('--pk-tile-h', '90px')
      await Promise.resolve()
    })
    fireEvent.doubleClick(handle)
    expect(JSON.parse(localStorage.getItem(TRAY_KEY) ?? '{}')).toEqual({
      tile: 70,
    })
  })

  it('Del removes an unplaced tile without a question: it closes up, then leaves', () => {
    vi.useFakeTimers()
    draw()
    act(() => {
      tileOf('c').focus()
    })
    fireEvent.keyDown(tileOf('c'), { key: 'Delete' })
    expect(screen.queryByRole('alertdialog')).toBeNull()
    expect(book().gallery).toEqual(['a', 'b', 'd'])
    expect(tileOf('c').classList.contains('pk-tray-leave')).toBe(true)
    expect(editorToasts.visible.map((t) => t.text)).toEqual([
      '1 photo removed from the book',
    ])
    act(() => {
      vi.advanceTimersByTime(240)
    })
    expect(order()).toEqual(['b', 'd', 'a'])
    // the focused tile left: focus is on the next one, not the page
    expect(document.activeElement).toBe(tileOf('d'))
    vi.useRealTimers()
  })

  it('Del on a photo in a frame asks first; confirmed, it leaves the book and its frames', () => {
    draw()
    act(() => {
      tileOf('a').focus()
    })
    fireEvent.keyDown(tileOf('a'), { key: 'Delete' })
    const dialog = screen.getByRole('alertdialog')
    expect(dialog.textContent).toContain('Remove this photo from the book?')
    expect(dialog.textContent).toContain(
      'It is in a frame on pages 1. That frame will be empty. The file stays in Trip.',
    )
    expect(book().gallery).toContain('a')
    act(() => {
      screen.getByRole('button', { name: 'Remove photo' }).click()
    })
    expect(book().gallery).toEqual(['b', 'c', 'd'])
    expect(
      book().spreads.flatMap((s) => s.frames.map((f) => f.assetId)),
    ).toEqual([undefined, undefined, undefined])
  })
})

describe('TrayHost tile tooltip (M320)', () => {
  afterEach(() => {
    resetMode()
    vi.useRealTimers()
  })

  const tipOn = (id: string) => {
    act(() => {
      fireEvent.pointerOver(tileOf(id))
    })
    act(() => {
      vi.advanceTimersByTime(300)
    })
    const text = screen.getByRole('tooltip').textContent
    // the pointer leaves the strip: the tooltip goes, the next hover starts afresh
    act(() => {
      fireEvent.pointerLeave(need(document.querySelector('.pk-tray-strip')))
    })
    expect(screen.queryByRole('tooltip')).toBeNull()
    return text
  }

  it('in Design on a spread a placed tile names its pages; an unplaced one its file', () => {
    vi.useFakeTimers()
    open('s1')
    setMode('design')
    draw()
    expect(tipOn('a')).toBe('On page 1')
    expect(tipOn('c')).toBe('b.jpg')
  })

  it('in Arrange, and in Design on the whole book, a placed tile keeps its file name', () => {
    vi.useFakeTimers()
    open('s1')
    draw()
    expect(tipOn('a')).toBe('d.jpg')
    act(() => {
      back()
      setMode('design')
    })
    expect(tipOn('a')).toBe('d.jpg')
  })
})

describe('TrayHost while a big folder is read (tray-host-renders-per-batch)', () => {
  const PHOTOS = 1000
  const BATCH = 50
  const BATCHES = PHOTOS / BATCH
  const ids = Array.from({ length: PHOTOS }, (_, i) => `p${String(i)}`)
  const counted = (completed: number) => ({
    total: PHOTOS,
    completed,
    errors: [],
    running: true,
  })
  /** One beat of the tray (`useCalm`): the book's publish of the photos read in it and their count, drawn as one
   *  (read-leaves-the-editor-free). */
  const nextFrame = () =>
    act(async () => {
      await vi.advanceTimersByTimeAsync(CALM_MS)
    })

  beforeEach(() => {
    vi.useFakeTimers()
    resetCalmForTests()
    Object.assign(URL, {
      createObjectURL: () => 'blob:thumb',
      revokeObjectURL: () => undefined,
    })
    resetBookStore({
      book: makeBook({
        assets: Object.fromEntries(
          ids.map((id) => [id, { widthPx: 3600, heightPx: 2400 }]),
        ),
        gallery: ids,
      }),
      sessionMeta: new Map(ids.map((id) => [id, meta(`${id}.jpg`)])),
      importRunning: true,
      importExpectedCount: PHOTOS,
    })
  })

  afterEach(() => {
    resetImportProgressForTests()
    resetFolderRescanForTests()
    resetThumbCache()
    vi.useRealTimers()
  })

  it('reads back 1,000 photos in batches and draws the tray once per batch, its count as each batch lands', async () => {
    act(() => {
      setImportProgress(counted(0))
    })
    draw()
    trayRenders.mockClear()
    for (let batch = 0; batch < BATCHES; batch += 1) {
      // each photo of the batch lands in its own task, as the read's results do: its record, its thumb, its count
      for (let i = 0; i < BATCH; i += 1) {
        const n = batch * BATCH + i
        const id = ids[n] ?? ''
        act(() => {
          patchAssetRecord(id, { byteSize: n + 1 })
          setThumbUrl(id, new ArrayBuffer(4), 'image/jpeg')
          setImportProgress(counted(n + 1))
        })
      }
      await nextFrame()
      expect(document.body.textContent).toContain(
        `${String((batch + 1) * BATCH)} of ${String(PHOTOS)}`,
      )
    }
    // before: one draw per photo counted (1,000)
    expect(trayRenders.mock.calls.length).toBeLessThanOrEqual(BATCHES + 2)
  })

  it('outside a read the book reaches the tray at once; during one, at the beat', async () => {
    draw()
    trayRenders.mockClear()
    const next = (gallery: string[], importRunning: boolean) => {
      resetBookStore({
        book: makeBook({
          assets: Object.fromEntries(
            gallery.map((id) => [id, { widthPx: 3600, heightPx: 2400 }]),
          ),
          gallery,
        }),
        sessionMeta: new Map(gallery.map((id) => [id, meta(`${id}.jpg`)])),
        importRunning,
        importExpectedCount: importRunning ? PHOTOS : 0,
      })
    }
    act(() => {
      next(ids.slice(0, 900), true)
    })
    expect(trayRenders).not.toHaveBeenCalled()
    await nextFrame()
    expect(trayRenders).toHaveBeenCalled()
    trayRenders.mockClear()
    act(() => {
      next(ids.slice(0, 800), false)
    })
    expect(trayRenders).toHaveBeenCalled()
  })

  it('the folder check counts once per beat too, a rising total with it; a start, an end or a falling total shows at once', async () => {
    const check = (completed: number, total = PHOTOS) => ({
      total,
      completed,
      running: true,
      phase: 'lazy' as const,
    })
    draw()
    act(() => {
      setFolderRescanProgressForTests(check(0))
    })
    expect(document.body.textContent).toContain('Checking photos')
    trayRenders.mockClear()
    for (let n = 1; n <= BATCH; n += 1) {
      act(() => {
        setFolderRescanProgressForTests(check(n))
      })
    }
    // the counts of one frame wait for it
    expect(trayRenders).not.toHaveBeenCalled()
    await nextFrame()
    expect(trayRenders).toHaveBeenCalledTimes(1)
    expect(document.body.textContent).toContain(
      `${String(BATCH)} of ${String(PHOTOS)}`,
    )
    // a total that rises (the walk finds more) goes at the beat, as a count does
    act(() => {
      setFolderRescanProgressForTests(check(BATCH, PHOTOS + 5))
    })
    await nextFrame()
    expect(document.body.textContent).toContain(
      `${String(BATCH)} of ${String(PHOTOS + 5)}`,
    )
    // a total that falls is a check that starts over: at once
    act(() => {
      setFolderRescanProgressForTests(check(BATCH, PHOTOS))
    })
    expect(document.body.textContent).toContain(
      `${String(BATCH)} of ${String(PHOTOS)}`,
    )
    act(() => {
      setFolderRescanProgressForTests(null)
    })
    expect(document.body.textContent).not.toContain('Checking photos')
  })
})
