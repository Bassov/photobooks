import { act, cleanup, render, screen, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest'
import { defaultCover } from '../../core/cover'
import { makeBook } from '../../core/testing/fixtures'
import { resetBookStore } from '../../editor/bookStore'
import { editorKeysSuspended } from '../../editor/editorKeysGate'
import { resetThumbCache, setThumbUrl } from '../../editor/thumbCache'
import { mountPreview } from '../kitShelf'
import { PreviewLayer } from './PreviewLayer'
import { closePreview, openPreview, previewLayerMounted } from './previewStore'

const api = {
  state: 'hand' as const,
  open: vi.fn(),
  key: vi.fn<(e: KeyboardEvent) => boolean>(() => false),
  destroy: vi.fn(),
}

// The kit's parts stand in: their own look and motion are the kit's tests'.
vi.mock('../kitShelf', () => ({
  mountPreview: vi.fn(() => api),
  Preview: ({
    title,
    book,
    onOpenBook,
    onClose,
    leaving,
    onLeft,
  }: {
    title: string
    book: ReactNode
    onOpenBook?: () => void
    onClose: () => void
    leaving?: boolean
    onLeft?: () => void
  }) => (
    <div
      className="pk-preview"
      role="dialog"
      aria-label="Preview"
      data-leaving={leaving ? '' : undefined}
    >
      <b>{title}</b>
      <button type="button" onClick={onOpenBook}>
        Open the book
      </button>
      <button type="button" className="pk-preview-close" onClick={onClose}>
        Back to editing
      </button>
      <div className="pk-preview-slot">{book}</div>
      <button type="button" onClick={onLeft}>
        Faded
      </button>
    </div>
  ),
}))

let reduced = false

beforeAll(() => {
  Object.defineProperty(HTMLElement.prototype, 'checkVisibility', {
    configurable: true,
    value: () => true,
  })
})

beforeEach(() => {
  reduced = false
  vi.stubGlobal('matchMedia', () => ({ matches: reduced }))
  vi.stubGlobal(
    'URL',
    Object.assign(URL, { createObjectURL: () => 'blob:thumb' }),
  )
  const cover = defaultCover('Lake trip')
  resetBookStore({
    book: makeBook({
      title: 'Lake trip',
      assets: { here: { widthPx: 400, heightPx: 300 } },
      gallery: ['here'],
      cover: { ...cover, front: { ...cover.front, assetId: 'here' } },
    }),
    sessionMeta: new Map(),
    previewUrls: new Map(),
    importRunning: false,
    importExpectedCount: 0,
  })
})

afterEach(() => {
  act(() => {
    closePreview()
  })
  cleanup()
  resetBookStore()
  resetThumbCache()
  vi.unstubAllGlobals()
  vi.clearAllMocks()
  document.body.innerHTML = ''
})

/** The editor stands in: a bar with More and the button that opened the Preview. */
function mountEditor() {
  return render(
    <>
      <main className="po-root">
        <button type="button" aria-label="More">
          …
        </button>
        <button type="button">Opener</button>
      </main>
      <PreviewLayer />
    </>,
  )
}

async function open(opener: HTMLElement | null = null) {
  act(() => {
    openPreview(opener)
  })
  const dialog = await screen.findByRole('dialog', { name: 'Preview' })
  // the lazy layer resolves outside act: its focus effect may land after findBy
  await waitFor(() => {
    expect(document.activeElement?.textContent).toContain('Back to editing')
  })
  return dialog
}

const press = (key: string, init: KeyboardEventInit = {}) => {
  const e = new KeyboardEvent('keydown', {
    key,
    bubbles: true,
    cancelable: true,
    ...init,
  })
  act(() => {
    document.activeElement?.dispatchEvent(e)
  })
  return e
}

describe('PreviewLayer', () => {
  it('draws nothing while closed and counts itself mounted', () => {
    const { unmount } = mountEditor()
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(previewLayerMounted()).toBe(true)
    unmount()
    expect(previewLayerMounted()).toBe(false)
  })

  it('opens over an inert editor: the book in the hand, the editor’s keys aside, focus on Back to editing', async () => {
    mountEditor()
    act(() => {
      setThumbUrl('here', new ArrayBuffer(4), 'image/jpeg')
    })
    const focus = vi.spyOn(HTMLElement.prototype, 'focus')
    const dialog = await open()
    expect(focus).toHaveBeenCalledWith({ preventScroll: true })
    focus.mockRestore()
    const box = dialog.closest('.po-preview')
    expect(box?.parentElement).toBe(document.body)
    expect(dialog.textContent).toContain('Lake trip')
    expect(
      screen.getByRole('main', { hidden: true }).closest('[inert]'),
    ).not.toBeNull()
    expect(box?.closest('[inert]')).toBeNull()
    expect(editorKeysSuspended()).toBe(true)
    expect(document.activeElement?.textContent).toContain('Back to editing')
    const host = dialog.querySelector('.pk-site')
    expect(host?.parentElement).toBe(dialog)
    expect(mountPreview).toHaveBeenLastCalledWith(
      host,
      expect.objectContaining({ author: 'Polka', credit: '' }),
    )
    const opts = vi.mocked(mountPreview).mock.lastCall?.[1]
    expect(opts?.book.title).toBe('Lake trip')
    expect(opts?.book.cover.photoId).toBe('book-1-cover')
    expect(opts?.photosById['book-1-cover']?.src).toEqual({
      1600: 'blob:thumb',
    })
    expect(opts?.creditOf(opts.book)).toBe('')
    expect(() => opts?.face?.(opts.book, 1, 'L', 640)).not.toThrow()

    act(() => {
      screen.getByRole('button', { name: 'Open the book' }).click()
    })
    expect(api.open).toHaveBeenCalledOnce()
  })

  it('asks the book first; Esc it does not take closes, and focus goes back to the opener', async () => {
    mountEditor()
    const opener = screen.getByRole('button', { name: 'Opener' })
    await open(opener)
    const later = vi.fn()
    window.addEventListener('keydown', later, true)
    const inner = vi.fn()
    document.activeElement?.addEventListener('keydown', inner)
    api.key.mockReturnValueOnce(true)
    press('Escape')
    expect(later).not.toHaveBeenCalled()
    expect(screen.getByRole('dialog').hasAttribute('data-leaving')).toBe(false)
    press('a')
    press('Escape', { ctrlKey: true })
    press('Escape', { metaKey: true })
    press('Escape', { altKey: true })
    expect(screen.getByRole('dialog').hasAttribute('data-leaving')).toBe(false)
    expect(later).toHaveBeenCalledTimes(4)
    const focus = vi.spyOn(HTMLElement.prototype, 'focus')
    const esc = press('Escape')
    window.removeEventListener('keydown', later, true)
    expect(esc.defaultPrevented).toBe(true)
    // the editor below never sees the Esc that closed the Preview
    expect(inner).toHaveBeenCalledTimes(4)
    expect(api.key).toHaveBeenCalledTimes(6)
    expect(focus).toHaveBeenCalledWith({ preventScroll: true })
    focus.mockRestore()
    // closed, the book is not asked again
    press('x')
    expect(api.key).toHaveBeenCalledTimes(6)

    // it fades out: the editor is live again at once, the layer goes when the fade ends
    expect(
      screen.getByRole('dialog', { hidden: true }).hasAttribute('data-leaving'),
    ).toBe(true)
    expect(document.querySelector('[inert]')).toBeNull()
    expect(editorKeysSuspended()).toBe(false)
    expect(document.activeElement).toBe(opener)
    act(() => {
      screen.getByRole('button', { name: 'Faded' }).click()
    })
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(api.destroy).toHaveBeenCalledOnce()
  })

  it('closes at once with reduced motion; Back to editing returns focus to More with no opener', async () => {
    reduced = true
    mountEditor()
    await open()
    act(() => {
      screen.getByRole('button', { name: 'Back to editing' }).click()
    })
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: 'More' }),
    )
  })

  it('closes with nothing to take focus back', async () => {
    reduced = true
    render(<PreviewLayer />)
    await open()
    act(() => {
      screen.getByRole('button', { name: 'Back to editing' }).click()
    })
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('takes the cover’s picture once it arrives after the Preview opened', async () => {
    mountEditor()
    await open()
    expect(vi.mocked(mountPreview).mock.lastCall?.[1].photosById).toEqual({})
    act(() => {
      setThumbUrl('here', new ArrayBuffer(4), 'image/jpeg')
    })
    await vi.waitFor(() => {
      expect(
        vi.mocked(mountPreview).mock.lastCall?.[1].photosById['book-1-cover']
          ?.src,
      ).toEqual({ 1600: 'blob:thumb' })
    })
  })

  it('keeps the plain cloth when the book has no Front photo', async () => {
    resetBookStore({
      book: makeBook({ title: 'Plain' }),
      sessionMeta: new Map(),
      previewUrls: new Map(),
      importRunning: false,
      importExpectedCount: 0,
    })
    mountEditor()
    await open()
    expect(vi.mocked(mountPreview).mock.lastCall?.[1].photosById).toEqual({})
  })
})
